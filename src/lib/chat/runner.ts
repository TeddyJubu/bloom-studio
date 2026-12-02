import { checkRights } from "@/lib/rights"
import { defaultChoices, runTool, shownChoices, toolById, type Brief, type Outcome, type Picked, type Tool } from "@/lib/tools"
import type { Asset, Kind } from "@/lib/types"
import { estimatePlanCost, estimateStepCost, type PlanCostEstimate, type StepCostEstimate } from "./pricing"

export interface StyleOption {
  label: string
  colour: string
  note: string
}

export interface RawPlanStep {
  stepId: string
  tool: string
  images?: Record<string, string>
  choices?: Record<string, string>
  note?: string
  options?: unknown
}

export interface StepDraft {
  stepId: string
  tool: string
  images: Record<string, string>
  choices: Record<string, string>
  note: string
  options?: StyleOption[]
  picked?: StyleOption
}

export type StepStatus = "pending" | "running" | "waiting" | "completed" | "failed" | "cancelled" | "interrupted"

export interface StepRunState {
  stepId: string
  toolId: string
  toolName: string
  status: StepStatus
  assetIds: string[]
  demo: boolean
  message?: string
  costLabel: string
  startedAt?: number
}

export interface PlanRunState {
  key: string
  planId: string
  title: string
  status: "idle" | "running" | "waiting" | "completed" | "failed" | "stopped" | "interrupted"
  steps: StepRunState[]
  createdAssetIds: string[]
  sessionId?: string
  drafts?: StepDraft[]
  costLabel?: string
  error?: string
  startedAt: number
  finishedAt?: number
  connected?: boolean
}

export const needsPick = (d: StepDraft): boolean => d.options !== undefined && !d.picked
/** What the step sends: the note approved with the plan, then the pick. */
export const fullNote = (d: StepDraft): string =>
  [d.note.trim(), d.picked?.note].filter(Boolean).join(". ")

const HEX_COLOUR_RE = /^#[0-9a-f]{6}$/i
const MAX_OPTIONS = 5
const MAX_OPTION_LABEL = 60
const MAX_OPTION_NOTE = 160

/** Validates, trims, bounds, and deduplicates model-supplied style options. */
export function cleanOptions(raw: unknown): StyleOption[] {
  if (!Array.isArray(raw)) return []
  const cleaned: StyleOption[] = []
  const seenLabels = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const rec = item as Record<string, unknown>
    if (typeof rec.label !== "string" || typeof rec.colour !== "string" || typeof rec.note !== "string") continue
    const label = rec.label.trim().slice(0, MAX_OPTION_LABEL).trim()
    const colour = rec.colour.trim()
    const note = rec.note.trim().slice(0, MAX_OPTION_NOTE).trim()
    if (!label || !note || !HEX_COLOUR_RE.test(colour)) continue
    const labelKey = label.toLowerCase()
    if (seenLabels.has(labelKey)) continue
    seenLabels.add(labelKey)
    cleaned.push({ label, colour, note })
    if (cleaned.length >= MAX_OPTIONS) break
  }
  return cleaned
}

/** Purely applies a chosen option to a waiting run, transitioning it out of waiting so double-picks return null. */
export function pickOption(run: PlanRunState, option: StyleOption): PlanRunState | null {
  if (run.status !== "waiting") return null
  const idx = run.steps.findIndex((s) => s.status === "waiting")
  if (idx === -1 || !run.drafts?.[idx] || !needsPick(run.drafts[idx])) return null
  return {
    ...run,
    status: "running",
    steps: run.steps.map((s, i) => (i === idx ? { ...s, status: "pending" } : s)),
    drafts: run.drafts.map((d, i) =>
      i === idx ? { ...d, picked: { ...option } } : d,
    ),
  }
}

/** Cancels waiting and pending steps on a paused run and marks the run stopped. */
export function stopWaiting(run: PlanRunState): PlanRunState {
  if (run.status !== "waiting") return run
  return {
    ...run,
    status: "stopped",
    error: undefined,
    finishedAt: Date.now(),
    steps: run.steps.map((step) =>
      step.status === "waiting" || step.status === "pending"
        ? { ...step, status: "cancelled", message: "Skipped after you stopped the plan." }
        : step,
    ),
  }
}

export function planKey(sessionId: string, messageId: string, planId: string) {
  return JSON.stringify([sessionId, messageId, planId])
}

export function restorePlanRun(run: PlanRunState): PlanRunState {
  if (run.status !== "running") return run
  return {
    ...run,
    status: "interrupted",
    finishedAt: Date.now(),
    error: "This run was interrupted. Check fal.ai for any charges before running it again.",
    steps: run.steps.map((step) =>
      step.status === "running"
        ? { ...step, status: "interrupted" }
        : step.status === "pending"
          ? { ...step, status: "cancelled" }
          : step,
    ),
  }
}

export interface StepValidation {
  stepId: string
  valid: boolean
  tool?: Tool
  brief: Brief
  errors: string[]
  predictedOutputKind?: Kind
  cost: StepCostEstimate
}

export interface PlanValidation {
  valid: boolean
  steps: StepValidation[]
  errors: string[]
  cost: PlanCostEstimate
}

const STEP_REF_PREFIX = "$step:"
/** Tools that keep a garment a garment (and smart-recolor a fabric a fabric), and make anything else what they say they make. */
const KIND_PRESERVING_TOOLS = new Set([
  "image-editor",
  "background-remover",
  "background-changer",
  "extender",
  "upscaler",
  "smart-recolor",
  "turnaround",
  "multi-angle",
])

export function parseStepRef(value: string | undefined): string | null {
  if (!value || !value.startsWith(STEP_REF_PREFIX)) return null
  const id = value.slice(STEP_REF_PREFIX.length).trim()
  return id || null
}

export function stepRefFor(stepId: string): string {
  return `${STEP_REF_PREFIX}${stepId}`
}

export function normalizeStepDraft(raw: RawPlanStep): StepDraft {
  const tool = toolById(raw.tool)
  const defaults = tool ? defaultChoices(tool) : {}
  const choices: Record<string, string> = { ...defaults }

  if (tool && raw.choices) {
    for (const c of tool.choices ?? []) {
      const candidate = raw.choices[c.id]
      if (candidate && c.options.includes(candidate)) {
        choices[c.id] = candidate
      }
    }
  } else if (raw.choices) {
    Object.assign(choices, raw.choices)
  }

  // A broken list still pauses, but an empty one padding a tool that takes no note means nothing.
  const options = cleanOptions(raw.options)
  const asked = raw.options !== undefined && (options.length > 0 || !tool || !!tool.note)

  return {
    stepId: raw.stepId,
    tool: raw.tool,
    images: { ...(raw.images ?? {}) },
    choices,
    note: raw.note ?? "",
    ...(asked ? { options } : {}),
  }
}

export function normalizeBrief(tool: Tool, draft: StepDraft): Brief {
  const base = defaultChoices(tool)
  for (const c of tool.choices ?? []) {
    const picked = draft.choices[c.id]
    if (picked && c.options.includes(picked)) base[c.id] = picked
  }
  // Keep only visible conditional choices normalized too.
  for (const c of shownChoices(tool, base)) {
    if (!base[c.id]) base[c.id] = c.initial ?? c.options[0]
  }
  return { note: fullNote(draft), choice: base }
}

function predictOutputKind(
  tool: Tool,
  draft: StepDraft,
  priorKinds: Map<string, Kind>,
  assetsById: Map<string, Asset>,
): Kind {
  if (KIND_PRESERVING_TOOLS.has(tool.id)) {
    const val = draft.images.image
    const refId = parseStepRef(val)
    const kind = refId ? priorKinds.get(refId) : assetsById.get(val)?.kind
    if (kind === "dress" || (kind === "fabric" && tool.id === "smart-recolor")) return kind
  }
  return tool.makes
}

const ZERO_COST: StepCostEstimate = {
  imageCount: 0,
  demo: false,
  min: 0,
  max: 0,
  upperBoundOnly: false,
  hasVectorizingFee: false,
  label: "$0.00",
}

export function validatePlan(
  drafts: readonly StepDraft[],
  assets: readonly Asset[],
  connected: boolean,
): PlanValidation {
  const assetsById = new Map(assets.map((a) => [a.id, a]))
  const priorKinds = new Map<string, Kind>()
  const seenIds = new Set<string>()
  const steps: StepValidation[] = []
  const costBriefs: { tool: Tool; brief: Brief }[] = []
  const errors: string[] = []

  if (drafts.length === 0) {
    errors.push("Plan has no steps.")
  }

  for (let i = 0; i < drafts.length; i++) {
    const draft = drafts[i]
    const stepErrors: string[] = []
    const tool = toolById(draft.tool)

    if (!draft.stepId.trim()) {
      stepErrors.push(`Step ${i + 1} is missing an id.`)
    } else if (seenIds.has(draft.stepId)) {
      stepErrors.push(`Duplicate step id "${draft.stepId}".`)
    }
    seenIds.add(draft.stepId)

    if (!tool) {
      stepErrors.push(`Unknown tool "${draft.tool}".`)
      steps.push({
        stepId: draft.stepId,
        valid: false,
        brief: { note: draft.note.trim(), choice: { ...draft.choices } },
        errors: stepErrors,
        cost: ZERO_COST,
      })
      errors.push(...stepErrors)
      continue
    }

    const brief = normalizeBrief(tool, draft)
    // A pick fills the note later, and some tools count images by it. Approval has to cover that.
    const costBrief = needsPick(draft) ? { ...brief, note: brief.note || "picked later" } : brief
    costBriefs.push({ tool, brief: costBrief })
    const cost = estimateStepCost(tool, costBrief, connected)

    if (tool.paint) {
      stepErrors.push(`${tool.name} needs a brush. Open it in Tools.`)
    }

    for (const slot of tool.inputs) {
      const value = draft.images[slot.key]
      if (!value) {
        if (!slot.optional) stepErrors.push(`Pick an image for ${slot.label.toLowerCase()}.`)
        continue
      }

      const refStepId = parseStepRef(value)
      if (refStepId) {
        const upstreamKind = priorKinds.get(refStepId)
        if (!upstreamKind) {
          stepErrors.push(`"${slot.label}" references step "${refStepId}", which has not run yet.`)
        } else if (!slot.kinds.includes(upstreamKind)) {
          stepErrors.push(`Step "${refStepId}" outputs a ${upstreamKind}, which does not fit ${slot.label.toLowerCase()}.`)
        }
        continue
      }

      const asset = assetsById.get(value)
      if (!asset) {
        stepErrors.push(`Missing image "${value}" for ${slot.label.toLowerCase()}.`)
        continue
      }
      if (!slot.kinds.includes(asset.kind)) {
        stepErrors.push(`"${asset.name}" is a ${asset.kind}, not a ${slot.kinds.join(" or ")}.`)
        continue
      }
      const rights = checkRights(asset)
      if (!rights.allowed) {
        stepErrors.push(`${asset.name}: ${rights.reason}`)
      }
    }

    if (draft.options !== undefined && !tool.note) {
      stepErrors.push(`${tool.name} does not take a note, so it cannot have options.`)
    }
    if (!needsPick(draft)) {
      if (tool.note?.required && !brief.note) {
        stepErrors.push(`Fill in “${tool.note.label}” first.`)
      }
      if (tool.count?.(brief) === 0) {
        stepErrors.push("Choose at least one change first.")
      }
    }
    if (!connected && !tool.demo) {
      stepErrors.push(`Add your fal.ai API key in Settings to use ${tool.name}.`)
    }

    const predictedOutputKind = predictOutputKind(tool, draft, priorKinds, assetsById)
    if (draft.stepId) priorKinds.set(draft.stepId, predictedOutputKind)

    steps.push({
      stepId: draft.stepId,
      valid: stepErrors.length === 0,
      tool,
      brief,
      errors: stepErrors,
      predictedOutputKind,
      cost,
    })
    errors.push(...stepErrors)
  }

  const planCost = estimatePlanCost(costBriefs, connected)

  return {
    valid: errors.length === 0 && drafts.length > 0,
    steps,
    errors,
    cost: planCost,
  }
}

export interface ExecutePlanOptions {
  key: string
  planId: string
  title: string
  sessionId?: string
  drafts: readonly StepDraft[]
  assets: readonly Asset[]
  connected: boolean
  resume?: PlanRunState
  runToolFn?: (tool: Tool, picked: Picked, brief: Brief, expectedConnected?: boolean) => Promise<Outcome>
  shouldStop?: () => boolean
  onUpdate: (state: PlanRunState) => void | Promise<void>
  onAssetsProduced: (assets: Asset[], demo: boolean) => Promise<void> | void
}

function preflightResume(
  resume: PlanRunState,
  runDrafts: readonly StepDraft[],
  validation: PlanValidation,
  connected: boolean,
  startIndex: number,
  stepOutputs: ReadonlyMap<string, Asset>,
): string | null {
  if (resume.connected !== connected) {
    return "The fal.ai connection changed while paused. Restore it, then pick again, or stop the plan."
  }
  if (resume.steps.length !== runDrafts.length) {
    return "Plan steps no longer match the paused run."
  }
  for (let j = startIndex; j < runDrafts.length; j++) {
    if (resume.steps[j]?.status === "completed") continue
    const vStep = validation.steps[j]
    if (!vStep?.valid) {
      return vStep?.errors[0] ?? "Plan cannot continue yet."
    }
    const tool = vStep.tool!
    for (const slot of tool.inputs) {
      const refStepId = parseStepRef(runDrafts[j].images[slot.key])
      if (!refStepId) continue
      const refIdx = runDrafts.findIndex((d) => d.stepId === refStepId)
      if (refIdx < 0 || resume.steps[refIdx]?.status !== "completed") continue
      const asset = stepOutputs.get(refStepId)
      if (!asset) {
        return `Step "${refStepId}" did not keep an image for ${slot.label.toLowerCase()}.`
      }
      if (!slot.kinds.includes(asset.kind)) {
        return `"${asset.name}" is a ${asset.kind}, which cannot be used as ${slot.label.toLowerCase()}.`
      }
      const rights = checkRights(asset)
      if (!rights.allowed) {
        return `${asset.name}: ${rights.reason}`
      }
    }
  }
  return null
}

export async function executePlan({
  key,
  planId,
  title,
  sessionId,
  drafts,
  assets,
  connected,
  resume,
  runToolFn = runTool,
  shouldStop,
  onUpdate,
  onAssetsProduced,
}: ExecutePlanOptions): Promise<PlanRunState> {
  const sourceDrafts = resume ? (resume.drafts ?? drafts) : drafts
  const runDrafts = structuredClone([...sourceDrafts])
  const validation = validatePlan(runDrafts, assets, connected)
  const assetsById = new Map(assets.map((a) => [a.id, a]))
  const stepOutputs = new Map<string, Asset>()
  const createdAssetIds: string[] = resume ? [...resume.createdAssetIds] : []

  let state: PlanRunState
  let startIndex = 0

  if (resume) {
    startIndex = resume.steps.findIndex((s) => s.status !== "completed")
    if (startIndex === -1) return resume

    for (const step of resume.steps) {
      if (step.status !== "completed") continue
      const outId = step.assetIds[0]
      const asset = outId ? assetsById.get(outId) : undefined
      if (asset) stepOutputs.set(step.stepId, asset)
    }

    state = {
      ...resume,
      status: "running",
      error: undefined,
      finishedAt: undefined,
      drafts: runDrafts,
      steps: resume.steps.map((s) =>
        s.status === "completed" ? s : { ...s, status: "pending", message: undefined },
      ),
    }

    const preflightError = preflightResume(resume, runDrafts, validation, connected, startIndex, stepOutputs)
    if (preflightError) {
      const undoneDrafts = runDrafts.map((d, idx) => {
        if (idx !== startIndex) return d
        const next: StepDraft = { ...d }
        delete next.picked
        return next
      })
      state = {
        ...state,
        status: "waiting",
        error: preflightError,
        drafts: undoneDrafts,
        steps: state.steps.map((s, idx) => (idx === startIndex ? { ...s, status: "waiting", message: undefined } : s)),
      }
      await onUpdate(state)
      return state
    }
  } else {
    const startedAt = Date.now()
    const initialSteps: StepRunState[] = runDrafts.map((d, idx) => ({
      stepId: d.stepId,
      toolId: d.tool,
      toolName: validation.steps[idx]?.tool?.name ?? d.tool,
      status: "pending",
      assetIds: [],
      demo: false,
      costLabel: validation.steps[idx]?.cost.label ?? "$0.00",
    }))

    state = {
      key,
      planId,
      title,
      status: "running",
      steps: initialSteps,
      createdAssetIds: [],
      sessionId,
      drafts: runDrafts,
      costLabel: validation.cost.label,
      startedAt,
      connected,
    }

    if (!validation.valid) {
      state = {
        ...state,
        status: "failed",
        error: validation.errors[0] ?? "Plan cannot run yet.",
        finishedAt: Date.now(),
        steps: initialSteps.map((s, idx) => ({
          ...s,
          status: idx === 0 ? "failed" : "cancelled",
          message: idx === 0 ? validation.errors[0] : "Skipped.",
        })),
      }
      await onUpdate(state)
      return state
    }
  }

  const publish = async (next: PlanRunState) => {
    state = next
    await onUpdate(next)
  }

  await publish(state)

  const stop = async (activeIndex?: number) => {
    await publish({
      ...state,
      status: "stopped",
      finishedAt: Date.now(),
      steps: state.steps.map((step, idx) =>
        step.status === "pending" || idx === activeIndex
          ? { ...step, status: "cancelled", message: "Skipped after you stopped the plan." }
          : step,
      ),
    })
  }

  for (let i = startIndex; i < runDrafts.length; i++) {
    if (state.steps[i]?.status === "completed") continue
    if (shouldStop?.()) {
      await stop()
      return state
    }

    const draft = runDrafts[i]
    if (needsPick(draft)) {
      await publish({
        ...state,
        status: "waiting",
        createdAssetIds: [...createdAssetIds],
        steps: state.steps.map((s, idx) => (idx === i ? { ...s, status: "waiting", message: undefined } : s)),
      })
      return state
    }
    const vStep = validation.steps[i]
    const tool = vStep.tool!
    const brief = vStep.brief

    const picked: Picked = {}
    let runtimeError: string | null = tool.paint ? `${tool.name} needs a brush. Open it in Tools.` : null

    for (const slot of tool.inputs) {
      if (runtimeError) break
      const value = draft.images[slot.key]
      if (!value) continue
      const refStepId = parseStepRef(value)
      const asset = refStepId ? stepOutputs.get(refStepId) : assetsById.get(value)
      if (!asset) {
        runtimeError = refStepId
          ? `Step "${refStepId}" did not produce an image for ${slot.label.toLowerCase()}.`
          : `Missing image "${value}" for ${slot.label.toLowerCase()}.`
        break
      }
      if (!slot.kinds.includes(asset.kind)) {
        runtimeError = `"${asset.name}" is a ${asset.kind}, which cannot be used as ${slot.label.toLowerCase()}.`
        break
      }
      const rights = checkRights(asset)
      if (!rights.allowed) {
        runtimeError = `${asset.name}: ${rights.reason}`
        break
      }
      picked[slot.key] = asset
    }

    if (runtimeError) {
      await publish({
        ...state,
        status: "failed",
        error: runtimeError,
        createdAssetIds: [...createdAssetIds],
        finishedAt: Date.now(),
        steps: state.steps.map((s, idx) =>
          idx === i
            ? { ...s, status: "failed", message: runtimeError! }
            : idx > i
              ? { ...s, status: "cancelled", message: `Skipped after step ${i + 1} stopped.` }
              : s,
        ),
      })
      return state
    }

    await publish({
      ...state,
      steps: state.steps.map((s, idx) =>
        idx === i ? { ...s, status: "running", message: undefined, startedAt: Date.now() } : s,
      ),
    })

    if (shouldStop?.()) {
      await stop(i)
      return state
    }

    let outcome: Outcome
    try {
      outcome = await runToolFn(tool, picked, brief, connected)
    } catch (e) {
      outcome = { asset: null, demo: !connected, message: (e as Error).message || "Unexpected tool error." }
    }

    if (!outcome.asset) {
      const reason = outcome.message ?? `${tool.name} did not produce an image.`
      await publish({
        ...state,
        status: "failed",
        error: reason,
        createdAssetIds: [...createdAssetIds],
        finishedAt: Date.now(),
        steps: state.steps.map((s, idx) =>
          idx === i
            ? { ...s, status: "failed", demo: outcome.demo, message: reason }
            : idx > i
              ? { ...s, status: "cancelled", message: `Skipped after step ${i + 1} stopped.` }
              : s,
        ),
      })
      return state
    }

    const produced = [outcome.asset, ...(outcome.others ?? [])]
    stepOutputs.set(draft.stepId, outcome.asset)
    for (const asset of produced) {
      assetsById.set(asset.id, asset)
      createdAssetIds.push(asset.id)
    }
    await onAssetsProduced(produced, outcome.demo)

    await publish({
      ...state,
      createdAssetIds: [...createdAssetIds],
      steps: state.steps.map((s, idx) =>
        idx === i
          ? {
              ...s,
              status: "completed",
              assetIds: produced.map((a) => a.id),
              demo: outcome.demo,
              message: outcome.message,
            }
          : s,
      ),
    })
  }

  await publish({
    ...state,
    status: "completed",
    createdAssetIds: [...createdAssetIds],
    finishedAt: Date.now(),
  })
  return state
}
