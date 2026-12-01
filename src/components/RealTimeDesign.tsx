import { useEffect, useRef, useState, type PointerEvent } from "react"
import { BookmarkPlus, LoaderCircle, PencilLine, Sparkles, Trash2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { RadioCard, RadioGroup } from "@/components/ui/radio"
import { Segmented, SegmentedItem } from "@/components/ui/segmented"
import { loadImage, makeCanvas, toPng } from "@/lib/compose"
import { CANVAS, draft, DRAFT_PRICE, drawing, LIVE_LIMIT, whenQuiet, type Stroke } from "@/lib/realtime"
import { runTool } from "@/lib/tools/contract"
import { realtime } from "@/lib/tools/realtime"
import type { Asset } from "@/lib/types"
import "@/styles/realtime.css"

const COLORS: [string, string][] = [["Black", "#1c1c22"], ["Red", "#c8372d"], ["Blue", "#2f5fb3"], ["Green", "#23795a"], ["Yellow", "#e2b33c"], ["Lilac", "#b59ad0"]]
const SIZES: Record<string, number> = { Fine: 4, Medium: 10, Bold: 28 }

export interface RealTimeDesignProps {
  /** Sketch picked in the library, to draw over. */
  sketch?: Asset
  connected: boolean
  onSave: (asset: Asset) => void
}

function paint(el: HTMLCanvasElement, base: HTMLImageElement | undefined, strokes: Stroke[]) {
  const ctx = el.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, el.width, el.height)
  if (base) {
    const iw = base.naturalWidth || 768, ih = base.naturalHeight || 1024
    const s = Math.min(el.width / iw, el.height / ih)
    ctx.drawImage(base, (el.width - iw * s) / 2, (el.height - ih * s) / 2, iw * s, ih * s)
  }
  // Strokes get their own layer, so the eraser leaves the sketch underneath alone.
  // ponytail: repaints every stroke on each move; cache finished strokes if long drawings lag.
  const layer = makeCanvas(el.width, el.height)
  layer.ctx.lineCap = layer.ctx.lineJoin = "round"
  for (const s of strokes) {
    layer.ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over"
    layer.ctx.strokeStyle = s.color
    layer.ctx.lineWidth = s.size
    layer.ctx.beginPath()
    s.points.forEach(([x, y], i) => (i ? layer.ctx.lineTo(x, y) : layer.ctx.moveTo(x, y)))
    if (s.points.length === 1) layer.ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1])
    layer.ctx.stroke()
  }
  ctx.drawImage(layer.el, 0, 0)
}

export function RealTimeDesign({ sketch, connected, onSave }: RealTimeDesignProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const current = useRef<Stroke | null>(null)
  const [strokes, setStrokes] = useState<Stroke[]>([])
  // The picture and its asset stay together, so the rights always match what is on the canvas.
  const [under, setUnder] = useState<{ img: HTMLImageElement; asset: Asset }>()
  const [color, setColor] = useState(COLORS[0][1])
  const [size, setSize] = useState("Fine")
  const [tool, setTool] = useState("Pen")
  const [note, setNote] = useState("")
  const [live, setLive] = useState(false)
  const [spent, setSpent] = useState(0)
  const [liveRuns, setLiveRuns] = useState(0)
  const [busy, setBusy] = useState<"" | "Draft" | "Final">("")
  const [result, setResult] = useState<{ asset: Asset; stage: "Draft" | "Final" }>()
  const [saved, setSaved] = useState<string[]>([])
  const [message, setMessage] = useState("")

  useEffect(() => {
    let on = true
    setUnder(undefined)
    if (sketch) loadImage(sketch.src).then((img) => on && setUnder({ img, asset: sketch })).catch((e) => on && setMessage((e as Error).message))
    return () => { on = false }
  }, [sketch?.id, sketch?.src])
  const repaint = () => { if (canvas.current) paint(canvas.current, under?.img, current.current ? [...strokes, current.current] : strokes) }
  useEffect(repaint)

  const loading = !!sketch && under?.asset.id !== sketch.id
  const empty = strokes.length === 0 && !under
  const ready = connected && !empty && !loading
  const snapshot = () => drawing(toPng(canvas.current!), under?.asset)

  const run = async (stage: "Draft" | "Final") => {
    if (!ready || busy) return
    setBusy(stage)
    setMessage("")
    try {
      const out = await runTool(stage === "Draft" ? draft : realtime[0], { sketch: snapshot() }, { note, choice: {} })
      if (stage === "Draft") setSpent((n) => n + 1)
      if (out.asset) {
        setResult({ asset: out.asset, stage })
        // A final render costs more, so it is kept without being asked.
        if (stage === "Final") { onSave(out.asset); setSaved((s) => [...s, out.asset!.id]) }
      }
      if (out.message) { setMessage(out.message); setLive(false) }
    } catch (e) {
      setMessage((e as Error).message)
      setLive(false)
    } finally { setBusy("") }
  }

  // The queue outlives a render, so it calls whatever is current.
  const liveRun = useRef(async () => {})
  liveRun.current = async () => {
    if (!live || liveRuns >= LIVE_LIMIT) return
    if (busy) return queue.current?.poke()
    setLiveRuns((n) => n + 1)
    await run("Draft")
    if (liveRuns + 1 >= LIVE_LIMIT) { setLive(false); setMessage(`Live updates switched off after ${LIVE_LIMIT} drafts. Switch them on again to keep going.`) }
  }
  const queue = useRef<ReturnType<typeof whenQuiet>>(null)
  queue.current ??= whenQuiet(() => liveRun.current())
  useEffect(() => () => queue.current?.cancel(), [])
  useEffect(() => {
    if (live && strokes.length > 0) queue.current?.poke()
    else queue.current?.cancel()
  }, [strokes, live])

  const at = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * CANVAS.width, ((e.clientY - r.top) / r.height) * CANVAS.height]
  }
  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    current.current = { color, size: tool === "Eraser" ? SIZES[size] * 2.5 : SIZES[size], erase: tool === "Eraser", points: [at(e)] }
    repaint()
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!current.current) return
    current.current.points.push(at(e))
    repaint()
  }
  const end = () => {
    const stroke = current.current
    current.current = null
    if (stroke) setStrokes((s) => [...s, stroke])
  }
  const saveDrawing = () => {
    try { onSave(snapshot()); setMessage("Drawing saved to sketches.") } catch (e) { setMessage((e as Error).message) }
  }
  const shown = result?.asset

  return (
    <div className="rt">
      <div className="rt-bar">
        <Segmented aria-label="Drawing tool" value={tool} onValueChange={setTool}>
          {["Pen", "Eraser"].map((t) => <SegmentedItem key={t} value={t} className="px-3">{t}</SegmentedItem>)}
        </Segmented>
        <Segmented aria-label="Line width" value={size} onValueChange={setSize}>
          {Object.keys(SIZES).map((s) => <SegmentedItem key={s} value={s} className="px-3">{s}</SegmentedItem>)}
        </Segmented>
        <RadioGroup aria-label="Colour" value={color} onValueChange={setColor} className="rt-colors">
          {COLORS.map(([name, hex]) => <RadioCard key={hex} value={hex} aria-label={name} title={name} style={{ background: hex }} className="rt-color" />)}
        </RadioGroup>
        <span className="rt-actions">
          <Button variant="outline" size="icon-sm" aria-label="Undo stroke" disabled={!strokes.length} onClick={() => setStrokes((s) => s.slice(0, -1))}><Undo2 /></Button>
          <Button variant="outline" size="icon-sm" aria-label="Clear drawing" disabled={!strokes.length} onClick={() => setStrokes([])}><Trash2 /></Button>
        </span>
      </div>

      <div className="rt-panes">
        <canvas ref={canvas} width={CANVAS.width} height={CANVAS.height} role="img" aria-label="Drawing canvas. Use a mouse, pen or finger." className="rt-canvas"
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
        <section aria-label="Draft" aria-busy={busy !== ""} className="rt-result">
          {shown
            ? <><img src={shown.src} alt={shown.name} /><span className="rt-tag">AI-generated · {result.stage === "Final" ? "final" : "draft"}</span></>
            : <p>{busy ? "Working on it…" : connected ? "Draw on the left, then make a draft." : "Add your fal.ai API key in Settings to make drafts. You can draw and save sketches without one."}</p>}
        </section>
      </div>

      {message && <p role="status" className="text-xs text-amber-900">{message}</p>}

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted-foreground">Fabric and colour (optional)</span>
        <Input value={note} onChange={(e) => setNote(e.currentTarget.value)} placeholder="e.g. lavender linen (no brand names or logos)" className="h-9" />
      </label>

      <div className="rt-run">
        <label className="flex items-start gap-2 text-xs">
          <Checkbox checked={live} disabled={!connected} onCheckedChange={(v) => { setLive(v === true); setLiveRuns(0) }} />
          <span>Live updates: a paid draft (about $0.01) each time you pause. Stops after {LIVE_LIMIT}.
            <span className="block text-muted-foreground">{spent} {spent === 1 ? "draft" : "drafts"} this visit, about ${(spent * DRAFT_PRICE).toFixed(2)}.</span>
          </span>
        </label>
        <span className="rt-actions flex-wrap">
          <Button variant="outline" disabled={empty || loading} onClick={saveDrawing}><PencilLine /> Save drawing</Button>
          {shown && <Button variant="outline" disabled={saved.includes(shown.id)} onClick={() => { onSave(shown); setSaved((s) => [...s, shown.id]) }}><BookmarkPlus /> {saved.includes(shown.id) ? "Saved" : "Save to designs"}</Button>}
          <Button variant="outline" disabled={!ready || busy !== ""} onClick={() => run("Draft")}>{busy === "Draft" && <LoaderCircle className="animate-spin motion-reduce:animate-none" />} Make draft</Button>
          <Button disabled={!ready || busy !== ""} onClick={() => { queue.current?.cancel(); void run("Final") }}>{busy === "Final" ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Sparkles />} Final render</Button>
        </span>
      </div>
    </div>
  )
}
