import { afterEach, describe, expect, it, vi } from "vitest"
import { LIBRARY } from "@/lib/data"
import type { Asset } from "@/lib/types"
import { buildAgentClientContext, formatPlanResultMessage } from "./context"
import {
  cleanOptions,
  executePlan,
  needsPick,
  normalizeStepDraft,
  pickOption,
  planKey,
  restorePlanRun,
  stopWaiting,
  type PlanRunState,
  type StyleOption,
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
  afterEach(() => vi.unstubAllGlobals())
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

  it.each([["dress-slip", "dress"], ["look-ava-slip", "look"], ["model-ava", "look"]])("knows views of %s come out as a %s", (image, kind) => {
    for (const tool of ["turnaround", "multi-angle"])
      expect(validatePlan([normalizeStepDraft({ stepId: "s1", tool, images: { image } })], LIBRARY, true)).toMatchObject({ valid: true, steps: [{ predictedOutputKind: kind }] })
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

  it("cleanOptions filters malformed entries, trims, caps length and count, and deduplicates labels", () => {
    expect(cleanOptions(undefined)).toEqual([])
    expect(cleanOptions(null)).toEqual([])
    expect(cleanOptions("not-an-array")).toEqual([])
    expect(cleanOptions([])).toEqual([])

    const longLabel = "A".repeat(80)
    const longNote = "B".repeat(200)
    const cleaned = cleanOptions([
      null,
      42,
      { label: "Bad hex name", colour: "red", note: "red silk" },
      { label: "Short hex", colour: "#abc", note: "blue silk" },
      { label: "Non-hex", colour: "#12345g", note: "green silk" },
      { label: "   ", colour: "#9caf88", note: "empty label" },
      { label: "Empty note", colour: "#9caf88", note: "   " },
      { label: "  Sage silk  ", colour: " #9CAF88 ", note: "  sage silk satin  " },
      { label: "sage silk", colour: "#1f2a4d", note: "duplicate label different case" },
      { label: `  ${longLabel}  `, colour: "#1f2a4d", note: `  ${longNote}  ` },
      { label: "Option 3", colour: "#6d1f33", note: "burgundy velvet" },
      { label: "Option 4", colour: "#c2684a", note: "terracotta linen" },
      { label: "Option 5", colour: "#d1a03a", note: "mustard poplin" },
      { label: "Option 6", colour: "#e8c4c0", note: "blush organza" },
    ])

    expect(cleaned).toHaveLength(5)
    expect(cleaned[0]).toEqual({ label: "Sage silk", colour: "#9CAF88", note: "sage silk satin" })
    expect(cleaned[1].label).toHaveLength(60)
    expect(cleaned[1].note).toHaveLength(160)
    expect(cleaned.map((o) => o.label)).toEqual([
      "Sage silk",
      longLabel.slice(0, 60),
      "Option 3",
      "Option 4",
      "Option 5",
    ])
  })

  it("normalizeStepDraft and validatePlan handle options, needsPick, required-note skip, and tools without note", () => {
    const plain = normalizeStepDraft({ stepId: "s1", tool: "sketch-to-dress", images: { sketch: "sketch-wrap" } })
    expect("options" in plain).toBe(false)
    expect(needsPick(plain)).toBe(false)

    const emptyOpts = normalizeStepDraft({
      stepId: "s1",
      tool: "image-editor",
      images: { image: "dress-slip" },
      options: [{ label: "Bad", colour: "blue", note: "blue" }],
    })
    expect(emptyOpts.options).toEqual([])
    expect(needsPick(emptyOpts)).toBe(true)

    const editorValidation = validatePlan([emptyOpts], LIBRARY, true)
    expect(editorValidation.valid).toBe(true)

    const bgValidation = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "background-changer",
          images: { image: "dress-slip" },
          choices: { backdrop: "Describe it below" },
          options: [{ label: "Garden", colour: "#9caf88", note: "green garden" }],
        }),
      ],
      LIBRARY,
      true,
    )
    expect(bgValidation.valid).toBe(true)

    const noNoteTool = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "try-on",
          images: { dress: "dress-slip", model: "model-ava" },
          options: [{ label: "Sage", colour: "#9caf88", note: "sage silk" }],
        }),
      ],
      LIBRARY,
      true,
    )
    expect(noNoteTool.valid).toBe(false)
    expect(noNoteTool.steps[0].errors.length).toBeGreaterThan(0)
  })

  it("pauses before a step with options, makes one call only, then resumes with the picked note", async () => {
    const madeCleanSketch: Asset = {
      id: "clean-sketch-1",
      kind: "sketch",
      name: "Clean wrap sketch",
      src: "data:image/png;base64,CLEAN",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const madeDress: Asset = {
      id: "gen-dress-opt",
      kind: "dress",
      name: "Sage wrap dress",
      src: "data:image/png;base64,DRESS",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const madeLook: Asset = {
      id: "gen-look-opt",
      kind: "look",
      name: "Ava in Sage wrap",
      src: "data:image/png;base64,LOOK",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }

    const options: StyleOption[] = [
      { label: "Sage silk satin", colour: "#9caf88", note: "sage silk satin" },
      { label: "Navy wool crepe", colour: "#1f2a4d", note: "navy wool crepe" },
    ]
    const drafts = [
      normalizeStepDraft({ stepId: "s1", tool: "sketch-clean", images: { sketch: "sketch-wrap" } }),
      normalizeStepDraft({ stepId: "s2", tool: "sketch-to-dress", images: { sketch: "$step:s1" }, options }),
      normalizeStepDraft({ stepId: "s3", tool: "try-on", images: { dress: "$step:s2", model: "model-ava" } }),
    ]

    let assets = [...LIBRARY]
    const calls: Array<{ toolId: string; note: string }> = []
    const runToolFn = vi.fn(async (tool, picked, brief) => {
      calls.push({ toolId: tool.id, note: brief.note })
      if (tool.id === "sketch-clean") return { asset: madeCleanSketch, demo: false }
      if (tool.id === "sketch-to-dress") {
        expect(picked.sketch?.id).toBe("clean-sketch-1")
        return { asset: madeDress, demo: false }
      }
      expect(picked.dress?.id).toBe("gen-dress-opt")
      return { asset: madeLook, demo: false }
    })

    const paused = await executePlan({
      key: "m1:chain",
      planId: "chain",
      title: "Sketch chain",
      drafts,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })

    expect(calls).toEqual([{ toolId: "sketch-clean", note: "" }])
    expect(paused.status).toBe("waiting")
    expect(paused.connected).toBe(true)
    expect(paused.finishedAt).toBeUndefined()
    expect(paused.steps.map((s) => s.status)).toEqual(["completed", "waiting", "pending"])
    expect(paused.steps[0].startedAt).toEqual(expect.any(Number))
    expect(paused.createdAssetIds).toEqual(["clean-sketch-1"])

    // restorePlanRun leaves waiting alone
    expect(restorePlanRun(paused)).toBe(paused)

    const picked = pickOption(paused, options[0])
    expect(picked).not.toBeNull()
    expect(paused.status).toBe("waiting")
    expect(paused.drafts?.[1].picked).toBeUndefined()
    expect(pickOption(picked!, options[1])).toBeNull()

    const resumed = await executePlan({
      key: "m1:chain",
      planId: "chain",
      title: "Sketch chain",
      drafts,
      resume: picked!,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })

    expect(calls).toEqual([
      { toolId: "sketch-clean", note: "" },
      { toolId: "sketch-to-dress", note: "sage silk satin" },
      { toolId: "try-on", note: "" },
    ])
    expect(resumed.status).toBe("completed")
    expect(resumed.startedAt).toBe(paused.startedAt)
    expect(resumed.costLabel).toBe(paused.costLabel)
    expect(resumed.error).toBeUndefined()
    expect(resumed.createdAssetIds).toEqual(["clean-sketch-1", "gen-dress-opt", "gen-look-opt"])
    expect(resumed.steps.map((s) => s.status)).toEqual(["completed", "completed", "completed"])
    expect(resumed.steps[1].startedAt).toEqual(expect.any(Number))
    expect(resumed.steps[2].startedAt).toEqual(expect.any(Number))
  })

  it("refuses resume and returns to waiting with pick undone when connection changes, earlier asset is missing, or rights are blocked", async () => {
    const madeCleanSketch: Asset = {
      id: "clean-sketch-preflight",
      kind: "sketch",
      name: "Clean sketch",
      src: "data:image/png;base64,CLEAN",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const ownAvatar: Asset = {
      id: "own-avatar",
      kind: "model",
      name: "Consented avatar",
      src: "data:image/png;base64,AVA",
      rights: { basis: "own", confirmed: true, personConsent: true },
      aiGenerated: false,
    }
    const madeDress: Asset = {
      id: "gen-dress-preflight",
      kind: "dress",
      name: "Made dress",
      src: "data:image/png;base64,DRESS",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const madeLook: Asset = {
      id: "gen-look-preflight",
      kind: "look",
      name: "Made look",
      src: "data:image/png;base64,LOOK",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }

    const option: StyleOption = { label: "Sage silk", colour: "#9caf88", note: "sage silk" }
    const drafts = [
      normalizeStepDraft({ stepId: "s1", tool: "sketch-clean", images: { sketch: "sketch-wrap" } }),
      normalizeStepDraft({ stepId: "s2", tool: "sketch-to-dress", images: { sketch: "$step:s1" }, options: [option] }),
      normalizeStepDraft({ stepId: "s3", tool: "try-on", images: { dress: "$step:s2", model: "own-avatar" } }),
    ]

    let assets: Asset[] = [...LIBRARY, ownAvatar]
    const runToolFn = vi.fn(async (tool) => {
      if (tool.id === "sketch-clean") return { asset: madeCleanSketch, demo: false }
      if (tool.id === "sketch-to-dress") return { asset: madeDress, demo: false }
      return { asset: madeLook, demo: false }
    })

    const paused = await executePlan({
      key: "m1:preflight",
      planId: "preflight",
      title: "Preflight test",
      drafts,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })
    expect(runToolFn).toHaveBeenCalledTimes(1)

    // 1. Changed connection
    const pickedForConn = pickOption(paused, option)!
    const connFailed = await executePlan({
      key: "m1:preflight",
      planId: "preflight",
      title: "Preflight test",
      drafts,
      resume: pickedForConn,
      assets,
      connected: false,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: () => {},
    })
    expect(runToolFn).toHaveBeenCalledTimes(1)
    expect(connFailed.status).toBe("waiting")
    expect(connFailed.error).toBeTruthy()
    expect(connFailed.connected).toBe(true)
    expect(connFailed.drafts?.[1].picked).toBeUndefined()
    expect(connFailed.drafts?.[1].note).toBe("")
    expect(connFailed.steps.map((s) => s.status)).toEqual(["completed", "waiting", "pending"])

    // 2. Missing earlier asset
    const pickedForMissing = pickOption(connFailed, option)!
    const missingFailed = await executePlan({
      key: "m1:preflight",
      planId: "preflight",
      title: "Preflight test",
      drafts,
      resume: pickedForMissing,
      assets: [...LIBRARY, ownAvatar], // clean-sketch-preflight omitted
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: () => {},
    })
    expect(runToolFn).toHaveBeenCalledTimes(1)
    expect(missingFailed.status).toBe("waiting")
    expect(missingFailed.error).toBeTruthy()
    expect(missingFailed.drafts?.[1].picked).toBeUndefined()

    // 3. Newly blocked rights on remaining step's input
    const blockedOwnAvatar: Asset = { ...ownAvatar, rights: { basis: "own", confirmed: true, personConsent: false } }
    const pickedForRights = pickOption(missingFailed, option)!
    const rightsFailed = await executePlan({
      key: "m1:preflight",
      planId: "preflight",
      title: "Preflight test",
      drafts,
      resume: pickedForRights,
      assets: [...LIBRARY, madeCleanSketch, blockedOwnAvatar],
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: () => {},
    })
    expect(runToolFn).toHaveBeenCalledTimes(1)
    expect(rightsFailed.status).toBe("waiting")
    expect(rightsFailed.error).toContain("Consented avatar")
    expect(rightsFailed.drafts?.[1].picked).toBeUndefined()

    // 4. Successful resume after fixing clears error
    const pickedValid = pickOption(rightsFailed, option)!
    const ok = await executePlan({
      key: "m1:preflight",
      planId: "preflight",
      title: "Preflight test",
      drafts,
      resume: pickedValid,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })
    expect(ok.status).toBe("completed")
    expect(ok.error).toBeUndefined()
    expect(runToolFn).toHaveBeenCalledTimes(3)
  })

  it("stops cleanly while waiting and supports two pauses in one plan", async () => {
    const madeDress1: Asset = {
      id: "dress-two-1",
      kind: "dress",
      name: "First dress",
      src: "data:image/png;base64,D1",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const madeDress2: Asset = {
      id: "dress-two-2",
      kind: "look",
      name: "Edited dress",
      src: "data:image/png;base64,D2",
      rights: { basis: "generated", confirmed: true },
      aiGenerated: true,
    }
    const opt1: StyleOption = { label: "Sage", colour: "#9caf88", note: "sage silk" }
    const opt2: StyleOption = { label: "Add belt", colour: "#1c1c1c", note: "add a black belt" }
    const drafts = [
      normalizeStepDraft({ stepId: "s1", tool: "sketch-to-dress", images: { sketch: "sketch-wrap" }, options: [opt1] }),
      normalizeStepDraft({ stepId: "s2", tool: "image-editor", images: { image: "$step:s1" }, options: [opt2] }),
    ]

    let assets = [...LIBRARY]
    const runToolFn = vi.fn(async (tool) => {
      if (tool.id === "sketch-to-dress") return { asset: madeDress1, demo: false }
      return { asset: madeDress2, demo: false }
    })

    const wait1 = await executePlan({
      key: "m1:two",
      planId: "two",
      title: "Two pauses",
      drafts,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })
    expect(wait1.status).toBe("waiting")
    expect(wait1.steps.map((s) => s.status)).toEqual(["waiting", "pending"])
    expect(runToolFn).not.toHaveBeenCalled()

    // Stop while waiting cancels waiting & pending steps
    const stopped = stopWaiting(wait1)
    expect(stopped.status).toBe("stopped")
    expect(stopped.finishedAt).toEqual(expect.any(Number))
    expect(stopped.steps.map((s) => s.status)).toEqual(["cancelled", "cancelled"])
    expect(stopWaiting(stopped)).toBe(stopped)

    // Resume first pause -> pauses at second
    const picked1 = pickOption(wait1, opt1)!
    const wait2 = await executePlan({
      key: "m1:two",
      planId: "two",
      title: "Two pauses",
      drafts,
      resume: picked1,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })
    expect(wait2.status).toBe("waiting")
    expect(wait2.steps.map((s) => s.status)).toEqual(["completed", "waiting"])
    expect(runToolFn).toHaveBeenCalledTimes(1)

    // Resume second pause -> completes
    const picked2 = pickOption(wait2, opt2)!
    const done = await executePlan({
      key: "m1:two",
      planId: "two",
      title: "Two pauses",
      drafts,
      resume: picked2,
      assets,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: (batch) => {
        assets = [...assets, ...batch]
      },
    })
    expect(done.status).toBe("completed")
    expect(done.steps.map((s) => s.status)).toEqual(["completed", "completed"])
    expect(runToolFn).toHaveBeenCalledTimes(2)
  })

  it("loads legacy PlanRunState records without the new fields", () => {
    const legacyCompleted: PlanRunState = {
      key: "legacy:1",
      planId: "p1",
      title: "Legacy",
      status: "completed",
      steps: [
        {
          stepId: "s1",
          toolId: "try-on",
          toolName: "Virtual Try-On",
          status: "completed",
          assetIds: ["look-ava-slip"],
          demo: true,
          costLabel: "$0.00 (demo)",
        },
      ],
      createdAssetIds: ["look-ava-slip"],
      startedAt: 1000,
      finishedAt: 2000,
    }
    expect(restorePlanRun(legacyCompleted)).toBe(legacyCompleted)

    const legacyRunning: PlanRunState = { ...legacyCompleted, status: "running", finishedAt: undefined }
    legacyRunning.steps = [{ ...legacyCompleted.steps[0], status: "running" }]
    const restored = restorePlanRun(legacyRunning)
    expect(restored.status).toBe("interrupted")
    expect(restored.steps[0].status).toBe("interrupted")
  })

  it.each([
    ["magic-eraser", "Magic Eraser"],
    ["watermark-removal", "Watermark Removal"],
  ] as const)("refuses brush tool %s in validatePlan and executePlan before runTool with no fetch", async (toolId, toolName) => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal: "test-key" }) })
    const expectedError = `${toolName} needs a brush. Open it in Tools.`
    const drafts = [normalizeStepDraft({ stepId: "s1", tool: toolId, images: { image: "look-ava-slip" } })]

    const validation = validatePlan(drafts, LIBRARY, true)
    expect(validation.valid).toBe(false)
    expect(validation.errors).toEqual([expectedError])
    expect(validation.steps[0]?.errors).toEqual([expectedError])

    const runToolFn = vi.fn(async () => ({ asset: null, demo: false }))
    const failedWithSpy = await executePlan({
      key: `m1:paint-spy:${toolId}`,
      planId: `paint-spy-${toolId}`,
      title: "Paint check",
      drafts,
      assets: LIBRARY,
      connected: true,
      runToolFn,
      onUpdate: () => {},
      onAssetsProduced: () => {},
    })
    expect(failedWithSpy.status).toBe("failed")
    expect(failedWithSpy.error).toBe(expectedError)
    expect(failedWithSpy.steps[0]?.status).toBe("failed")
    expect(failedWithSpy.steps[0]?.message).toBe(expectedError)
    expect(runToolFn).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()

    const failedDefault = await executePlan({
      key: `m1:paint-default:${toolId}`,
      planId: `paint-default-${toolId}`,
      title: "Paint default runner check",
      drafts,
      assets: LIBRARY,
      connected: true,
      onUpdate: () => {},
      onAssetsProduced: () => {},
    })
    expect(failedDefault.status).toBe("failed")
    expect(failedDefault.error).toBe(expectedError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("preserves fabric, dress, and look across smart-recolor while turnaround maps model to look", () => {
    const fabricChain = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "smart-recolor",
          images: { image: "fabric-floral" },
          choices: { mode: "One colour", colour: "Sage" },
        }),
        normalizeStepDraft({
          stepId: "s2",
          tool: "pattern-texture",
          images: { pattern: "$step:s1" },
          choices: { material: "Embroidery" },
        }),
      ],
      LIBRARY,
      true,
    )
    expect(fabricChain.valid).toBe(true)
    expect(fabricChain.steps[0]?.predictedOutputKind).toBe("fabric")

    const dressChain = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "smart-recolor",
          images: { image: "dress-slip" },
          choices: { mode: "One colour", colour: "Navy" },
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
    expect(dressChain.valid).toBe(true)
    expect(dressChain.steps[0]?.predictedOutputKind).toBe("dress")

    const lookStep = validatePlan(
      [
        normalizeStepDraft({
          stepId: "s1",
          tool: "smart-recolor",
          images: { image: "look-ava-slip" },
          choices: { mode: "One colour", colour: "Black" },
        }),
      ],
      LIBRARY,
      true,
    )
    expect(lookStep.valid).toBe(true)
    expect(lookStep.steps[0]?.predictedOutputKind).toBe("look")
  })
})
