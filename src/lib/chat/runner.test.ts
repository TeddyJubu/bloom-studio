import { describe, expect, it, vi } from "vitest"
import { LIBRARY } from "@/lib/data"
import type { Asset } from "@/lib/types"
import { buildAgentClientContext, formatPlanResultMessage } from "./context"
import {
  executePlan,
  normalizeStepDraft,
  planKey,
  restorePlanRun,
  type PlanRunState,
  validatePlan,
} from "./runner"

const blockedWebDress: Asset = {
  id: "web-dress",
  kind: "dress",
  name: "Web dress",
  src: "data:image/png;base64,AAA",
  rights: { basis: "web", confirmed: false },
  aiGenerated: false,
}

const unconsentedModel: Asset = {
  id: "real-model",
  kind: "model",
  name: "Unconsented person",
  src: "data:image/png;base64,BBB",
  rights: { basis: "own", confirmed: true, personConsent: false },
  aiGenerated: false,
}

describe("chat plan runner", () => {
  it("scopes plan keys to their Eve session", () => {
    expect(planKey("one", "turn_0:assistant", "p")).not.toBe(planKey("two", "turn_0:assistant", "p"))
  })

  it("blocks assets without rights or consent before running", () => {
    const plan = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "try-on",
          images: { dress: "web-dress", model: "real-model" },
        }),
      ],
      [...LIBRARY, blockedWebDress, unconsentedModel],
      true,
    )
    expect(plan.valid).toBe(false)
    expect(plan.errors.some((e) => e.includes("Web dress"))).toBe(true)
    expect(plan.errors.some((e) => e.includes("Unconsented person"))).toBe(true)
  })

  it("rejects mismatched slot kinds and invalid $step chains", () => {
    const badSlot = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "try-on",
          images: { dress: "model-ava", model: "model-mei" },
        }),
      ],
      LIBRARY,
      false,
    )
    expect(badSlot.valid).toBe(false)
    expect(badSlot.errors[0]).toContain("not a dress")

    const badChain = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "try-on",
          images: { dress: "dress-slip", model: "model-ava" },
        }),
        normalizeStepDraft({
          stepId: "s2",
          tool: "dress-to-sketch",
          images: { dress: "$step:s1" },
        }),
      ],
      LIBRARY,
      true,
    )
    expect(badChain.valid).toBe(false)
    expect(badChain.errors[0]).toContain("outputs a look")
  })

  it("preserves kind through image-editor for downstream dress slots", () => {
    const validChain = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "image-editor",
          images: { image: "dress-slip" },
          note: "Make it navy",
        }),
        normalizeStepDraft({
          stepId: "s2",
          tool: "try-on",
          images: { dress: "$step:s1", model: "model-ava" },
        }),
      ],
      LIBRARY,
      true,
    )
    expect(validChain.valid).toBe(true)
    expect(validChain.steps[0].predictedOutputKind).toBe("dress")
  })

  it("executes chained steps sequentially through runToolFn and stops on failure", async () => {
    const madeDress: Asset = {
      id: "gen-dress-1",
      kind: "dress",
      name: "Generated slip",
      src: "data:image/png;base64,CCC",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const madeLook: Asset = {
      id: "gen-look-1",
      kind: "look",
      name: "Ava in Generated slip",
      src: "data:image/png;base64,DDD",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }

    const calls: string[] = []
    const producedBatches: Asset[][] = []
    const updates: PlanRunState[] = []
    const drafts = [
      normalizeStepDraft({ stepId: "s1", tool: "text-to-image", note: "Sage dress" }),
      normalizeStepDraft({ stepId: "s2", tool: "try-on", images: { dress: "$step:s1", model: "model-ava" } }),
    ]

    const runToolFn = vi.fn(async (tool, picked) => {
      calls.push(tool.id)
      if (tool.id === "text-to-image") return { asset: madeDress, demo: false }
      expect(picked.dress?.id).toBe("gen-dress-1")
      return { asset: madeLook, demo: false }
    })

    const final = await executePlan({
      key: "m1:p1",
      planId: "p1",
      title: "Generate and try on",
      drafts,
      assets: LIBRARY,
      connected: true,
      runToolFn,
      onUpdate: (s) => {
        updates.push(s)
      },
      onAssetsProduced: (batch) => {
        producedBatches.push(batch)
      },
    })

    expect(calls).toEqual(["text-to-image", "try-on"])
    expect(final.status).toBe("completed")
    expect(final.createdAssetIds).toEqual(["gen-dress-1", "gen-look-1"])
    expect(final.drafts).toEqual(drafts)
    expect(final.drafts).not.toBe(drafts)
    expect(producedBatches).toHaveLength(2)
    expect(updates.at(-1)?.status).toBe("completed")

    const runningUpdate = updates.find((state) => state.steps[0]?.status === "running")!
    const restored = restorePlanRun(runningUpdate)
    expect(restored.status).toBe("interrupted")
    expect(restored.steps.map((step) => step.status)).toEqual(["interrupted", "cancelled"])
    expect(runningUpdate.status).toBe("running")
    expect(runningUpdate.steps.map((step) => step.status)).toEqual(["running", "pending"])

    const map = new Map([...LIBRARY, madeDress, madeLook].map((a) => [a.id, a]))
    const report = formatPlanResultMessage(final, map)
    expect(report).toContain("[plan-result]")
    expect(report).toContain("gen-look-1")
  })

  it("cancels downstream steps without calling runToolFn when an earlier step fails", async () => {
    const runToolFn = vi.fn(async () => ({ asset: null, demo: false, message: "Safety check stopped this request." }))
    const final = await executePlan({
      key: "m1:p2",
      planId: "p2",
      title: "Two steps",
      drafts: [
        normalizeStepDraft({ stepId: "s1", tool: "text-to-image", note: "Dress" }),
        normalizeStepDraft({ stepId: "s2", tool: "try-on", images: { dress: "$step:s1", model: "model-ava" } }),
      ],
      assets: LIBRARY,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: () => {},
    })

    expect(runToolFn).toHaveBeenCalledTimes(1)
    expect(final.status).toBe("failed")
    expect(final.steps[0].status).toBe("failed")
    expect(final.steps[1].status).toBe("cancelled")
  })

  it("stops before the next provider call and keeps the completed result", async () => {
    const madeDress: Asset = {
      id: "gen-dress-stop",
      kind: "dress",
      name: "Generated slip",
      src: "data:image/png;base64,CCC",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    let requestStop = false
    let markStarted!: () => void
    let releaseStep!: (result: { asset: Asset; demo: boolean }) => void
    const started = new Promise<void>((resolve) => {
      markStarted = resolve
    })
    const gate = new Promise<{ asset: Asset; demo: boolean }>((resolve) => {
      releaseStep = resolve
    })
    const runToolFn = vi.fn(async () => {
      markStarted()
      return gate
    })
    const updates: PlanRunState[] = []
    const execution = executePlan({
      key: "stop-session:turn:p",
      planId: "p",
      title: "Two steps",
      sessionId: "stop-session",
      drafts: [
        normalizeStepDraft({ stepId: "s1", tool: "text-to-image", note: "Sage dress" }),
        normalizeStepDraft({ stepId: "s2", tool: "try-on", images: { dress: "$step:s1", model: "model-ava" } }),
      ],
      assets: LIBRARY,
      connected: true,
      runToolFn,
      shouldStop: () => requestStop,
      onUpdate: (state) => {
        updates.push(state)
      },
      onAssetsProduced: () => {},
    })

    await started
    requestStop = true
    releaseStep({ asset: madeDress, demo: false })
    const final = await execution

    expect(runToolFn).toHaveBeenCalledTimes(1)
    expect(final.status).toBe("stopped")
    expect(final.steps.map((step) => step.status)).toEqual(["completed", "cancelled"])
    expect(final.createdAssetIds).toEqual(["gen-dress-stop"])
    expect(updates.at(-1)?.status).toBe("stopped")
  })

  it("does not call a provider when the initial run state cannot be persisted", async () => {
    const runToolFn = vi.fn(async () => ({ asset: null, demo: false }))
    await expect(
      executePlan({
        key: "m1:p3",
        planId: "p3",
        title: "Two steps",
        drafts: [
          normalizeStepDraft({ stepId: "s1", tool: "text-to-image", note: "Dress" }),
          normalizeStepDraft({ stepId: "s2", tool: "try-on", images: { dress: "$step:s1", model: "model-ava" } }),
        ],
        assets: LIBRARY,
        connected: true,
        runToolFn,
        onUpdate: async () => {
          throw new Error("IndexedDB unavailable")
        },
        onAssetsProduced: () => {},
      }),
    ).rejects.toThrow("IndexedDB unavailable")
    expect(runToolFn).not.toHaveBeenCalled()
  })

  it("omits image pixels and keys from buildAgentClientContext", () => {
    const ctx = buildAgentClientContext({
      connected: true,
      library: LIBRARY,
      chatAssets: [blockedWebDress],
      recentPlans: [],
    })
    const json = JSON.stringify(ctx)
    expect(json).not.toContain("data:image/")
    expect(json).not.toContain("fashion/dress-slip.png")
    const webEntry = ctx.assets.find((a) => a.id === "web-dress")
    expect(webEntry?.rights.allowed).toBe(false)
    expect(webEntry?.source).toBe("chat")
  })
})
