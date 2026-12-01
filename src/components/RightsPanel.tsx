import type { ReactNode } from "react"
import { ExternalLink, ShieldCheck } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { checkRights } from "@/lib/rights"
import type { Asset, Basis, Kind } from "@/lib/types"
import { cn } from "@/lib/utils"

const KIND: Record<Kind, string> = { dress: "Design", model: "Avatar", sketch: "Sketch", look: "Photo or look", fabric: "Fabric or print" }
const SOURCE: Record<Basis, string> = {
  own: "Owned by you",
  licensed: "Licensed",
  "public-domain": "Public domain / CC0",
  web: "Found online",
  generated: "Made in this studio",
}
function hostname(url: string) {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  if (!value) return null
  return (
    <div className="flex justify-between gap-3 text-xs">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right">{value}</dd>
    </div>
  )
}

function AssetRights({ asset }: { asset: Asset }) {
  const check = checkRights(asset)
  const { rights } = asset
  return (
    <section className="flex flex-col gap-2.5 border-b p-4 last:border-b-0">
      <div className="flex items-center gap-2.5">
        <img src={asset.src} alt="" className={cn("size-10 rounded-md object-cover", asset.kind === "sketch" && "bg-white object-contain")} />
        <div className="min-w-0">
          <h3 className="truncate text-xs font-semibold">{asset.name}</h3>
          <p className="text-[11px] text-muted-foreground">{KIND[asset.kind]}</p>
        </div>
        <span className={cn("ml-auto shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium", TONE[check.tone])}>{check.label}</span>
      </div>
      <dl className="flex flex-col gap-1.5">
        <Row label="Source" value={SOURCE[rights.basis]} />
        <Row label="Licence" value={rights.license} />
        <Row label="Credit" value={rights.credit} />
        <Row
          label="URL"
          value={rights.sourceUrl && (
            <a href={rights.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
              {hostname(rights.sourceUrl)} <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        />
        <Row label="AI-generated" value={asset.aiGenerated ? "Yes" : "No"} />
        <Row label="Person consent" value={(asset.kind === "model" || asset.kind === "look") && rights.basis !== "generated" ? (rights.personConsent ? "Given" : "Missing") : undefined} />
        {asset.note && <Row label="Note" value={asset.note} />}
      </dl>
    </section>
  )
}

/** Status pill colors, shared with the tool inputs. */
export const TONE = { ok: "bg-emerald-50 text-emerald-800", warn: "bg-amber-50 text-amber-900", blocked: "bg-rose-50 text-rose-800" }

export function RightsPanel({ assets }: { assets: Asset[] }) {
  return (
    <Card className="gap-0 py-0">
      <div className="px-4 py-3.5">
        <h2 className="text-sm font-semibold">Rights & credits</h2>
        <p className="text-xs text-muted-foreground">For the images in this tool</p>
      </div>
      <Separator />
      <div className="flex-1 overflow-y-auto">
        {assets.length
          ? assets.map((a) => <AssetRights key={a.id} asset={a} />)
          : <p className="p-4 text-xs text-muted-foreground">Pick images in the library to see their source and licence.</p>}
      </div>
      <Separator />
      <div className="flex flex-col gap-2 p-4 text-xs text-muted-foreground">
        <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
          <ShieldCheck className="size-3.5" aria-hidden /> How the studio respects copyright
        </h3>
        <ul className="flex list-disc flex-col gap-1 pl-4">
          <li>Images found online stay reference-only until you note the owner's permission.</li>
          <li>Photos of real people need their consent. Default models are AI-generated.</li>
          <li>Every result is labelled AI-generated and keeps its source's credit.</li>
          <li>Leave brand names and logos out of prompts.</li>
        </ul>
      </div>
    </Card>
  )
}
