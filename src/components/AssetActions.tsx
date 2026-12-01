import { useRef, useState } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { LIBRARY } from "@/lib/data"
import type { Asset } from "@/lib/types"
import { cn } from "@/lib/utils"

export const canEditAssetRights = (asset: Asset) =>
  !LIBRARY.some((item) => item.id === asset.id) &&
  asset.collection !== "pexels" &&
  !asset.aiGenerated &&
  asset.rights.basis !== "generated"

export const canRemoveAsset = (asset: Asset) =>
  !LIBRARY.some((item) => item.id === asset.id) && asset.collection !== "pexels"

interface Props {
  asset: Asset
  disabled?: boolean
  onEdit: (asset: Asset) => void
  onRemove: (asset: Asset) => Promise<void>
}

export function AssetActions({ asset, disabled = false, onEdit, onRemove }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const removingRef = useRef(false)

  if (!canEditAssetRights(asset) && !canRemoveAsset(asset)) return null

  const remove = async () => {
    if (removingRef.current || disabled) return
    removingRef.current = true
    setRemoving(true)
    setError(null)
    try {
      await onRemove(asset)
      setConfirming(false)
    } catch {
      setError("Couldn't remove this image from local storage. Try again.")
    } finally {
      removingRef.current = false
      setRemoving(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {canEditAssetRights(asset) && (
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onEdit(asset)}>
          Edit rights
        </Button>
      )}
      {canRemoveAsset(asset) && (
        <Dialog open={confirming} onOpenChange={(open) => { if (!removingRef.current) setConfirming(open) }}>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => { setError(null); setConfirming(true) }}
          >
            Remove image
          </Button>
          <DialogContent>
            <DialogTitle>Remove this image?</DialogTitle>
            <DialogDescription>
              This removes “{asset.name}” from this browser’s library and local Agent assets. Other images and generated results stay in History.
            </DialogDescription>
            {error && <p role="alert" className="mt-3 notice text-xs">{error}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <DialogClose
                autoFocus
                className={cn(buttonVariants({ variant: "ghost" }))}
                disabled={removing}
              >
                Cancel
              </DialogClose>
              <Button type="button" variant="destructive" disabled={removing} onClick={() => void remove()}>
                {removing ? "Removing…" : "Remove image"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
