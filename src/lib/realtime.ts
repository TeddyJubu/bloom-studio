import { toJpeg } from "./compose"
import { runImage } from "./fal"
import { dont, made, PRODUCT, type Tool } from "./tools/contract"
import type { Asset } from "./types"

const KLEIN = "fal-ai/flux-2/klein/4b/edit"
/** 3:4 and under half a megapixel, so a draft costs less than a cent. */
const DRAFT_SIZE = { width: 576, height: 768 }
export const CANVAS = { width: 768, height: 1024 }
/** Wait this long after the last stroke before paying for a live draft. */
export const PAUSE = 1200
/** Live updates spend without a click, so they switch off after this many. */
export const LIVE_LIMIT = 20
export const DRAFT_PRICE = 0.01

export interface Stroke { color: string; size: number; erase: boolean; points: [number, number][] }

/** The drawing as an image the rights check understands. Drawing over a sketch keeps that sketch's rights and credit. */
export const drawing = (src: string, over?: Asset): Asset => ({
  id: crypto.randomUUID(), kind: "sketch", name: over ? `${over.name} drawing` : "Drawing", src,
  rights: over ? over.rights : { basis: "own", confirmed: true }, aiGenerated: over?.aiGenerated ?? false, derivedFrom: over ? [over.id] : undefined,
})

/** Not in the toolbox: the canvas runs it through runTool, so rights and key are still checked. */
export const draft: Tool = {
  id: "real-time-draft", name: "Real-Time Design", description: "", groups: [],
  inputs: [{ key: "sketch", label: "Drawing", kinds: ["sketch"] }], makes: "dress", runLabel: "Draft", price: "About $0.01 per draft",
  async make({ sketch }, { note }) {
    const src = await runImage(KLEIN, {
      prompt: `Turn this rough fashion drawing into the finished garment, following its shape and lines.${note ? ` Fabric and colour: ${note}.` : ""} ${dont("leave drawn lines, outlines or an illustration look", "leave any part uncoloured", "add parts that aren't drawn")} ${PRODUCT}`,
      image_urls: [await toJpeg(sketch.src)], image_size: DRAFT_SIZE, output_format: "png", sync_mode: true,
    })
    return { asset: made("dress", `${sketch.name} draft`, src, [sketch]), demo: false }
  },
}

/** Runs `job` once things go quiet, never twice at a time, and once more if something changed meanwhile. */
export function whenQuiet(job: () => Promise<void>, delay = PAUSE) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let busy = false, again = false
  const go = async () => {
    if (busy) { again = true; return }
    busy = true
    try { await job() } finally {
      busy = false
      if (again) { again = false; void go() }
    }
  }
  return {
    poke() { clearTimeout(timer); timer = setTimeout(() => void go(), delay) },
    cancel() { clearTimeout(timer); again = false },
  }
}
