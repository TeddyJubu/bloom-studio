import { useEffect, useId, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, BookmarkPlus, Download, Info, Shirt, Sparkles, X } from "lucide-react"
import { MaskPainter } from "@/components/MaskPainter"
import { GeneratingImage } from "@/components/GeneratingImage"
import { LibrarySheet } from "@/components/LibrarySheet"
import { PinButton } from "@/components/PinButton"
import { RealTimeDesign } from "@/components/RealTimeDesign"
import { inOrder } from "@/components/slots"
import { Button, buttonVariants } from "@/components/ui/button"
import { ChoiceField } from "@/components/ui/choice"
import { Price } from "@/components/ui/count"
import { Input } from "@/components/ui/input"
import { useIsPhone } from "@/components/ui/sheet"
import { Notice, Status } from "@/components/ui/status"
import { usePickPulse } from "@/components/ui/use-pulse"
import { checkRights, firstBlocked } from "@/lib/rights"
import { imageExtension } from "@/lib/download"
import { estimateStepCost } from "@/lib/chat/pricing"
import { firstDisallowed, shownChoices, type Brief, type Outcome, type Picked, type Slot, type Tool } from "@/lib/tools"
import type { Asset, Kind } from "@/lib/types"
import { cn } from "@/lib/utils"

const CAPTION = "stamp text-muted-foreground"
const SAVE_TO: Record<Kind, string> = { dress: "designs", sketch: "sketches", fabric: "fabrics", look: "photos", model: "avatars" }
const CONTAINED: Kind[] = ["sketch", "look"]

/** A result and the images it was made from, which may differ from what is picked now. */
export type Result = Outcome & { from: Asset[] }

interface SlotProps { slot: Slot; asset?: Asset; small: boolean; target: boolean; onTarget?: () => void; onClear: () => void; phone?: boolean }
function SlotCard({ slot, asset, small, target, onTarget, onClear, phone }: SlotProps) {
  const pulse = usePickPulse(asset?.id)
  const check = asset && checkRights(asset)
  const body = (
    <>
      <span className={CAPTION}>{slot.label}{slot.optional && <span> (optional)</span>}</span>
      {asset
        ? <span className="slot-media relative block w-full rounded-xl" data-pulse={pulse}><img src={asset.src} alt="" className={cn("aspect-[3/4] w-full rounded-xl object-cover", asset.kind === "sketch" && "bg-white object-contain")} /></span>
        : <span className="slot-empty grid aspect-[3/4] place-items-center rounded-xl border border-dashed p-2 text-center text-xs text-charcoal">{phone ? "Tap to choose an image" : target || !onTarget ? "Pick an image in the library" : "Choose, then pick an image"}</span>}
      {asset && <span className="truncate text-xs font-medium">{asset.name}</span>}
    </>
  )
  const layout = "flex w-full flex-col gap-1 text-left"
  return (
    <div className={cn("slot-card relative flex flex-col gap-1", small ? "w-24" : "w-28")}>
      {onTarget ? <button type="button" aria-pressed={target} onClick={onTarget} className={cn(layout, "rounded-xl")}>{body}</button> : <div className={layout}>{body}</div>}
      {check && <Status tone={check.tone}>{check.label}</Status>}
      {slot.optional && asset && (
        <span className="slot-clear"><Button variant="outline" size="icon-xs" aria-label={`Clear ${slot.label}`} onClick={onClear}><X /></Button></span>
      )}
    </div>
  )
}

interface Props {
  tool: Tool
  picked: Picked
  target: string | undefined
  onTarget: (key: string) => void
  onClear: (key: string) => void
  brief: Brief
  onNote: (note: string) => void
  onChoice: (id: string, value: string) => void
  onMask: (src: string | null) => void
  result: Result | null
  runError?: string
  running: boolean
  isSaved: (asset: Asset) => boolean
  connected: boolean
  pinned: boolean
  onPin: () => void
  onBack: () => void
  onRun: () => void
  onSave: (asset: Asset) => void
  onUseOnModel?: (asset: Asset) => void
  /** The library, for the phone's slot picker sheet. */
  assets?: readonly Asset[]
  /** Fills a slot from the sheet: the same picks the library makes, checked the same way when the tool runs. */
  onFill?: (key: string, asset: Asset) => void
  onAddAsset?: (asset: Asset) => void
}

/** Why the tool can't run yet. Matches what runTool would say. */
function reasonNotReady(tool: Tool, picked: Picked, brief: Brief, count: number, connected: boolean) {
  const empty = tool.inputs.find((s) => !s.optional && !picked[s.key])
  if (empty) return `Pick an image for ${empty.label.toLowerCase()}.`
  if (tool.paint && (!brief.mask || brief.mask.for !== picked[tool.paint.slot]?.id)) return "Brush over what to remove first."
  if (tool.note?.required && !brief.note) return `Fill in “${tool.note.label}” first.`
  if (count === 0) return "Choose at least one change first."
  if (!connected && !tool.demo) return `Add your fal.ai API key in Settings to use ${tool.name}.`
  return null
}

export function ToolWorkspace(props: Props) {
  const { tool, picked, target, onTarget, onClear, brief, onNote, onChoice, onMask, result, runError, running, isSaved, connected, pinned, onPin, onBack, onRun, onSave, onUseOnModel, assets, onFill, onAddAsset } = props
  const [shown, setShown] = useState(0)
  const phone = useIsPhone()
  // On phones a slot opens the picker sheet; on wide screens it marks which slot the library fills.
  const [sheetSlot, setSheetSlot] = useState<Slot | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sheetOn = phone && !!assets && !!onFill
  const tap = (slot: Slot) => sheetOn
    ? () => { if (tool.inputs.length > 1) onTarget(slot.key); setSheetSlot(slot); setSheetOpen(true) }
    : tool.inputs.length > 1 ? () => onTarget(slot.key) : undefined
  const formId = useId()
  const choices = shownChoices(tool, brief.choice)
  const heading = useRef<HTMLHeadingElement>(null)
  // Opening a card removes it, and the focus with it.
  useEffect(() => { if (document.activeElement === document.body) heading.current?.focus() }, [])
  const hint = useId()
  const realTime = tool.id === "real-time"
  const trimmed = { ...brief, note: brief.note.trim() }
  const count = tool.count?.(trimmed) ?? 1
  const estimate = estimateStepCost(tool, trimmed, connected)
  const costLabel = connected
    ? `Estimated total: ${estimate.label}`
    : tool.demo ? "Free demo" : "Requires fal.ai key"
  const ready = inOrder(tool, picked)
  const rightsHit = firstBlocked(ready)
  const basisHit = !rightsHit ? firstDisallowed(tool, ready) : null
  const blocked = rightsHit
    ? { title: rightsHit.asset.name, reason: rightsHit.check.reason }
    : basisHit
      ? { title: basisHit.asset.name, reason: basisHit.reason }
      : null
  const reason = blocked ? null : reasonNotReady(tool, picked, trimmed, count, connected)
  const set = result?.asset ? [result.asset, ...(result.others ?? [])] : []
  const asset = set[shown] ?? set[0]
  const alert = blocked && (
    <Notice title={blocked.title}>{blocked.reason}</Notice>
  )
  const footerShown = choices.length > 0 || !!alert || !!tool.note
  const many = tool.inputs.length > 2
  const painted = tool.paint ? picked[tool.paint.slot] : undefined
  const paintedCheck = painted && checkRights(painted)
  const extraSlots = tool.paint ? tool.inputs.filter((s) => s.key !== tool.paint!.slot) : []
  const slots = tool.inputs.length > 0 && (
    <div
      className={cn(
        "tool-slots",
        painted
          ? "flex min-w-0 flex-1"
          : cn("shrink-0", many && !realTime ? "grid grid-cols-2 content-start gap-2" : "flex gap-3", !many && !realTime && "flex-col"),
      )}
    >
      {painted && tool.paint ? (
        <div className="flex w-full min-w-0 flex-col gap-2">
          <span className={CAPTION}>{tool.paint.label}</span>
          <MaskPainter key={painted.id} src={painted.src} label={tool.paint.label} onMask={onMask} />
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-xs font-medium">{painted.name}</span>
            {paintedCheck && <Status tone={paintedCheck.tone}>{paintedCheck.label}</Status>}
          </div>
          {extraSlots.length > 0 && (
            <div className="flex flex-wrap gap-3 pt-1">
              {extraSlots.map((slot) => (
                <SlotCard key={slot.key} slot={slot} asset={picked[slot.key]} small={many || realTime} target={slot.key === target}
                  onTarget={sheetOn ? tap(slot) : () => onTarget(slot.key)} onClear={() => onClear(slot.key)} phone={sheetOn} />
              ))}
            </div>
          )}
        </div>
      ) : (
        tool.inputs.map((slot) => (
          <SlotCard key={slot.key} slot={slot} asset={picked[slot.key]} small={many || realTime} target={slot.key === target}
            onTarget={tap(slot)} onClear={() => onClear(slot.key)} phone={sheetOn} />
        ))
      )}
    </div>
  )

  return (
    <div className={cn("tool-page flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto px-1 pt-1 pb-5", !realTime && "max-w-[760px]")}>
      <div className="flex shrink-0 items-center justify-between">
        <Button variant="ghost" size="sm" className="quiet" onClick={onBack}><ArrowLeft /> All tools</Button>
        <PinButton name={tool.name} pinned={pinned} onToggle={onPin} />
      </div>
      <header className="flex shrink-0 items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="text-heading font-w450 outline-none">{tool.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{tool.description}</p>
        </div>
        <span className="shrink-0 rounded-md bg-muted px-2.5 py-1 stamp">{connected ? "via fal.ai" : tool.demo ? "Demo mode" : "Needs a key"}</span>
      </header>

      {realTime ? (
        <>
          {slots}
          {alert}
          {/* A blocked sketch never reaches the canvas, so it can't be sent anywhere. */}
          <RealTimeDesign sketch={ready.find((a) => a.kind === "sketch" && checkRights(a).allowed)} connected={connected} onSave={onSave} />
          <p className="shrink-0 text-xs text-muted-foreground">{costLabel}</p>
        </>
      ) : (
        <>
          <div className="tool-stage flex gap-5">
            {slots}
            {slots && <ArrowRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />}
            <section aria-label="Result" aria-busy={running} data-empty={!asset && !running ? "" : undefined} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              {runError && (
                <Notice title={runError}>{result?.asset ? "Your previous result is still available." : undefined}</Notice>
              )}
              <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
                <div
                  className={cn(
                    "result-frame relative grid aspect-[3/4] w-[min(100cqw,75cqh)] place-items-center overflow-hidden rounded-2xl shadow-(--studio-ring)",
                    asset?.kind === "sketch" ? "bg-white" : "bg-muted",
                    asset && asset.kind !== "sketch" && "see-through",
                  )}
                >
                  {asset
                    ? <img key={asset.id} src={asset.src} alt={asset.name} className={cn("size-full", CONTAINED.includes(asset.kind) ? "object-contain" : "object-cover", asset.kind === "sketch" && "p-6")} />
                    : !running && <p className="max-w-56 px-4 text-center text-sm text-muted-foreground">{result?.message ?? "Your result shows up here."}</p>}
                  <GeneratingImage running={running} id={asset?.id} src={asset?.src} />                  {asset && (
                    <span className="absolute top-3 left-3 photo-tag stamp">
                      AI-generated{result?.demo ? " · demo" : ""}
                    </span>
                  )}
                </div>
              </div>
              {set.length > 1 && (
                <div role="group" aria-label="Images in this set" className="result-strip shrink-0">
                  {set.map((a, i) => (
                    <button key={a.id} type="button" aria-label={`Show ${a.name}, ${i + 1} of ${set.length}`} aria-pressed={a === asset} onClick={() => setShown(i)}>
                      <img src={a.src} alt="" className={a.kind === "sketch" ? "bg-white object-contain" : "object-cover"} />
                    </button>
                  ))}
                </div>
              )}
              {asset && (
                <div className="flex shrink-0 flex-col gap-2">
                  {result?.message && (
                    <p className="flex items-start gap-1.5 text-xs text-foreground">
                      <Info className="mt-px size-3.5 shrink-0" aria-hidden /> {result.message}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {[set.length > 1 && asset.name, result && result.from.length > 0 && `Made from ${result.from.map((a) => a.name).join(" + ")}`, asset.rights.credit && `Credit: ${asset.rights.credit}`].filter(Boolean).join(" · ")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="outline" onClick={() => onSave(asset)} disabled={isSaved(asset)}>
                      <BookmarkPlus /> {isSaved(asset) ? "Saved" : `Save to ${SAVE_TO[asset.kind]}`}
                    </Button>
                    {asset.kind === "dress" && onUseOnModel && <Button onClick={() => onUseOnModel(asset)}><Shirt /> Use on a model</Button>}
                    <a data-slot="button" href={asset.src} download={`${asset.name}.${imageExtension(asset.src)}`} className={cn(buttonVariants({ variant: "outline" }))}>
                      <Download /> Download
                    </a>
                  </div>
                </div>
              )}
              <p role="status" className="sr-only">{running ? "Working on it" : result ? result.message ?? "Your result is ready." : ""}</p>
            </section>
          </div>

          {/* With nothing to show it takes no space, so the run row sits where it did inside the form. */}
          <footer className={cn("flex shrink-0 flex-col gap-3", !footerShown && "hidden")}>
            {choices.map((c) => <ChoiceField key={c.id} choice={c} value={brief.choice[c.id]} onChange={(v) => onChoice(c.id, v)} />)}
            {alert}
            <form id={formId} className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (reason || blocked || running) return; setShown(0); onRun() }}>
              {tool.note && (
                <Input label={`${tool.note.label}${tool.note.required ? "" : " (optional)"}`} value={brief.note} required={tool.note.required} onChange={(e) => onNote(e.currentTarget.value)} placeholder={tool.note.placeholder} />
              )}
            </form>
          </footer>
          {/* Outside the form so phones can keep it in view; form= still submits it. */}
          <div className="tool-actions flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
            <p id={hint} className="min-w-40 flex-1 text-xs text-muted-foreground">
              <Price label={costLabel} />
              {reason && <span className="block text-foreground">{reason}</span>}
            </p>
            <Button type="submit" form={formId} size="lg" className="run-button" aria-describedby={hint} loading={running} disabled={!!reason || !!blocked || running}>
              <Sparkles />
              {tool.runLabel}{count > 1 ? ` · ${count} images` : ""}
            </Button>
          </div>
        </>
      )}
      {sheetOn && (
        <LibrarySheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title={sheetSlot ? `Choose ${sheetSlot.label.toLowerCase()}` : "Choose an image"}
          kinds={sheetSlot?.kinds ?? []}
          assets={assets}
          selectedId={sheetSlot ? picked[sheetSlot.key]?.id : undefined}
          onPick={(asset) => { if (sheetSlot) onFill(sheetSlot.key, asset) }}
          onAdd={(asset) => { onAddAsset?.(asset); if (sheetSlot) onFill(sheetSlot.key, asset) }}
        />
      )}
    </div>
  )
}
