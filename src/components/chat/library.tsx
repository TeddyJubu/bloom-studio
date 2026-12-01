import { BuiltinActionType, createLibrary, defineComponent, useIsStreaming, useRenderNode, useTriggerAction, type ElementNode } from "@openuidev/react-lang"
import { Button as UiButton } from "@ui-sdk/react/button"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import { ArrowRight, BookmarkPlus, ChevronDown, Columns2, Download, ExternalLink, LoaderCircle, ShieldAlert, Shirt, Sparkles, Square } from "lucide-react"
import { useId, useMemo, useRef, useState } from "react"
import { z } from "zod/v4"
import { AddAssetDialog } from "@/components/AddAssetDialog"
import { TONE } from "@/components/RightsPanel"
import { ToolIcon } from "@/components/ToolIcon"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioCard, RadioGroup } from "@/components/ui/radio"
import { Select } from "@/components/ui/select"
import { fullNote, needsPick, normalizeStepDraft, parseStepRef, planKey, validatePlan, type RawPlanStep, type StepDraft, type StepRunState } from "@/lib/chat/runner"
import { imageExtension } from "@/lib/download"
import {
  AssetStripProps,
  AssetUploadProps,
  CHAT_DESCRIPTIONS,
  makeActionSuggestionsProps,
  makeChatBlockProps,
  makeToolPlanProps,
  PlanStepProps,
  SuggestionProps,
  ToolCompareProps,
} from "@/lib/chat/schema"
import { checkRights } from "@/lib/rights"
import { shownChoices, type Choice, type Slot, type Tool } from "@/lib/tools"
import type { Asset, Kind } from "@/lib/types"
import { cn } from "@/lib/utils"
import { AssetPicker, type UpstreamStepOption } from "./AssetPicker"
import { useChatRuntime, useMessageId } from "./context"
import { PlanChain, safeHexColour } from "./PlanChain"

const SAVE_TO: Record<Kind, string> = {
  dress: "designs",
  sketch: "sketches",
  fabric: "fabrics",
  look: "photos",
  model: "avatars",
}

const KIND_LABEL: Record<Kind, string> = {
  dress: "Design",
  model: "Avatar",
  sketch: "Sketch",
  look: "Photo",
  fabric: "Fabric",
}

function extractRawSteps(nodes: unknown): RawPlanStep[] {
  if (!Array.isArray(nodes)) return []
  const list: RawPlanStep[] = []
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue
    const el = node as ElementNode
    const p = (el.props ?? {}) as Partial<RawPlanStep>
    if (typeof p.stepId === "string" && typeof p.tool === "string") {
      list.push({
        stepId: p.stepId,
        tool: p.tool,
        images: p.images && typeof p.images === "object" ? p.images : undefined,
        choices: p.choices && typeof p.choices === "object" ? p.choices : undefined,
        note: typeof p.note === "string" ? p.note : undefined,
        ...(p.options !== undefined ? { options: p.options } : {}),
      })
    }
  }
  return list
}

function StepStatusBadge({ status, demo }: { status: StepRunState["status"]; demo: boolean }) {
  if (status === "running") {
    return (
      <span className="tone stamp">
        <LoaderCircle className="size-3 animate-spin" aria-hidden /> Running
      </span>
    )
  }
  if (status === "waiting") {
    return <span className="tone tone-warn stamp">Waiting for pick</span>
  }
  if (status === "completed") {
    return <span className="tone tone-ok stamp">{demo ? "Done · demo" : "Done"}</span>
  }
  if (status === "failed") {
    return <span className="tone tone-blocked stamp">Failed</span>
  }
  if (status === "interrupted") {
    return <span className="tone tone-warn stamp">Interrupted</span>
  }
  if (status === "cancelled") {
    return <span className="tone tone-warn stamp">Skipped</span>
  }
  return <span className="tone stamp">Pending</span>
}

function StepChoice({
  choice,
  value,
  disabled,
  onChange,
}: {
  choice: Choice
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const labelId = useId()
  if (choice.menu) {
    return (
      <div className="flex flex-col items-start gap-1">
        <span id={labelId} className="stamp text-muted-foreground">{choice.label}</span>
        {disabled ? (
          <span className="rounded-md bg-card px-2.5 py-1.5 text-xs text-foreground ring-1 ring-border">{value}</span>
        ) : (
          <Select
            aria-labelledby={labelId}
            value={value}
            onValueChange={onChange}
            options={choice.options}
            className="min-w-40"
          />
        )}
      </div>
    )
  }
  return (
    <RadioGroup
      aria-label={choice.label}
      value={value}
      disabled={disabled}
      onValueChange={onChange}
      className="relative flex flex-col gap-1"
    >
      <span className="stamp text-muted-foreground">{choice.label}</span>
      <div className="flex flex-wrap gap-1.5">
        {choice.options.map((opt) => (
          <RadioCard
            key={opt}
            value={opt}
            className="choice-chip min-h-7 rounded-md bg-card px-2.5 py-1 text-left text-xs font-medium text-muted-foreground ring-1 ring-border outline-none hover:text-foreground data-checked:text-foreground data-checked:ring-foreground"
          >
            {opt}
          </RadioCard>
        ))}
      </div>
    </RadioGroup>
  )
}

function SlotButton({
  slot,
  value,
  assetsById,
  stepIndexById,
  active,
  disabled,
  onToggle,
}: {
  slot: Slot
  value: string | undefined
  assetsById: ReadonlyMap<string, Asset>
  stepIndexById: ReadonlyMap<string, number>
  active: boolean
  disabled: boolean
  onToggle: () => void
}) {
  const refStepId = parseStepRef(value)
  const asset = !refStepId && value ? assetsById.get(value) : undefined
  const rights = asset ? checkRights(asset) : null
  const refIndex = refStepId ? stepIndexById.get(refStepId) : undefined

  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={active}
      onClick={onToggle}
      className={cn(
        "flex min-w-28 max-w-36 flex-col gap-1 rounded-lg bg-card p-1.5 text-left ring-1 transition-shadow disabled:pointer-events-none disabled:opacity-80",
        active ? "ring-foreground" : "ring-border hover:ring-ash",
      )}
    >
      <span className="stamp text-muted-foreground">
        {slot.label}
        {slot.optional ? " (opt)" : ""}
      </span>
      {asset ? (
        <>
          <img
            src={asset.src}
            alt={asset.name}
            className={cn(
              "aspect-[3/4] w-full rounded object-cover object-top",
              asset.kind === "sketch" && "bg-white object-contain",
            )}
          />
          <span className="truncate text-xs font-medium text-foreground">{asset.name}</span>
          {rights && <span className={cn("w-fit tone stamp", TONE[rights.tone])}>{rights.label}</span>}
        </>
      ) : refStepId ? (
        <div className="grid aspect-[3/4] w-full place-items-center rounded border border-dashed border-ash bg-muted/40 p-2 text-center">
          <div className="flex flex-col items-center gap-1">
            <Sparkles className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-xs font-medium text-foreground">
              {refIndex !== undefined ? `Output of step ${refIndex + 1}` : `Step ${refStepId}`}
            </span>
          </div>
        </div>
      ) : (
        <div className="grid aspect-[3/4] w-full place-items-center rounded border border-dashed border-ash bg-muted/30 p-2 text-center text-xs text-muted-foreground">
          {disabled ? "Not picked" : `Pick ${slot.label.toLowerCase()}`}
        </div>
      )}
    </button>
  )
}

function StepResults({
  assets,
  sourceAsset,
  demo,
  message,
}: {
  assets: readonly Asset[]
  sourceAsset?: Asset
  demo: boolean
  message?: string
}) {
  const { isSaved, onSaveAsset, onUseOnModel, onInspectAsset, onSendPrompt } = useChatRuntime()
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [comparing, setComparing] = useState(false)
  const active = assets[selectedIndex] ?? assets[0]
  if (!active) return null

  return (
    <div className="mt-2 flex flex-col gap-2.5 rounded-lg bg-muted/40 p-3 ring-1 ring-border">
      {comparing && sourceAsset ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <span className="stamp text-muted-foreground">Before · {sourceAsset.name}</span>
            <button type="button" onClick={() => onInspectAsset(sourceAsset)} className="overflow-hidden rounded-lg bg-card ring-1 ring-border">
              <img
                src={sourceAsset.src}
                alt={sourceAsset.name}
                className={cn("aspect-[3/4] w-full object-cover object-top", sourceAsset.kind === "sketch" && "bg-white object-contain")}
              />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <span className="stamp text-muted-foreground">After · {active.name}</span>
            <button type="button" onClick={() => onInspectAsset(active)} className="overflow-hidden rounded-lg bg-card ring-1 ring-border">
              <img
                src={active.src}
                alt={active.name}
                className={cn("aspect-[3/4] w-full object-cover object-top", active.kind === "sketch" && "bg-white object-contain")}
              />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-start gap-3">
          <button
            type="button"
            onClick={() => onInspectAsset(active)}
            className="group relative max-w-[220px] overflow-hidden rounded-lg bg-card ring-1 ring-border transition-shadow hover:ring-ash"
          >
            <img
              src={active.src}
              alt={active.name}
              className={cn(
                "max-h-72 w-auto object-contain",
                active.kind === "sketch" && "bg-white p-3",
              )}
            />
            <span className="photo-tag stamp absolute top-2 left-2">
              AI-generated{demo ? " · demo" : ""}
            </span>
          </button>

          {assets.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Images in this step">
              {assets.map((a, idx) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={a.id === active.id}
                  onClick={() => setSelectedIndex(idx)}
                  className={cn(
                    "w-14 overflow-hidden rounded-md bg-card p-0.5 ring-1",
                    a.id === active.id ? "ring-foreground" : "ring-border hover:ring-ash",
                  )}
                >
                  <img
                    src={a.src}
                    alt={a.name}
                    className={cn("aspect-[3/4] w-full rounded object-cover object-top", a.kind === "sketch" && "bg-white object-contain")}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {message && <p className="text-xs text-charcoal">{message}</p>}

      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" variant="outline" size="sm" onClick={() => onSaveAsset(active)} disabled={isSaved(active)}>
          <BookmarkPlus />
          {isSaved(active) ? `Saved to ${SAVE_TO[active.kind]}` : `Save to ${SAVE_TO[active.kind]}`}
        </Button>
        {active.kind === "dress" && onUseOnModel && (
          <Button type="button" size="sm" onClick={() => onUseOnModel(active)}>
            <Shirt />
            Use on a model
          </Button>
        )}
        <a
          data-slot="button"
          href={active.src}
          download={`${active.name}.${imageExtension(active.src)}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <Download />
          Download
        </a>
        {sourceAsset && (
          <Button type="button" variant="ghost" size="sm" aria-pressed={comparing} onClick={() => setComparing((c) => !c)}>
            <Columns2 />
            {comparing ? "Single view" : "Compare"}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onSendPrompt(`Use "${active.name}" (${active.id}) next`)}
        >
          <ArrowRight />
          Use next
        </Button>
      </div>
    </div>
  )
}

function PlanStepCard({
  index,
  draft,
  tool,
  brief,
  errors,
  costLabel,
  runStep,
  upstreamSteps,
  stepIndexById,
  stepCount,
  locked,
  initiallyOpen,
  canRemove,
  onMove,
  onRemove,
  stepOutputs,
  announce,
  onUpdate,
}: {
  index: number
  draft: StepDraft
  tool?: Tool
  brief: { note: string; choice: Record<string, string> }
  errors: readonly string[]
  costLabel: string
  runStep?: StepRunState
  upstreamSteps: readonly UpstreamStepOption[]
  stepIndexById: ReadonlyMap<string, number>
  stepCount: number
  locked: boolean
  initiallyOpen: boolean
  canRemove: boolean
  onMove: (to: number) => void
  onRemove: () => void
  stepOutputs: ReadonlyMap<string, string>
  /** Off when the linked strip already announces changes. */
  announce: boolean
  onUpdate: (next: StepDraft) => void
}) {
  const { assets, assetsById, onAddAsset, onLoadPexels, onOpenTool } = useChatRuntime()
  const [openSlotKey, setOpenSlotKey] = useState<string | null>(null)
  const [open, setOpen] = useState(initiallyOpen)

  if (!tool) {
    return (
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="plan-step rounded-lg bg-paper-white ring-1 ring-border">
        <summary className="plan-step-summary flex cursor-pointer list-none items-center gap-2 p-3">
          <span className="stamp">Step {index + 1}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">Unknown tool “{draft.tool}”</span>
          <span className="tone tone-warn stamp">Needs input</span>
          <ChevronDown className="step-chevron size-4 shrink-0 text-muted-foreground" aria-hidden />
        </summary>
        <p className="px-3 pb-3 text-xs text-foreground">Choose a supported tool before approval.</p>
      </details>
    )
  }

  const activeSlot = tool.inputs.find((s) => s.key === openSlotKey)
  const visibleChoices = shownChoices(tool, brief.choice)
  const producedAssets = (runStep?.assetIds ?? []).map((id) => assetsById.get(id)).filter((a): a is Asset => !!a)
  const firstInputKey = tool.inputs[0]?.key
  const firstInputVal = firstInputKey ? draft.images[firstInputKey] : undefined
  const firstInputRef = parseStepRef(firstInputVal)
  const firstInputAsset = firstInputRef
    ? undefined
    : firstInputVal
      ? assetsById.get(firstInputVal)
      : undefined
  const resolvedInputs = Object.fromEntries(tool.inputs.flatMap((slot) => {
    const value = draft.images[slot.key]
    const ref = parseStepRef(value)
    const resolved = ref ? stepOutputs.get(ref) : value
    return resolved ? [[slot.key, resolved]] : []
  }))
  const stepState = runStep
    ? <StepStatusBadge status={runStep.status} demo={runStep.demo} />
    : errors.length > 0
      ? <span className="tone tone-warn stamp">Needs input</span>
      : <span className="tone tone-ok stamp">Ready</span>

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="plan-step rounded-lg bg-paper-white ring-1 ring-border"
    >
      <summary className="plan-step-summary flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1.5 p-3">
        <span className="stamp text-muted-foreground">Step {index + 1}</span>
        <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
          <span className="mr-1 inline-flex align-middle [&_svg]:size-3.5"><ToolIcon id={tool.id} /></span>
          {tool.name}
        </span>
        <span className="stamp text-muted-foreground">{costLabel}</span>
        <span aria-live={announce ? "polite" : undefined} aria-atomic="true">{stepState}</span>
        <ChevronDown className="step-chevron size-4 shrink-0 text-muted-foreground" aria-hidden />
      </summary>
      <div className="flex flex-col gap-2.5 px-3 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenTool(tool.id, { ...draft, note: fullNote(draft) }, resolvedInputs)}>
            <ExternalLink aria-hidden />
            Open in Tools
          </Button>
          {!locked && (
            <>
              <Button type="button" variant="ghost" size="sm" disabled={index === 0} onClick={() => onMove(index - 1)}>
                Move earlier
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={index >= stepCount - 1} onClick={() => onMove(index + 1)}>
                Move later
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={!canRemove} onClick={onRemove}>
                Remove step
              </Button>
            </>
          )}
        </div>

      {tool.inputs.length > 0 && (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap gap-2">
            {tool.inputs.map((slot) => (
              <SlotButton
                key={slot.key}
                slot={slot}
                value={draft.images[slot.key]}
                assetsById={assetsById}
                stepIndexById={stepIndexById}
                active={openSlotKey === slot.key}
                disabled={locked}
                onToggle={() => setOpenSlotKey((curr) => (curr === slot.key ? null : slot.key))}
              />
            ))}
          </div>
          {!locked && activeSlot && (
            <AssetPicker
              slot={activeSlot}
              selectedValue={draft.images[activeSlot.key]}
              assets={assets}
              upstreamSteps={upstreamSteps}
              onAddAsset={onAddAsset}
              onLoadPexels={onLoadPexels}
              onPick={(val) => {
                const nextImages = { ...draft.images }
                if (val) nextImages[activeSlot.key] = val
                else delete nextImages[activeSlot.key]
                onUpdate({ ...draft, images: nextImages })
              }}
              onClose={() => setOpenSlotKey(null)}
            />
          )}
        </div>
      )}

      {visibleChoices.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {visibleChoices.map((c) => (
            <StepChoice
              key={c.id}
              choice={c}
              value={brief.choice[c.id] ?? c.initial ?? c.options[0]}
              disabled={locked}
              onChange={(val) => onUpdate({ ...draft, choices: { ...draft.choices, [c.id]: val } })}
            />
          ))}
        </div>
      )}

      {draft.options !== undefined && (
        <div className="flex flex-col gap-1.5">
          <span className="stamp text-muted-foreground">
            {draft.picked ? "Chosen colour & fabric" : "Colour & fabric options (pick during run)"}
          </span>
          {draft.options.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {draft.options.map((opt, idx) => {
                const isPicked = draft.picked?.label === opt.label && draft.picked?.note === opt.note
                return (
                  <span
                    key={`${opt.label}-${idx}`}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md bg-card px-2 py-1 text-xs ring-1",
                      isPicked ? "font-medium text-foreground ring-foreground" : "text-charcoal ring-border",
                    )}
                  >
                    <span
                      className="plan-chain-swatch"
                      style={{ backgroundColor: safeHexColour(opt.colour) }}
                      aria-hidden="true"
                    />
                    <span>{opt.label}</span>
                  </span>
                )
              })}
              {draft.picked &&
                !draft.options.some((o) => o.label === draft.picked?.label && o.note === draft.picked?.note) && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-card px-2 py-1 text-xs font-medium text-foreground ring-1 ring-foreground">
                    <span
                      className="plan-chain-swatch"
                      style={{ backgroundColor: safeHexColour(draft.picked.colour) }}
                      aria-hidden="true"
                    />
                    <span>{draft.picked.label}</span>
                  </span>
                )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No set options. Use Surprise me when this step is reached.
            </p>
          )}
        </div>
      )}

      {tool.note && (
        <Field className="flex flex-col gap-1">
          <FieldLabel className="stamp text-muted-foreground">
            {tool.note.label}
            {!tool.note.required && " (optional)"}
          </FieldLabel>
          <Input
            value={draft.note}
            disabled={locked}
            placeholder={needsPick(draft) ? "Your pick is added here when the step runs" : tool.note.placeholder}
            onChange={(e) => onUpdate({ ...draft, note: e.currentTarget.value })}
          />
        </Field>
      )}

      {!runStep && errors.length > 0 && (
        <div className="flex flex-col gap-1">
          {errors.map((err, i) => (
            <p key={i} className="flex items-start gap-1.5 text-xs text-foreground">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{err}</span>
            </p>
          ))}
        </div>
      )}

      {runStep?.status === "failed" && runStep.message && (
        <p role="alert" className="notice text-xs">
          {runStep.message}
        </p>
      )}

      {runStep?.status === "cancelled" && runStep.message && (
        <p className="text-xs text-muted-foreground">{runStep.message}</p>
      )}

      {producedAssets.length > 0 && (
        <StepResults
          assets={producedAssets}
          sourceAsset={firstInputAsset}
          demo={runStep?.demo ?? false}
          message={runStep?.message}
        />
      )}
      </div>
    </details>
  )
}

function ToolPlanCard({
  planId,
  title,
  summary,
  rawSteps,
}: {
  planId: string
  title: string
  summary?: string
  rawSteps: RawPlanStep[]
}) {
  const messageId = useMessageId()
  const isStreaming = useIsStreaming()
  const { assets, assetsById, connected, planDrafts, planRuns, setPlanDraft, runPlan, pickPlanOption, sessionId, runsLoaded, stopping, stopPlan, onInspectAsset } = useChatRuntime()

  const key = planKey(sessionId ?? "", messageId, planId || "plan")
  const runState = sessionId ? planRuns[key] : undefined
  const [editing, setEditing] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const baseDrafts = useMemo(() => rawSteps.map(normalizeStepDraft), [rawSteps])
  const drafts =
    editing || !runState
      ? planDrafts[key] ?? runState?.drafts ?? baseDrafts
      : runState.drafts ?? baseDrafts
  const validation = useMemo(() => validatePlan(drafts, assets, connected), [drafts, assets, connected])
  const visibleRun = editing ? undefined : runState
  const terminal = visibleRun?.status === "completed" || visibleRun?.status === "failed" ||
    visibleRun?.status === "stopped" || visibleRun?.status === "interrupted"
  const locked = isStreaming || runState?.status === "running" || runState?.status === "waiting" || (!!terminal && !editing)
  const showChain = drafts.length >= 2 || drafts.some((d) => d.options !== undefined)
  const displayCost = visibleRun?.costLabel ?? validation.cost.label

  const stepIndexById = useMemo(() => {
    const map = new Map<string, number>()
    drafts.forEach((d, idx) => map.set(d.stepId, idx))
    return map
  }, [drafts])
  const stepKeys = useMemo(() => {
    const counts = new Map<string, number>()
    drafts.forEach((draft) => counts.set(draft.stepId, (counts.get(draft.stepId) ?? 0) + 1))
    return drafts.map((draft, index) =>
      draft.stepId && counts.get(draft.stepId) === 1 ? draft.stepId : `${draft.stepId || "missing"}-${index}`,
    )
  }, [drafts])
  const stepOutputs = useMemo(
    () => new Map((visibleRun?.steps ?? []).flatMap((step) => step.assetIds[0] ? [[step.stepId, step.assetIds[0]] as const] : [])),
    [visibleRun],
  )

  const updateStep = (index: number, next: StepDraft) => {
    if (locked) return
    const updated = drafts.map((d, i) => (i === index ? next : d))
    setPlanDraft(key, updated)
  }
  const moveStep = (from: number, to: number) => {
    if (locked || to < 0 || to >= drafts.length || from === to) return
    const next = [...drafts]
    const [step] = next.splice(from, 1)
    if (!step) return
    next.splice(to, 0, step)
    setPlanDraft(key, next)
  }
  const removeStep = (index: number) => {
    if (locked || drafts.length <= 1) return
    setPlanDraft(key, drafts.filter((_, i) => i !== index))
  }

  const runNow = async () => {
    if (locked || !validation.valid || !runsLoaded || !sessionId) return
    setEditing(false)
    titleRef.current?.focus()
    await runPlan(key, planId || "plan", title, drafts)
  }

  const headerPill = isStreaming ? (
    <span className="tone stamp">
      <LoaderCircle className="size-3 animate-spin" aria-hidden /> Planning
    </span>
  ) : visibleRun?.status === "running" ? (
    <span className="tone stamp">
      <LoaderCircle className="size-3 animate-spin" aria-hidden /> Running
    </span>
  ) : visibleRun?.status === "waiting" ? (
    <span className="tone tone-warn stamp">Waiting for pick</span>
  ) : visibleRun?.status === "completed" ? (
    <span className="tone tone-ok stamp">Completed</span>
  ) : visibleRun?.status === "failed" ? (
    <span className="tone tone-blocked stamp">Failed</span>
  ) : visibleRun?.status === "stopped" ? (
    <span className="tone tone-warn stamp">Stopped</span>
  ) : visibleRun?.status === "interrupted" ? (
    <span className="tone tone-warn stamp">Interrupted</span>
  ) : validation.valid ? (
    <span className="tone tone-ok stamp">Ready</span>
  ) : (
    <span className="tone tone-warn stamp">Needs input</span>
  )

  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
      style={{ boxShadow: "var(--studio-card)" }}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 ref={titleRef} tabIndex={-1} className="text-sm font-medium text-foreground">{title}</h3>
          {summary && <p className="mt-0.5 text-xs text-charcoal">{summary}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <span className="stamp text-muted-foreground">
              {drafts.length} {drafts.length === 1 ? "step" : "steps"}
            </span>
            {headerPill}
          </div>
        </div>
      </header>

      {showChain && (
        <PlanChain
          drafts={drafts}
          validation={validation}
          run={visibleRun}
          assetsById={assetsById}
          disabled={!runsLoaded || !sessionId || isStreaming}
          stopping={stopping.has(key)}
          onInspectAsset={onInspectAsset}
          onPickOption={(option) => pickPlanOption(key, option)}
        />
      )}

      <div className="plan-step-list flex max-h-[min(46svh,28rem)] flex-col gap-2.5 overflow-y-auto overscroll-contain pr-1">
        {drafts.length === 0 && isStreaming && (
          <div className="rounded-lg border border-dashed border-ash p-3 text-xs text-muted-foreground">
            Building steps…
          </div>
        )}
        {drafts.map((draft, i) => {
          const vStep = validation.steps[i]
          const upstreamSteps: UpstreamStepOption[] = []
          for (let j = 0; j < i; j++) {
            const upVal = validation.steps[j]
            if (upVal?.tool && upVal.predictedOutputKind) {
              upstreamSteps.push({
                stepId: drafts[j].stepId,
                index: j,
                toolName: upVal.tool.name,
                kind: upVal.predictedOutputKind,
              })
            }
          }

          return (
            <PlanStepCard
              key={stepKeys[i]}
              index={i}
              draft={draft}
              tool={vStep?.tool}
              brief={vStep?.brief ?? { note: draft.note, choice: draft.choices }}
              errors={vStep?.errors ?? []}
              costLabel={visibleRun?.steps[i]?.costLabel ?? vStep?.cost.label ?? "$0.00"}
              runStep={visibleRun?.steps[i]}
              upstreamSteps={upstreamSteps}
              stepIndexById={stepIndexById}
              stepCount={drafts.length}
              locked={locked}
              initiallyOpen={drafts.length === 1}
              canRemove={drafts.length > 1}
              onMove={(to) => moveStep(i, to)}
              onRemove={() => removeStep(i)}
              stepOutputs={stepOutputs}
              announce={!showChain}
              onUpdate={(next) => updateStep(i, next)}
            />
          )
        })}
      </div>

      <footer className="flex shrink-0 flex-col gap-2.5 border-t pt-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            {visibleRun ? "Approved estimate" : "Estimated total"}: {displayCost}
          </p>
          <p aria-live={showChain ? undefined : "polite"} aria-atomic="true" className="mt-1">
          {isStreaming ? (
            <span>Waiting for the plan to finish before approval.</span>
          ) : visibleRun?.status === "completed" ? (
            <span>
              Plan finished ({visibleRun.createdAssetIds.length}{" "}
              {visibleRun.createdAssetIds.length === 1 ? "result" : "results"} added). Estimates aren't charges; check fal.ai for the actual amount.
            </span>
          ) : visibleRun?.status === "failed" ? (
            <span className="text-foreground">
              {visibleRun.error ?? "Plan failed."}
              {!visibleRun.error?.includes("could not start because") &&
                !visibleRun.error?.includes("Check fal.ai") &&
                " The provider may have charged for steps that started; check fal.ai."}
            </span>
          ) : visibleRun?.status === "running" ? (
            <span>Running sequentially. A provider request already started may still charge; stopping prevents downstream steps.</span>
          ) : visibleRun?.status === "waiting" ? (
            <span>Paused for your choice. Pick an option above to continue.</span>
          ) : visibleRun?.status === "stopped" ? (
            <span>Stopped after the current step. Estimates aren't charges; check fal.ai for the actual amount.</span>
          ) : visibleRun?.status === "interrupted" ? (
            <span className="text-foreground">
              {visibleRun.error ?? "This run was interrupted. Check fal.ai for any charges before running it again."}
            </span>
          ) : !runsLoaded ? (
            <span>Waiting for saved chat runs to load before approval is available.</span>
          ) : !sessionId ? (
            <span>Waiting for an Eve chat session so this run can be saved safely.</span>
          ) : validation.valid ? (
            <span>
              {validation.cost.imageCount} {validation.cost.imageCount === 1 ? "image" : "images"} ·{" "}
              {validation.cost.paidSteps === 0
                ? "Runs locally without fal.ai credits."
                : "Review the steps before approving."}
            </span>
          ) : (
            <span className="text-foreground">{validation.errors[0] ?? "Complete the required inputs above."}</span>
          )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(visibleRun?.status === "running" || visibleRun?.status === "waiting") && (
            <Button type="button" variant="outline" disabled={stopping.has(key)} onClick={() => stopPlan(key)}>
              <Square />
              {visibleRun.status === "waiting"
                ? (stopping.has(key) ? "Stopping plan" : "Stop plan")
                : (stopping.has(key) ? "Stopping after this step" : "Stop after this step")}
            </Button>
          )}

          {terminal && !editing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const resetDrafts = (runState?.drafts ?? baseDrafts).map((d) => {
                  if (d.options === undefined && !d.picked) return d
                  const next: StepDraft = { ...d }
                  delete next.picked
                  return next
                })
                setPlanDraft(key, resetDrafts)
                setEditing(true)
              }}
            >
              Edit and run again
            </Button>
          )}

          {!visibleRun && (
            <UiButton
              type="button"
              disabled={!validation.valid || isStreaming || !runsLoaded || !sessionId}
              pendingAnnouncement={`Running ${title}`}
              onClick={runNow}
              className={cn(buttonVariants({ variant: "default", size: "default" }))}
            >
              <Sparkles />
              {validation.cost.demoSteps > 0 && validation.cost.paidSteps === 0
                ? `Run demo · ${drafts.length === 1 ? "1 step" : `${drafts.length} steps`}`
                : `Approve & run · ${validation.cost.label}`}
            </UiButton>
          )}
        </div>
      </footer>
    </section>
  )
}

const PlanStepComp = defineComponent({
  name: "PlanStep",
  description: CHAT_DESCRIPTIONS.PlanStep,
  props: PlanStepProps,
  component: () => null,
})

const ToolPlanComp = defineComponent({
  name: "ToolPlan",
  description: CHAT_DESCRIPTIONS.ToolPlan,
  props: makeToolPlanProps(PlanStepComp.ref),
  component: ({ props }) => {
    const rawSteps = extractRawSteps(props.steps)
    return (
      <ToolPlanCard
        planId={props.planId}
        title={props.title}
        summary={props.summary}
        rawSteps={rawSteps}
      />
    )
  },
})

const AssetStripComp = defineComponent({
  name: "AssetStrip",
  description: CHAT_DESCRIPTIONS.AssetStrip,
  props: AssetStripProps,
  component: ({ props }) => {
    const { assetsById, onInspectAsset, onSendPrompt } = useChatRuntime()
    const items = (props.assetIds ?? []).map((id) => assetsById.get(id)).filter((a): a is Asset => !!a)

    return (
      <section
        aria-label={props.title}
        className="flex flex-col gap-2.5 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10"
        style={{ boxShadow: "var(--studio-card)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="stamp text-muted-foreground">{props.title}</h3>
          <span className="stamp text-muted-foreground">{items.length}</span>
        </div>
        {items.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(108px,1fr))] gap-2.5">
            {items.map((asset) => {
              const check = checkRights(asset)
              return (
                <div key={asset.id} className="flex flex-col gap-1.5 rounded-lg bg-paper-white p-1.5 ring-1 ring-border">
                  <button
                    type="button"
                    onClick={() => onInspectAsset(asset)}
                    className="overflow-hidden rounded bg-card"
                  >
                    <img
                      src={asset.src}
                      alt={asset.name}
                      className={cn(
                        "aspect-[3/4] w-full object-cover object-top",
                        asset.kind === "sketch" && "bg-white object-contain",
                      )}
                    />
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{asset.name}</p>
                    <p className="stamp text-muted-foreground">{KIND_LABEL[asset.kind]}</p>
                  </div>
                  <span className={cn("w-fit tone stamp", TONE[check.tone])}>{check.label}</span>
                  <button
                    type="button"
                    onClick={() => onSendPrompt(`Use "${asset.name}" (${asset.id})`)}
                    className="mt-auto text-left text-[11px] font-medium text-charcoal hover:text-foreground"
                  >
                    Use in chat →
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No matching assets found in the studio library.</p>
        )}
      </section>
    )
  },
})

const AssetUploadComp = defineComponent({
  name: "AssetUpload",
  description: CHAT_DESCRIPTIONS.AssetUpload,
  props: AssetUploadProps,
  component: ({ props }) => {
    const { onAddAsset, onSendPrompt } = useChatRuntime()
    const kindLabel = KIND_LABEL[props.kind] ?? props.kind
    return (
      <section
        aria-label={`Upload ${kindLabel}`}
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10"
        style={{ boxShadow: "var(--studio-card)" }}
      >
        <div className="min-w-0 flex-1">
          <span className="stamp text-muted-foreground">Add {kindLabel}</span>
          <p className="mt-0.5 text-xs text-foreground">{props.reason}</p>
        </div>
        <AddAssetDialog
          kind={props.kind}
          label={`Upload ${kindLabel.toLowerCase()}`}
          onAdd={(asset) => {
            onAddAsset(asset)
            onSendPrompt(`Added ${KIND_LABEL[asset.kind].toLowerCase()} "${asset.name}" (${asset.id})`)
          }}
        />
      </section>
    )
  },
})

const ToolCompareComp = defineComponent({
  name: "ToolCompare",
  description: CHAT_DESCRIPTIONS.ToolCompare,
  props: ToolCompareProps,
  component: ({ props }) => {
    const { assetsById, onInspectAsset } = useChatRuntime()
    const left = assetsById.get(props.leftId)
    const right = assetsById.get(props.rightId)
    if (!left && !right) return null
    return (
      <section
        aria-label="Comparison"
        className="flex flex-col gap-2.5 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10"
        style={{ boxShadow: "var(--studio-card)" }}
      >
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Before", asset: left },
            { label: "After", asset: right },
          ].map(({ label, asset }) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="stamp text-muted-foreground">
                {label}
                {asset ? ` · ${asset.name}` : ""}
              </span>
              {asset ? (
                <button type="button" onClick={() => onInspectAsset(asset)} className="overflow-hidden rounded-lg bg-paper-white ring-1 ring-border">
                  <img
                    src={asset.src}
                    alt={asset.name}
                    className={cn(
                      "aspect-[3/4] w-full object-cover object-top",
                      asset.kind === "sketch" && "bg-white object-contain",
                    )}
                  />
                </button>
              ) : (
                <div className="grid aspect-[3/4] place-items-center rounded-lg border border-dashed border-ash text-xs text-muted-foreground">
                  Unavailable
                </div>
              )}
            </div>
          ))}
        </div>
        {props.caption && <p className="text-xs text-charcoal">{props.caption}</p>}
      </section>
    )
  },
})

const SuggestionComp = defineComponent({
  name: "Suggestion",
  description: CHAT_DESCRIPTIONS.Suggestion,
  props: SuggestionProps,
  component: () => null,
})

const ActionSuggestionsComp = defineComponent({
  name: "ActionSuggestions",
  description: CHAT_DESCRIPTIONS.ActionSuggestions,
  props: makeActionSuggestionsProps(SuggestionComp.ref),
  component: ({ props }) => {
    const triggerAction = useTriggerAction()
    const isStreaming = useIsStreaming()
    const items = Array.isArray(props.items)
      ? (props.items as ElementNode[])
          .map((n) => n?.props as { label?: string; prompt?: string } | undefined)
          .filter((p): p is { label: string; prompt: string } => typeof p?.label === "string" && typeof p?.prompt === "string")
      : []

    if (items.length === 0) return null
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, idx) => (
          <Button
            key={`${item.label}-${idx}`}
            type="button"
            variant="outline"
            size="sm"
            disabled={isStreaming}
            onClick={() =>
              triggerAction(item.prompt, undefined, {
                type: BuiltinActionType.ContinueConversation,
                params: { prompt: item.prompt },
              })
            }
          >
            {item.label}
          </Button>
        ))}
      </div>
    )
  },
})

const ChatBlockComp = defineComponent({
  name: "ChatBlock",
  description: CHAT_DESCRIPTIONS.ChatBlock,
  props: makeChatBlockProps(
    z.union([
      ToolPlanComp.ref,
      AssetStripComp.ref,
      AssetUploadComp.ref,
      ToolCompareComp.ref,
      ActionSuggestionsComp.ref,
    ]),
  ),
  component: ({ props }) => {
    const renderNode = useRenderNode()
    const children = Array.isArray(props.children) ? props.children : []
    return (
      <div className="flex flex-col gap-3">
        {children.map((child, idx) => (
          <div key={(child as ElementNode)?.statementId ?? idx}>{renderNode(child)}</div>
        ))}
      </div>
    )
  },
})

export const chatLibrary = createLibrary({
  components: [
    ChatBlockComp,
    ToolPlanComp,
    PlanStepComp,
    AssetStripComp,
    AssetUploadComp,
    ToolCompareComp,
    ActionSuggestionsComp,
    SuggestionComp,
  ],
  root: "ChatBlock",
})
