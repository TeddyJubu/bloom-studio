import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { randomOption } from "@/lib/chat/palette"
import {
  needsPick,
  parseStepRef,
  type PlanRunState,
  type PlanValidation,
  type StepDraft,
  type StepStatus,
  type StyleOption,
} from "@/lib/chat/runner"
import type { Asset } from "@/lib/types"
import { cn } from "@/lib/utils"

const HEX_COLOUR_RE = /^#[0-9a-f]{6}$/i

export function safeHexColour(colour: string): string {
  const trimmed = colour.trim()
  return HEX_COLOUR_RE.test(trimmed) ? trimmed : "transparent"
}

function optionAriaLabel(option: StyleOption): string | undefined {
  const labelLower = option.label.toLowerCase()
  const noteLower = option.note.toLowerCase()
  if (labelLower.includes(noteLower)) return undefined
  return `${option.label} — ${option.note}`
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, "0")}`
}

function ElapsedTimer({ startedAt }: { startedAt?: number }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (startedAt === undefined) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [startedAt])

  if (startedAt === undefined) return null
  return (
    <span aria-hidden="true" className="stamp tabular-nums text-muted-foreground">
      {formatElapsed(now - startedAt)}
    </span>
  )
}

function ChainTileBadge({ status, demo, planStopped }: { status: StepStatus; demo: boolean; planStopped: boolean }) {
  if (status === "running") {
    return (
      <span className="tone stamp">
        <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
        Working
      </span>
    )
  }
  if (status === "waiting") {
    return <span className="tone tone-warn stamp">Waiting</span>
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
    return <span className="tone tone-warn stamp">{planStopped ? "Stopped" : "Skipped"}</span>
  }
  return <span className="tone stamp">Next</span>
}

export interface PlanChainProps {
  drafts: readonly StepDraft[]
  validation: PlanValidation
  run?: PlanRunState
  assetsById: ReadonlyMap<string, Asset>
  disabled?: boolean
  stopping?: boolean
  onInspectAsset: (asset: Asset) => void
  onPickOption: (option: StyleOption) => Promise<void>
}

export function PlanChain({
  drafts,
  validation,
  run,
  assetsById,
  disabled = false,
  stopping = false,
  onInspectAsset,
  onPickOption,
}: PlanChainProps) {
  const statusRef = useRef<HTMLParagraphElement>(null)
  const pickingRef = useRef(false)
  const [pickingLabel, setPickingLabel] = useState<string | null>(null)

  const firstTool = validation.steps[0]?.tool
  const firstDraft = drafts[0]
  const firstAssetId =
    firstTool?.inputs.map((slot) => firstDraft?.images[slot.key]).find((val) => val && !parseStepRef(val)) ??
    Object.values(firstDraft?.images ?? {}).find((val) => val && !parseStepRef(val))
  const firstInputAsset = firstAssetId ? assetsById.get(firstAssetId) : undefined
  const firstHasInputs = (firstTool?.inputs.length ?? 0) > 0

  const waitingIndex = run?.status === "waiting" ? run.steps.findIndex((s) => s.status === "waiting") : -1
  const waitingStep = waitingIndex >= 0 ? run?.steps[waitingIndex] : undefined
  const waitingDraft = waitingIndex >= 0 ? drafts[waitingIndex] : undefined
  const waitingOptions = waitingDraft?.options ?? []

  const statusLine = useMemo(() => {
    // Only until the run moves on: the pick's promise lasts for the rest of the plan.
    if (pickingLabel && run?.status === "waiting") {
      return `Picked ${pickingLabel}. Continuing${waitingStep ? ` with ${waitingStep.toolName}` : ""}…`
    }
    if (!run) {
      return drafts.length === 1 ? "1 step." : `${drafts.length} linked steps.`
    }
    if (run.status === "waiting" && waitingStep) {
      return `Waiting for your pick for step ${waitingIndex + 1}: ${waitingStep.toolName}.`
    }
    if (run.status === "running") {
      const runningIdx = run.steps.findIndex((s) => s.status === "running")
      const runningStep = runningIdx >= 0 ? run.steps[runningIdx] : undefined
      if (runningStep) {
        return `Step ${runningIdx + 1} of ${run.steps.length}: ${runningStep.toolName} in progress.`
      }
      return "Plan running."
    }
    if (run.status === "completed") {
      return run.steps.length === 1 ? "Step completed." : `All ${run.steps.length} steps completed.`
    }
    if (run.status === "stopped") {
      return "Plan stopped."
    }
    if (run.status === "interrupted") {
      return "Plan interrupted."
    }
    if (run.status === "failed") {
      const failedIdx = run.steps.findIndex((s) => s.status === "failed")
      return failedIdx >= 0 ? `Step ${failedIdx + 1} failed.` : "Plan failed."
    }
    return drafts.length === 1 ? "1 step." : `${drafts.length} linked steps.`
  }, [drafts.length, pickingLabel, run, waitingIndex, waitingStep])

  const handlePick = async (option: StyleOption) => {
    if (pickingRef.current || disabled || stopping) return
    pickingRef.current = true
    setPickingLabel(option.label)
    statusRef.current?.focus()
    try {
      await onPickOption(option)
    } finally {
      pickingRef.current = false
      setPickingLabel(null)
    }
  }

  const buttonsDisabled = disabled || stopping || pickingLabel !== null

  return (
    <div className="plan-chain flex flex-col gap-2.5">
      <ol className="plan-chain-list" aria-label="Linked steps">
        <li className="plan-chain-item">
          <div className="plan-chain-tile rounded-lg bg-paper-white p-2 ring-1 ring-border">
            <div className="plan-chain-media rounded bg-muted/40">
              {firstInputAsset ? (
                <button
                  type="button"
                  onClick={() => onInspectAsset(firstInputAsset)}
                  aria-label={`Inspect ${firstInputAsset.name}`}
                  className="plan-chain-inspect block size-full overflow-hidden rounded bg-card ring-1 ring-border transition-shadow hover:ring-ash"
                >
                  <img
                    src={firstInputAsset.src}
                    alt={firstInputAsset.name}
                    className={cn(
                      "size-full object-cover object-top",
                      firstInputAsset.kind === "sketch" && "bg-white object-contain p-1",
                    )}
                  />
                </button>
              ) : (
                <div className="grid size-full place-items-center rounded border border-dashed border-ash p-1.5 text-center text-xs text-muted-foreground">
                  {firstHasInputs ? "No input" : "Prompt"}
                </div>
              )}
            </div>
            <div className="plan-chain-meta">
              <span className="stamp text-muted-foreground">Input</span>
              <span className="plan-chain-name text-xs font-medium text-foreground">
                {firstInputAsset ? firstInputAsset.name : firstHasInputs ? "Not picked" : "Start"}
              </span>
            </div>
          </div>
        </li>

        {drafts.map((draft, index) => {
          const vStep = validation.steps[index]
          const runStep = run?.steps[index]
          const status: StepStatus = runStep?.status ?? "pending"
          const toolName = runStep?.toolName ?? vStep?.tool?.name ?? draft.tool
          const producedId = runStep?.assetIds[0]
          const producedAsset = producedId ? assetsById.get(producedId) : undefined
          const tileState = status === "cancelled" ? "stopped" : status === "pending" ? "next" : status
          const planStopped = run?.status === "stopped"

          return (
            <li key={`${draft.stepId || "step"}-${index}`} className="plan-chain-item">
              <span className="plan-chain-connector" aria-hidden="true">
                <ArrowRight className="size-3.5" />
              </span>
              <div
                data-status={tileState}
                className={cn(
                  "plan-chain-tile rounded-lg bg-paper-white p-2 ring-1",
                  status === "waiting" || status === "running" ? "ring-foreground" : "ring-border",
                )}
              >
                <div className="plan-chain-media rounded bg-muted/40">
                  {status === "completed" && producedAsset ? (
                    <button
                      type="button"
                      onClick={() => onInspectAsset(producedAsset)}
                      aria-label={`Inspect ${producedAsset.name}`}
                      className="plan-chain-inspect plan-chain-made block size-full overflow-hidden rounded bg-card ring-1 ring-border transition-shadow hover:ring-ash"
                    >
                      <img
                        src={producedAsset.src}
                        alt={producedAsset.name}
                        className={cn(
                          "size-full object-cover object-top",
                          producedAsset.kind === "sketch" && "bg-white object-contain p-1",
                        )}
                      />
                    </button>
                  ) : status === "running" ? (
                    <div className="plan-chain-making size-full rounded border border-border p-1.5 text-center">
                      <span aria-hidden="true" className="plan-chain-making-label text-xs font-medium text-foreground">Making…</span>
                      <ElapsedTimer startedAt={runStep?.startedAt} />
                    </div>
                  ) : (
                    <div className="grid size-full place-items-center rounded border border-dashed border-ash p-1.5 text-center text-xs text-muted-foreground">
                      {status === "waiting" ? (
                        <span className="text-foreground">Waiting for your pick</span>
                      ) : status === "completed" ? (
                        "Image removed"
                      ) : status === "failed" ? (
                        <span className="text-foreground">Failed</span>
                      ) : status === "interrupted" ? (
                        <span className="text-foreground">Interrupted</span>
                      ) : status === "cancelled" ? (
                        planStopped ? "Stopped" : "Skipped"
                      ) : needsPick(draft) ? (
                        "Pick when reached"
                      ) : (
                        "Next"
                      )}
                    </div>
                  )}
                </div>

                <div className="plan-chain-meta">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="stamp text-muted-foreground">Step {index + 1}</span>
                    <ChainTileBadge status={status} demo={runStep?.demo ?? false} planStopped={planStopped} />
                  </div>
                  <span className="plan-chain-name text-xs font-medium text-foreground">{toolName}</span>
                  {draft.picked && (
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-charcoal">
                      <span
                        className="plan-chain-swatch"
                        style={{ backgroundColor: safeHexColour(draft.picked.colour) }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{draft.picked.label}</span>
                    </span>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      <p
        ref={statusRef}
        tabIndex={-1}
        aria-live="polite"
        aria-atomic="true"
        className="plan-chain-status text-xs text-charcoal"
      >
        {statusLine}
      </p>

      {waitingStep && waitingDraft && (
        <div className="flex flex-col gap-2 rounded-lg bg-paper-white p-3 ring-1 ring-border">
          <span className="stamp text-muted-foreground">
            Pick colour &amp; fabric for {waitingStep.toolName}
          </span>
          {run?.error && (
            <p role="alert" className="notice text-xs">
              {run.error}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {waitingOptions.map((opt, idx) => (
              <button
                key={`${opt.label}-${idx}`}
                type="button"
                disabled={buttonsDisabled}
                aria-label={optionAriaLabel(opt)}
                onClick={() => void handlePick(opt)}
                className="plan-chain-option inline-flex min-h-8 min-w-0 items-center gap-2 rounded-md bg-card px-2.5 py-1.5 text-left text-xs font-medium text-foreground ring-1 ring-border transition-shadow hover:ring-ash disabled:pointer-events-none disabled:opacity-50"
              >
                <span
                  className="plan-chain-swatch"
                  style={{ backgroundColor: safeHexColour(opt.colour) }}
                  aria-hidden="true"
                />
                <span>
                  {opt.label}
                  {optionAriaLabel(opt) && <span className="block font-normal text-muted-foreground">{opt.note}</span>}
                </span>
              </button>
            ))}
            <button
              type="button"
              disabled={buttonsDisabled}
              aria-label="Surprise me — random colour and fabric"
              onClick={() => void handlePick(randomOption())}
              className="plan-chain-option inline-flex min-h-8 items-center gap-1.5 rounded-md bg-card px-2.5 py-1.5 text-left text-xs font-medium text-foreground ring-1 ring-border transition-shadow hover:ring-ash disabled:pointer-events-none disabled:opacity-50"
            >
              <Sparkles className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>Surprise me</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
