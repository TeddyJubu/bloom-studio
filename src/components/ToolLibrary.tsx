import { useState, type ReactNode } from "react"
import { Camera, ExternalLink, LoaderCircle, Mountain, PenTool, Shirt, Sparkles } from "lucide-react"
import { AddAssetDialog, type AddableKind } from "@/components/AddAssetDialog"
import { Button } from "@/components/ui/button"
import { Listbox, ListboxItem } from "@/components/ui/listbox"
import { TOOLS } from "@/lib/data"
import { checkRights } from "@/lib/rights"
import type { Asset, Kind, Tone, ToolId } from "@/lib/types"
import { cn } from "@/lib/utils"

const ICONS: Record<ToolId, ReactNode> = {
  "try-on": <Shirt />,
  campaign: <Mountain />,
  catalog: <Camera />,
  "dress-to-sketch": <PenTool />,
  "sketch-to-dress": <Sparkles />,
}
const DOT: Record<Tone, string> = { ok: "bg-emerald-500", warn: "bg-amber-500", blocked: "bg-rose-500" }

interface GridProps {
  kind: AddableKind
  title: string
  assets: Asset[]
  selectedId?: string
  onSelect: (id: string) => void
  onAdd?: (asset: Asset) => void
  children?: ReactNode
}

function AssetGrid({ kind, title, assets, selectedId, onSelect, onAdd, children }: GridProps) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold">{title} <span className="font-normal text-muted-foreground">{assets.length}</span></h3>
        {onAdd && <AddAssetDialog kind={kind} onAdd={onAdd} />}
      </div>
      {children}
      {assets.length > 0 && (
        <Listbox aria-label={title} orientation="horizontal" value={selectedId} onValueChange={onSelect} className="grid grid-cols-3 gap-1.5">
          {assets.map((asset) => {
            const check = checkRights(asset)
            return (
              <ListboxItem key={asset.id} value={asset.id} title={`${asset.name} · ${check.label}`} className="relative flex-col gap-1 p-1">
                <img src={asset.src} alt="" className={cn("aspect-[3/4] w-full rounded-md object-cover", kind === "sketch" && "bg-white object-contain")} />
                <span className="w-full truncate text-center text-[11px]">{asset.name}</span>
                <span className={cn("absolute top-2 right-2 size-2 rounded-full ring-2 ring-card", DOT[check.tone])} aria-hidden />
              </ListboxItem>
            )
          })}
        </Listbox>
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
        <div className="flex flex-col gap-2 rounded-lg border border-dashed p-2.5 text-[11px] text-muted-foreground">
          <p>Eight full-body stock models, free under the Pexels License. They are reference only: the licence doesn't include the person's consent for try-on.</p>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            {loading && <LoaderCircle className="animate-spin" />} Load Pexels models
          </Button>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
        </div>
      )}
      {selected?.rights.sourceUrl && (
        <a href={selected.rights.sourceUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-1 text-[11px] text-muted-foreground hover:text-foreground">
          {selected.rights.credit} <ExternalLink className="size-3" aria-hidden />
        </a>
      )}
    </AssetGrid>
  )
}

interface Props {
  tool: ToolId
  onToolChange: (tool: ToolId) => void
  assets: Asset[]
  selection: Partial<Record<Kind, string>>
  onSelect: (kind: AddableKind, id: string) => void
  onAdd: (asset: Asset) => void
  onLoadPexels: () => Promise<void>
}

export function ToolLibrary({ tool, onToolChange, assets, selection, onSelect, onAdd, onLoadPexels }: Props) {
  const of = (kind: Kind) => assets.filter((a) => a.kind === kind)
  const models = of("model")
  const pick = (kind: AddableKind) => (id: string) => onSelect(kind, id)
  return (
    <div className="flex flex-col gap-5">
      <Listbox aria-label="Tools" value={tool} onValueChange={(v) => onToolChange(v as ToolId)}>
        {TOOLS.map((t) => (
          <ListboxItem key={t.id} value={t.id}>
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted [&_svg]:size-4">{ICONS[t.id]}</span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs font-medium">{t.name}</span>
              <span className="truncate text-[11px] text-muted-foreground">{t.description}</span>
            </span>
          </ListboxItem>
        ))}
      </Listbox>
      <AssetGrid kind="dress" title="Designs" assets={of("dress")} selectedId={selection.dress} onSelect={pick("dress")} onAdd={onAdd} />
      <AssetGrid kind="model" title="Avatars" assets={models.filter((a) => a.collection !== "pexels")} selectedId={selection.model} onSelect={pick("model")} onAdd={onAdd} />
      <PexelsSection assets={models.filter((a) => a.collection === "pexels")} selectedId={selection.model} onSelect={pick("model")} onLoad={onLoadPexels} />
      <AssetGrid kind="sketch" title="Sketches" assets={of("sketch")} selectedId={selection.sketch} onSelect={pick("sketch")} onAdd={onAdd} />
    </div>
  )
}
