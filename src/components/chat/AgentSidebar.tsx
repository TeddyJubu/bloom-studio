import { ChevronDown } from "lucide-react"
import { AddAssetDialog } from "@/components/AddAssetDialog"
import { Count } from "@/components/ui/count"
import { checkRights } from "@/lib/rights"
import type { Asset, Kind, Tone } from "@/lib/types"
import { cn } from "@/lib/utils"

const DOT: Record<Tone, string> = { ok: "dot-ok", warn: "dot-warn", blocked: "dot-blocked" }

const SECTIONS: { kind: Kind; title: string }[] = [
  { kind: "dress", title: "Designs" },
  { kind: "sketch", title: "Sketches" },
  { kind: "fabric", title: "Fabrics & prints" },
  { kind: "look", title: "Photos" },
  { kind: "model", title: "Avatars" },
]

interface Props {
  assets: readonly Asset[]
  onPickAsset: (asset: Asset) => void
  onAddAsset: (asset: Asset) => void
}

export function AgentSidebar({ assets, onPickAsset, onAddAsset }: Props) {
  return (
    <details className="agent-library">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg bg-paper-white px-3 py-2 text-sm font-medium text-foreground ring-1 ring-border transition-colors hover:bg-card">
        <span className="flex-1">Agent library</span>
        <span className="agent-count"><Count value={assets.length} /><span className="sr-only"> assets</span></span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </summary>
      <div className="agent-library-content mt-3 flex flex-col gap-4">
        {SECTIONS.map(({ kind, title }) => {
          const list = assets.filter((a) => a.kind === kind)
          return (
            <section key={kind} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="stamp">
                  {title} <span className="text-muted-foreground"><Count value={list.length} /></span>
                </h2>
                <AddAssetDialog kind={kind} onAdd={onAddAsset} />
              </div>
              {list.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5">
                  {list.map((asset) => {
                    const check = checkRights(asset)
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => onPickAsset(asset)}
                        title={`Reference ${asset.name} (${check.label}) in chat`}
                        className="relative flex min-w-0 flex-col gap-1 rounded-md p-1 text-left transition-colors hover:bg-muted/70"
                      >
                        <img
                          src={asset.src}
                          alt=""
                          className={cn(
                            "aspect-[3/4] w-full rounded-sm object-cover object-top ring-1 ring-black/8",
                            kind === "sketch" && "bg-white object-contain",
                          )}
                        />
                        <span className="w-full truncate text-center text-[11px]/4 text-foreground">{asset.name}</span>
                        <span className={cn("absolute top-2 right-2 size-2 rounded-full", DOT[check.tone])} aria-hidden />
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </details>
  )
}
