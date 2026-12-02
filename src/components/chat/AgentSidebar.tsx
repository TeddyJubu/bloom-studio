import { ChevronDown } from "lucide-react"
import { useState } from "react"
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
  // Open from the start where the sidebar has room; React sets it once, then the summary toggles it.
  const [open] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(min-width: 1024px)").matches)
  return (
    <details className="agent-library" open={open}>
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg bg-paper-white px-3 py-2 text-sm font-medium text-foreground ring-1 ring-border transition-colors hover:bg-card">
        <span className="flex-1">Agent library</span>
        <span className="agent-count"><Count value={assets.length} /><span className="sr-only"> assets</span></span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </summary>
      <div className="agent-library-content mt-3 flex flex-col gap-4">
        <p className="-mb-1.5 px-1 text-xs text-muted-foreground">Click an asset to add it to your message.</p>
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
                // Photos are named "Zara in Lavender wrap": two to a row, so the names fit on two lines.
                <div className={cn("grid gap-1.5", kind === "look" ? "grid-cols-2" : "grid-cols-3")}>
                  {list.map((asset) => {
                    const check = checkRights(asset)
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => onPickAsset(asset)}
                        title={`Reference ${asset.name} (${check.label}) in chat`}
                        className="relative flex min-w-0 flex-col gap-1 rounded-md px-0.5 py-1 text-left transition-colors hover:bg-muted/70"
                      >
                        <img
                          src={asset.src}
                          alt=""
                          className={cn(
                            "aspect-[3/4] w-full rounded-sm object-cover object-top ring-1 ring-black/8",
                            kind === "sketch" && "bg-white object-contain",
                          )}
                        />
                        <span className="line-clamp-2 w-full text-center text-[12px]/4 text-foreground">{asset.name}</span>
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
