import type { KeyboardEvent, MouseEvent } from "react"
import { AssetGrid, SECTIONS } from "@/components/ToolLibrary"
import { Sheet } from "@/components/ui/sheet"
import type { Asset, Kind } from "@/lib/types"

const NOUN: Record<Kind, string> = { dress: "design", sketch: "sketch", fabric: "fabric", look: "photo", model: "avatar" }

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Only these kinds are shown, in the library's order. */
  kinds: readonly Kind[]
  assets: readonly Asset[]
  selectedId?: string
  onPick: (asset: Asset) => void
  /** A new image from "Add image": already in the library's hands, and picked like any other. */
  onAdd: (asset: Asset) => void
}

/** The phone's image picker: the library's grids in a bottom sheet. A tap or Enter picks and closes; arrow keys only move. */
export function LibrarySheet({ open, onOpenChange, title, description, kinds, assets, selectedId, onPick, onAdd }: Props) {
  const shown = SECTIONS.filter((s) => kinds.includes(s.kind))
  const of = (kind: Kind, pexels = false) => assets.filter((a) => a.kind === kind && (a.collection === "pexels") === pexels)
  const choose = (target: EventTarget) => {
    const id = (target as HTMLElement).closest<HTMLElement>('[role="option"]')?.dataset.value
    const asset = id ? assets.find((a) => a.id === id) : undefined
    if (!asset) return
    onPick(asset)
    onOpenChange(false)
  }
  const onClick = (e: MouseEvent) => choose(e.target)
  const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") choose(e.target) }
  const add = (asset: Asset) => {
    onAdd(asset)
    onOpenChange(false)
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="flex flex-col gap-5" onClick={onClick} onKeyDown={onKeyDown}>
        {shown.map((s) => (
          <AssetGrid key={s.kind} {...s} assets={of(s.kind)} selectedId={selectedId} onSelect={() => {}}
            onAdd={add} addLabel={shown.length > 1 ? `Add ${NOUN[s.kind]}` : "Add image"} />
        ))}
        {shown.some((s) => s.kind === "model") && of("model", true).length > 0 && (
          <AssetGrid kind="model" title="Pexels models" assets={of("model", true)} selectedId={selectedId} onSelect={() => {}} />
        )}
      </div>
    </Sheet>
  )
}
