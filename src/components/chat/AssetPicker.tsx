import { useState } from "react"
import { LoaderCircle, Sparkles } from "lucide-react"
import { AddAssetDialog } from "@/components/AddAssetDialog"
import { TONE } from "@/components/RightsPanel"
import { Button } from "@/components/ui/button"
import { stepRefFor } from "@/lib/chat/runner"
import { checkRights } from "@/lib/rights"
import type { Slot } from "@/lib/tools"
import type { Asset, Kind } from "@/lib/types"
import { cn } from "@/lib/utils"

export interface UpstreamStepOption {
  stepId: string
  index: number
  toolName: string
  kind: Kind
}

interface Props {
  slot: Slot
  selectedValue: string | undefined
  assets: readonly Asset[]
  upstreamSteps: readonly UpstreamStepOption[]
  onPick: (value: string | undefined) => void
  onAddAsset: (asset: Asset) => void
  onLoadPexels?: () => Promise<void>
  onClose: () => void
}

const KIND_NAME: Record<Kind, string> = {
  dress: "design",
  model: "avatar",
  sketch: "sketch",
  look: "photo",
  fabric: "fabric",
}

export function AssetPicker({
  slot,
  selectedValue,
  assets,
  upstreamSteps,
  onPick,
  onAddAsset,
  onLoadPexels,
  onClose,
}: Props) {
  const [loadingPexels, setLoadingPexels] = useState(false)
  const [pexelsError, setPexelsError] = useState<string | null>(null)

  const matchingAssets = assets.filter((a) => slot.kinds.includes(a.kind))
  const matchingSteps = upstreamSteps.filter((u) => slot.kinds.includes(u.kind))
  const hasPexels = assets.some((a) => a.collection === "pexels")
  const uploadKind = slot.kinds[0] ?? "dress"

  const loadPexels = async () => {
    if (!onLoadPexels || loadingPexels) return
    setLoadingPexels(true)
    setPexelsError(null)
    try {
      await onLoadPexels()
    } catch (e) {
      setPexelsError((e as Error).message)
    } finally {
      setLoadingPexels(false)
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-2.5 rounded-lg bg-muted/50 p-2.5 ring-1 ring-border">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="stamp text-muted-foreground">Choose {slot.label}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <AddAssetDialog
            kind={uploadKind}
            label={`Add ${KIND_NAME[uploadKind]}`}
            onAdd={(asset) => {
              onAddAsset(asset)
              onPick(asset.id)
              onClose()
            }}
          />
          {slot.kinds.includes("model") && !hasPexels && onLoadPexels && (
            <Button type="button" variant="outline" size="sm" onClick={loadPexels} disabled={loadingPexels}>
              {loadingPexels && <LoaderCircle className="animate-spin" />}
              Load Pexels
            </Button>
          )}
          {slot.optional && selectedValue && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onPick(undefined)
                onClose()
              }}
            >
              Clear
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>

      {pexelsError && <p role="alert" className="notice text-xs">{pexelsError}</p>}

      {matchingSteps.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {matchingSteps.map((u) => {
            const refVal = stepRefFor(u.stepId)
            const active = selectedValue === refVal
            return (
              <button
                key={u.stepId}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onPick(refVal)
                  onClose()
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md bg-card px-2.5 py-1.5 text-xs ring-1 transition-shadow",
                  active ? "ring-foreground font-medium" : "ring-border hover:ring-ash",
                )}
              >
                <Sparkles className="size-3.5 text-muted-foreground" aria-hidden />
                <span>Output of step {u.index + 1} ({u.toolName})</span>
              </button>
            )
          })}
        </div>
      )}

      {matchingAssets.length > 0 ? (
        <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2 overflow-y-auto p-0.5">
          {matchingAssets.map((asset) => {
            const check = checkRights(asset)
            const active = selectedValue === asset.id
            return (
              <button
                key={asset.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onPick(asset.id)
                  onClose()
                }}
                className={cn(
                  "flex flex-col gap-1 rounded-md bg-card p-1 text-left transition-shadow",
                  active ? "ring-1 ring-foreground" : "ring-1 ring-border hover:ring-ash",
                )}
              >
                <img
                  src={asset.src}
                  alt={asset.name}
                  className={cn(
                    "aspect-[3/4] w-full rounded object-cover object-top",
                    asset.kind === "sketch" && "bg-white object-contain",
                  )}
                />
                <span className="truncate text-[12px] font-medium text-foreground">{asset.name}</span>
                <span className={cn("w-fit tone stamp", TONE[check.tone])}>{check.label}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No compatible {slot.label.toLowerCase()} images yet. Add one above.</p>
      )}
    </div>
  )
}
