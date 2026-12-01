import { useState } from "react"
import { ArrowRight, BookmarkPlus, Download, Info, LoaderCircle, ShieldAlert, Shirt, Sparkles } from "lucide-react"
import { TONE } from "@/components/RightsPanel"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Segmented, SegmentedItem } from "@/components/ui/segmented"
import { FRAMINGS, NOTE_PLACEHOLDER, POSES, RUN_LABEL, SCENES, TOOL_INPUTS, TOOLS } from "@/lib/data"
import { checkRights, firstBlocked } from "@/lib/rights"
import type { Asset, Shot, ToolId, ToolResult } from "@/lib/types"
import { cn } from "@/lib/utils"

const CAPTION = "text-[11px] font-medium text-muted-foreground uppercase"

interface OptionGroupProps {
  label: string
  value: string
  options: { id: string; name: string }[]
  onChange: (id: string) => void
}
function OptionGroup({ label, value, options, onChange }: OptionGroupProps) {
  return (
    <div className="flex flex-col gap-1">
      <span className={CAPTION}>{label}</span>
      <Segmented aria-label={label} value={value} onValueChange={onChange}>
        {options.map((o) => <SegmentedItem key={o.id} value={o.id} className="px-2.5">{o.name}</SegmentedItem>)}
      </Segmented>
    </div>
  )
}

function ScenePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-1" role="radiogroup" aria-label="Scene">
      <span className={CAPTION}>Scene</span>
      <div className="flex gap-1.5">
        {SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={value === s.id}
            onClick={() => onChange(s.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg p-1 pr-2.5 text-xs ring-1 ring-foreground/10 transition-shadow outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              value === s.id ? "bg-background font-medium ring-2 ring-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span
              aria-hidden
              className="h-6 w-5 rounded"
              style={{ background: `linear-gradient(${s.sky[0]}, ${s.sky[1]} ${s.horizon * 100}%, ${s.ground[0]} ${s.horizon * 100}%, ${s.ground[1]})` }}
            />
            {s.name}
          </button>
        ))}
      </div>
    </div>
  )
}

function InputCard({ label, asset }: { label: string; asset?: Asset }) {
  if (!asset)
    return (
      <div className="flex w-28 flex-col gap-1">
        <span className={CAPTION}>{label}</span>
        <div className="grid aspect-[3/4] place-items-center rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">
          Pick a {label.toLowerCase()} in the library
        </div>
      </div>
    )
  const check = checkRights(asset)
  return (
    <div className="flex w-28 flex-col gap-1">
      <span className={CAPTION}>{label}</span>
      <img src={asset.src} alt={asset.name} className={cn("aspect-[3/4] w-full rounded-xl object-cover ring-1 ring-foreground/10", asset.kind === "sketch" && "bg-white object-contain")} />
      <span className="truncate text-xs font-medium">{asset.name}</span>
      <span className={cn("w-fit rounded px-1.5 py-0.5 text-[11px] font-medium", TONE[check.tone])}>{check.label}</span>
    </div>
  )
}

interface Props {
  tool: ToolId
  inputs: (Asset | undefined)[]
  shot: Shot
  onShotChange: (change: Partial<Shot>) => void
  result: ToolResult | null
  running: boolean
  saved: boolean
  connected: boolean
  onRun: (note: string) => void
  onSave: () => void
  onUseOnModel: () => void
}

export function ToolWorkspace({ tool, inputs, shot, onShotChange, result, running, saved, connected, onRun, onSave, onUseOnModel }: Props) {
  const [note, setNote] = useState("")
  const info = TOOLS.find((t) => t.id === tool)!
  const slots = TOOL_INPUTS[tool]
  const ready = inputs.filter((a): a is Asset => !!a)
  const missing = ready.length < slots.length
  const blocked = firstBlocked(ready)
  const placeholder = NOTE_PLACEHOLDER[tool]
  const asset = result?.asset

  return (
    <div className="flex min-h-0 w-full max-w-[760px] flex-1 flex-col gap-4 py-5">
      <header className="flex shrink-0 items-baseline justify-between">
        <div>
          <h2 className="text-lg font-semibold">{info.name}</h2>
          <p className="text-sm text-muted-foreground">{info.description}</p>
        </div>
        <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium">{connected ? "via fal.ai" : "Demo mode"}</span>
      </header>

      <div className="flex min-h-0 flex-1 gap-5">
        <div className="flex min-h-0 shrink-0 flex-col gap-3 overflow-y-auto">
          {slots.map((slot, i) => <InputCard key={slot.label} label={slot.label} asset={inputs[i]} />)}
        </div>
        <ArrowRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />
        <section aria-label="Result" aria-busy={running} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
            <div
              className={cn(
                "relative grid aspect-[3/4] w-[min(100cqw,75cqh)] place-items-center overflow-hidden rounded-2xl ring-1 ring-foreground/10",
                asset?.kind === "sketch" ? "bg-white" : "bg-muted",
              )}
            >
              {asset
                ? <img src={asset.src} alt={asset.name} className={cn("size-full", asset.kind === "sketch" ? "object-contain p-6" : asset.kind === "look" ? "object-contain" : "object-cover")} />
                : <p className="max-w-56 px-4 text-center text-sm text-muted-foreground">{running ? "Working on it…" : result?.message ?? "Your result shows up here."}</p>}
              {asset && (
                <span className="absolute top-3 left-3 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  AI-generated{result?.demo ? " · demo" : ""}
                </span>
              )}
            </div>
          </div>
          {asset && (
            <div className="flex shrink-0 flex-col gap-2">
              {result?.message && (
                <p className="flex items-start gap-1.5 text-xs text-amber-900">
                  <Info className="mt-px size-3.5 shrink-0" aria-hidden /> {result.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Made from {ready.map((a) => a.name).join(" + ")}{asset.rights.credit ? ` · Credit: ${asset.rights.credit}` : ""}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {asset.kind !== "look" && (
                  <Button variant="outline" onClick={onSave} disabled={saved}>
                    <BookmarkPlus /> {saved ? "Saved" : `Save to ${asset.kind === "sketch" ? "sketches" : "dresses"}`}
                  </Button>
                )}
                {tool === "sketch-to-dress" && <Button onClick={onUseOnModel}><Shirt /> Use on a model</Button>}
                <a data-slot="button" href={asset.src} download={`${asset.name}.${asset.kind === "sketch" ? "svg" : "png"}`} className={cn(buttonVariants({ variant: "outline" }))}>
                  <Download /> Download
                </a>
              </div>
            </div>
          )}
        </section>
      </div>

      <footer className="flex shrink-0 flex-col gap-2">
        {tool === "campaign" && <ScenePicker value={shot.scene} onChange={(scene) => onShotChange({ scene })} />}
        {tool === "catalog" && (
          <div className="flex flex-wrap gap-3">
            <OptionGroup label="Pose" value={shot.pose} options={POSES} onChange={(pose) => onShotChange({ pose })} />
            <OptionGroup label="Framing" value={shot.framing} options={FRAMINGS} onChange={(framing) => onShotChange({ framing })} />
          </div>
        )}
        {blocked && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-900">
            <ShieldAlert className="mt-px size-4 shrink-0" aria-hidden />
            <span><strong>{blocked.asset.name}:</strong> {blocked.check.reason}</span>
          </p>
        )}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onRun(note) }}>
          {placeholder && (
            <Input aria-label={tool === "campaign" ? "Art direction" : "Fabric and colour"} value={note} onChange={(e) => setNote(e.currentTarget.value)} placeholder={placeholder} className="h-9 flex-1" />
          )}
          <Button type="submit" size="lg" className={cn(!placeholder && "ml-auto")} disabled={missing || !!blocked || running}>
            {running ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
            {RUN_LABEL[tool]}
          </Button>
        </form>
      </footer>
    </div>
  )
}
