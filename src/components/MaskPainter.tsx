import { useCallback, useEffect, useId, useRef, useState, type PointerEvent } from "react"
import { Trash2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"

const MAX_UNDO = 20

export interface MaskPainterProps {
  src: string
  label?: string
  onMask: (src: string | null) => void
}

function hasInk(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0) return true
  }
  return false
}

/** Lets the user brush an opaque stroke mask over an image at its natural resolution. */
export function MaskPainter({ src, label, onMask }: MaskPainterProps) {
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const historyRef = useRef<ImageData[]>([])
  const drawingRef = useRef(false)
  const pointerIdRef = useRef<number | null>(null)
  const lastPointRef = useRef<[number, number] | null>(null)
  const prevSrcRef = useRef(src)
  const onMaskRef = useRef(onMask)
  onMaskRef.current = onMask

  const [brushSize, setBrushSize] = useState(32)
  const [undoCount, setUndoCount] = useState(0)
  const [inked, setInked] = useState(false)
  const sliderId = useId()

  const syncSize = useCallback(() => {
    const img = imgRef.current
    const canvas = canvasRef.current
    if (!img || !canvas || !img.naturalWidth || !img.naturalHeight) return
    if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    drawingRef.current = false
    pointerIdRef.current = null
    lastPointRef.current = null
    historyRef.current = []
    setUndoCount(0)
    setInked(false)
    if (canvas && ctx && canvas.width > 0 && canvas.height > 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    if (prevSrcRef.current !== src) {
      prevSrcRef.current = src
      onMaskRef.current(null)
    }
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      syncSize()
    }
  }, [src, syncSize])

  const pointAt = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return [0, 0]
    return [
      ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    ]
  }

  const strokeWith = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    ctx.strokeStyle = getComputedStyle(canvas).color || "#111"
    ctx.lineWidth = brushSize
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
  }

  const startStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || drawingRef.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    syncSize()
    if (!canvas.width || !canvas.height) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const pid = e.pointerId ?? 0
    drawingRef.current = true
    pointerIdRef.current = pid
    e.currentTarget.setPointerCapture?.(pid)

    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const nextHistory = [...historyRef.current, snapshot].slice(-MAX_UNDO)
    historyRef.current = nextHistory
    setUndoCount(nextHistory.length)

    const pt = pointAt(e)
    lastPointRef.current = pt
    strokeWith(ctx, canvas)
    ctx.beginPath()
    ctx.moveTo(pt[0], pt[1])
    ctx.lineTo(pt[0] + 0.01, pt[1])
    ctx.stroke()
    setInked(true)
  }

  const moveStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    const pid = e.pointerId ?? 0
    if (!drawingRef.current || pointerIdRef.current !== pid) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    const prev = lastPointRef.current
    if (!canvas || !ctx || !prev) return

    const next = pointAt(e)
    strokeWith(ctx, canvas)
    ctx.beginPath()
    ctx.moveTo(prev[0], prev[1])
    ctx.lineTo(next[0], next[1])
    ctx.stroke()
    lastPointRef.current = next
  }

  const finishStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    const pid = e.pointerId ?? 0
    if (!drawingRef.current || pointerIdRef.current !== pid) return
    drawingRef.current = false
    pointerIdRef.current = null
    lastPointRef.current = null
    if (e.currentTarget.hasPointerCapture?.(pid)) {
      e.currentTarget.releasePointerCapture(pid)
    }
    const canvas = canvasRef.current
    if (!canvas || !canvas.width || !canvas.height) return
    onMaskRef.current(canvas.toDataURL("image/png"))
  }

  const undo = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    const prev = historyRef.current.at(-1)
    if (!canvas || !ctx || !prev) return
    historyRef.current = historyRef.current.slice(0, -1)
    setUndoCount(historyRef.current.length)
    ctx.putImageData(prev, 0, 0)
    const nextInked = hasInk(prev.data)
    setInked(nextInked)
    onMaskRef.current(nextInked ? canvas.toDataURL("image/png") : null)
  }

  const clear = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    historyRef.current = []
    setUndoCount(0)
    setInked(false)
    if (canvas && ctx && canvas.width > 0 && canvas.height > 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    onMaskRef.current(null)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative w-fit max-w-full overflow-hidden rounded-2xl bg-muted ring-1 ring-foreground/10">
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          onLoad={syncSize}
          className="block h-auto max-h-[420px] w-auto max-w-full select-none"
        />
        <canvas
          ref={canvasRef}
          aria-label={label ?? "Brush over what to remove"}
          className="absolute inset-0 size-full touch-none cursor-crosshair text-primary opacity-50"
          onPointerDown={startStroke}
          onPointerMove={moveStroke}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 ring-1 ring-border">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <label htmlFor={sliderId} className="stamp shrink-0 text-muted-foreground">
            Brush
          </label>
          <input
            id={sliderId}
            type="range"
            min={8}
            max={80}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.currentTarget.value))}
            aria-label="Brush size"
            className="h-8 w-28 min-w-20 max-w-40 flex-1 cursor-pointer accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          />
          <span className="stamp shrink-0 tabular-nums text-muted-foreground">{brushSize} px</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" aria-label="Undo stroke" disabled={undoCount === 0} onClick={undo}>
            <Undo2 aria-hidden /> Undo
          </Button>
          <Button variant="outline" size="sm" aria-label="Clear mask" disabled={!inked} onClick={clear}>
            <Trash2 aria-hidden /> Clear
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">Brush over what to remove</p>
    </div>
  )
}
