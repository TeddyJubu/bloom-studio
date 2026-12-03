import { useState, type ReactNode } from "react"
import { ExternalLink, LayoutGrid } from "lucide-react"
import { AddAssetDialog } from "@/components/AddAssetDialog"
import { AssetActions } from "@/components/AssetActions"
import { ToolIcon } from "@/components/ToolIcon"
import { Button } from "@/components/ui/button"
import { Count } from "@/components/ui/count"
import { Notice } from "@/components/ui/status"
import { Listbox, ListboxItem } from "@/components/ui/listbox"
import { checkRights } from "@/lib/rights"
import type { Tool } from "@/lib/tools"
import type { Asset, Kind, Tone } from "@/lib/types"
import { cn } from "@/lib/utils"

const DOT: Record<Tone, string> = { ok: "dot-ok", warn: "dot-warn", blocked: "dot-blocked" }
const ALL = "all-tools"

interface GridProps {
  kind: Kind
  title: string
  assets: Asset[]
  selectedId?: string
  onSelect: (id: string) => void
  onAdd?: (asset: Asset) => void
  /** Shows the add button as a labelled button rather than a bare plus. */
  addLabel?: string
  managedAssetId?: string
  actionsDisabled?: boolean
  onEditRights?: (asset: Asset) => void
  onRemoveAsset?: (asset: Asset) => Promise<void>
  children?: ReactNode
}

/** One kind's images as a picker; the phone sheet (LibrarySheet) shows the same grid. */
export function AssetGrid({
  kind, title, assets, selectedId, onSelect, onAdd, addLabel, managedAssetId, actionsDisabled, onEditRights, onRemoveAsset, children,
}: GridProps) {
  const managed = assets.find((asset) => asset.id === managedAssetId)
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="stamp">{title} <span className="text-muted-foreground"><Count value={assets.length} /></span></h2>
        {onAdd && <AddAssetDialog kind={kind} label={addLabel} onAdd={onAdd} />}
      </div>
      {children}
      {assets.length > 0 && (
        <Listbox aria-label={title} orientation="horizontal" value={selectedId} onValueChange={onSelect} className="grid grid-cols-3 gap-1.5">
          {assets.map((asset) => {
            const check = checkRights(asset)
            return (
              <ListboxItem key={asset.id} value={asset.id} title={`${asset.name} · ${check.label}`} className="relative flex-col gap-1 p-1">
                <span className="asset-thumb relative block w-full rounded-md">
                  <img src={asset.src} alt="" className={cn("aspect-[3/4] w-full rounded-md object-cover", kind === "sketch" && "bg-white object-contain")} />
                </span>
                <span className="w-full truncate text-center text-[12px]/4">{asset.name}</span>
                <span className={cn("absolute top-2 right-2 size-2 rounded-full", DOT[check.tone])} aria-hidden />
              </ListboxItem>
            )
          })}
        </Listbox>
      )}
      {managed && onEditRights && onRemoveAsset && (
        <AssetActions asset={managed} disabled={actionsDisabled} onEdit={onEditRights} onRemove={onRemoveAsset} />
      )}
    </section>
  )
}

function PexelsSection({ assets, selectedId, onSelect, onLoad }: Pick<GridProps, "assets" | "selectedId" | "onSelect"> & { onLoad: () => Promise<void> }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selected = assets.find((a) => a.id === selectedId)
  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      await onLoad()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <AssetGrid kind="model" title="Pexels models" assets={assets} selectedId={selectedId} onSelect={onSelect}>
      {assets.length === 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-[var(--pal-line-secondary)] bg-[var(--studio-fill)] p-2.5 text-xs text-charcoal">
          <p>Eight full-body stock models, free under the Pexels License. They are reference only: the licence doesn't include the person's consent for try-on.</p>
          <Button variant="outline" size="sm" onClick={load} loading={loading} disabled={loading}>
            Load Pexels models
          </Button>
          {error && <Notice title={error} />}
        </div>
      )}
      {selected?.rights.sourceUrl && (
        <a href={selected.rights.sourceUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-1 text-xs text-muted-foreground hover:text-foreground">
          {selected.rights.credit} <ExternalLink className="size-3" aria-hidden />
        </a>
      )}
    </AssetGrid>
  )
}

export const SECTIONS: { kind: Kind; title: string }[] = [
  { kind: "dress", title: "Designs" },
  { kind: "sketch", title: "Sketches" },
  { kind: "fabric", title: "Fabrics & prints" },
  { kind: "look", title: "Photos" },
  { kind: "model", title: "Avatars" },
]

interface Props {
  /** The open tool. Without one the gallery is showing. */
  tool?: Tool
  /** Pinned tools, then the open one. */
  shortcuts: Tool[]
  onOpen: (id: string | null) => void
  assets: Asset[]
  selectedId: (kind: Kind) => string | undefined
  onSelect: (kind: Kind, id: string) => void
  onAdd: (asset: Asset) => void
  onLoadPexels: () => Promise<void>
  manageSelectedId: (kind: Kind) => string | undefined
  actionsDisabled: boolean
  onEditRights: (asset: Asset) => void
  onRemoveAsset: (asset: Asset) => Promise<void>
}

export function ToolLibrary({
  tool, shortcuts, onOpen, assets, selectedId, onSelect, onAdd, onLoadPexels,
  manageSelectedId, actionsDisabled, onEditRights, onRemoveAsset,
}: Props) {
  const shown = SECTIONS.filter((s) => !tool || tool.inputs.some((i) => i.kinds.includes(s.kind)))
  const of = (kind: Kind, pexels = false) => assets.filter((a) => a.kind === kind && (a.collection === "pexels") === pexels)
  const pick = (kind: Kind) => (id: string) => onSelect(kind, id)
  return (
    <div className="flex flex-col gap-5">
      <Listbox aria-label="Tools" className="tool-nav" value={tool?.id ?? ALL} onValueChange={(v) => onOpen(v === ALL ? null : v)}>
        <ListboxItem value={ALL}>
          <span className="tool-nav-badge grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4"><LayoutGrid aria-hidden /></span>
          <span className="text-xs font-medium">All tools</span>
        </ListboxItem>
        {shortcuts.map((t) => (
          <ListboxItem key={t.id} value={t.id}>
            <span className="tool-nav-badge grid size-8 shrink-0 place-items-center rounded-full [&_svg]:size-4"><ToolIcon id={t.id} /></span>
            <span className="truncate text-xs font-medium">{t.name}</span>
          </ListboxItem>
        ))}
      </Listbox>
      {shown.map((s) => (
        <AssetGrid
          key={s.kind}
          {...s}
          assets={of(s.kind)}
          selectedId={selectedId(s.kind)}
          onSelect={pick(s.kind)}
          onAdd={onAdd}
          managedAssetId={manageSelectedId(s.kind)}
          actionsDisabled={actionsDisabled}
          onEditRights={onEditRights}
          onRemoveAsset={onRemoveAsset}
        />
      ))}
      {shown.some((s) => s.kind === "model") && <PexelsSection assets={of("model", true)} selectedId={selectedId("model")} onSelect={pick("model")} onLoad={onLoadPexels} />}
    </div>
  )
}
