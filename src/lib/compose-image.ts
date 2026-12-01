import { loadImage, makeCanvas, PixelsBlocked, toPng } from "./compose"
import { lift } from "./compose-fabric"

const MAX = 1536

/** A picture as PNG, transparency kept. Recraft's upscaler takes nothing else. */
export async function asPng(src: string, max = 2048) {
  const img = await loadImage(src)
  const iw = img.naturalWidth || 1024, ih = img.naturalHeight || 1365
  // ponytail: fal.ai lists no input limit for the upscaler; raise this if large files turn out to be accepted.
  const scale = Math.min(1, max / Math.max(iw, ih))
  const { el, ctx } = makeCanvas(Math.round(iw * scale), Math.round(ih * scale))
  ctx.drawImage(img, 0, 0, el.width, el.height)
  return toPng(el)
}

/** The canvas of shape `ratio` that holds a `w` by `h` picture uncropped, and where the picture sits. */
export function frame(w: number, h: number, ratio: number) {
  const own = w / h
  if (Math.abs(Math.log(own / ratio)) < 0.03) throw Error("The picture already has that shape. Choose another one.")
  const W = own < ratio ? Math.round(h * ratio) : w, H = own < ratio ? h : Math.round(w / ratio)
  return { W, H, x: Math.round((W - w) / 2), y: Math.round((H - h) / 2) }
}
/** The picture centred on a larger grey canvas, as JPEG. */
export async function pad(src: string, ratio: number) {
  const img = await loadImage(src)
  const iw = img.naturalWidth || 1024, ih = img.naturalHeight || 1365
  const { W, H, x, y } = frame(iw, ih, ratio)
  const scale = Math.min(1, MAX / Math.max(W, H))
  const { el, ctx } = makeCanvas(Math.round(W * scale), Math.round(H * scale))
  ctx.fillStyle = "#808080"
  ctx.fillRect(0, 0, el.width, el.height)
  ctx.drawImage(img, x * scale, y * scale, iw * scale, ih * scale)
  try { return el.toDataURL("image/jpeg", 0.92) } catch { throw new PixelsBlocked() }
}

/** Without a key: clears a plain backdrop. */
export async function cutBackdrop(src: string) {
  const img = await loadImage(src)
  const { el, ctx } = makeCanvas(img.naturalWidth, img.naturalHeight)
  ctx.drawImage(img, 0, 0)
  let pixels: ImageData
  try { pixels = ctx.getImageData(0, 0, el.width, el.height) } catch { throw new PixelsBlocked() }
  const box = lift(pixels.data, el.width, el.height)
  ctx.putImageData(pixels, 0, 0)
  const out = makeCanvas(box.w, box.h)
  out.ctx.drawImage(el, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h)
  return toPng(out.el)
}
