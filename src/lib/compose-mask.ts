import { loadImage, makeCanvas, toPng } from "./compose"

/** Strokes (any visible alpha) become white, everything else black, all opaque: the mask format fal.ai takes. */
export function binarize(rgba: Uint8ClampedArray) {
  const out = new Uint8ClampedArray(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) {
    const v = rgba[i + 3] > 0 ? 255 : 0
    out[i] = out[i + 1] = out[i + 2] = v
    out[i + 3] = 255
  }
  return out
}

/** The painted strokes (a transparent PNG) as a black and white PNG data URL of exactly width × height. */
export async function toMask(strokes: string, width: number, height: number) {
  const img = await loadImage(strokes)
  const { el, ctx } = makeCanvas(width, height)
  ctx.drawImage(img, 0, 0, width, height)
  const pixels = ctx.getImageData(0, 0, width, height)
  pixels.data.set(binarize(pixels.data))
  ctx.putImageData(pixels, 0, 0)
  return toPng(el)
}
