import { loadImage, makeCanvas, PixelsBlocked } from "./compose"

const W = 900, H = 1200, CORNER = 12

function read(ctx: CanvasRenderingContext2D, w: number, h: number) {
  try {
    return ctx.getImageData(0, 0, w, h)
  } catch {
    throw new PixelsBlocked()
  }
}

/**
 * Clears the plain backdrop of RGBA `data` in place and returns the garment's box.
 * Compares colour apart from brightness, with a tighter edge than cutOut, which leaves pastel garments see-through.
 */
export function lift(data: Uint8ClampedArray, width: number, height: number) {
  const back = [0, 0, 0]
  for (const x0 of [0, width - CORNER])
    for (const y0 of [0, height - CORNER])
      for (let y = y0; y < y0 + CORNER; y++)
        for (let x = x0; x < x0 + CORNER; x++)
          for (let c = 0; c < 3; c++) back[c] += data[(y * width + x) * 4 + c] / (4 * CORNER * CORNER)
  const sum = Math.max(1, back[0] + back[1] + back[2])
  const cols = new Uint32Array(width), rows = new Uint32Array(height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const ratio = (data[i] + data[i + 1] + data[i + 2]) / sum
      const shade = ratio >= 0.6 && ratio <= 1.06 ? ratio : 1
      const distance = Math.hypot(data[i] - back[0] * shade, data[i + 1] - back[1] * shade, data[i + 2] - back[2] * shade)
      const alpha = Math.min(1, Math.max(0, (distance - 6) / 5))
      data[i + 3] *= alpha
      if (alpha > 0.5) {
        cols[x]++
        rows[y]++
      }
    }
  // A few stray specks don't count.
  const on = (n: number) => n > 3
  const x = cols.findIndex(on), y = rows.findIndex(on)
  const right = cols.findLastIndex(on), bottom = rows.findLastIndex(on)
  if (x < 0 || y < 0) throw Error("The demo couldn't tell the garment from its backdrop.")
  if (x === 0 && y === 0 && right === width - 1 && bottom === height - 1) throw Error("The demo needs one garment on a plain backdrop.")
  return { x, y, w: right - x + 1, h: bottom - y + 1 }
}

/** Recolours RGBA `garment` in place: the cloth times the garment's own light and shade. */
export function weave(garment: Uint8ClampedArray, cloth: Uint8ClampedArray) {
  const grey = (i: number) => 0.299 * garment[i] + 0.587 * garment[i + 1] + 0.114 * garment[i + 2]
  let sum = 0, n = 0
  for (let i = 0; i < garment.length; i += 4)
    if (garment[i + 3] > 127) {
      sum += grey(i)
      n++
    }
  const mean = Math.max(1, sum / Math.max(1, n))
  for (let i = 0; i < garment.length; i += 4) {
    const shade = Math.min(1.15, Math.max(0.35, (grey(i) / mean) ** 0.8 * 0.95))
    for (let c = 0; c < 3; c++) garment[i + c] = cloth[i + c] * shade
  }
}

/** The garment on a plain backdrop in `src`, remade in a tiled swatch. `tile` is one repeat's width in pixels. */
export async function clothe(src: string, fabricSrc: string, tile = 150): Promise<HTMLCanvasElement> {
  const [img, fabric] = await Promise.all([loadImage(src), loadImage(fabricSrc)])
  const photo = makeCanvas(img.naturalWidth, img.naturalHeight)
  photo.ctx.drawImage(img, 0, 0)
  const pixels = read(photo.ctx, photo.el.width, photo.el.height)
  const box = lift(pixels.data, pixels.width, pixels.height)
  photo.ctx.putImageData(pixels, 0, 0)

  const scale = Math.min((W * 0.84) / box.w, (H * 0.88) / box.h)
  const w = Math.round(box.w * scale), h = Math.round(box.h * scale)
  const piece = makeCanvas(w, h)
  piece.ctx.drawImage(photo.el, box.x, box.y, box.w, box.h, 0, 0, w, h)

  const ratio = fabric.naturalWidth && fabric.naturalHeight ? fabric.naturalHeight / fabric.naturalWidth : 1
  const swatch = makeCanvas(tile, Math.max(1, Math.round(tile * ratio)))
  swatch.ctx.fillStyle = "#fff"
  swatch.ctx.fillRect(0, 0, swatch.el.width, swatch.el.height)
  swatch.ctx.drawImage(fabric, 0, 0, swatch.el.width, swatch.el.height)
  const cloth = makeCanvas(w, h)
  cloth.ctx.fillStyle = cloth.ctx.createPattern(swatch.el, "repeat")!
  cloth.ctx.fillRect(0, 0, w, h)

  const garment = read(piece.ctx, w, h)
  weave(garment.data, read(cloth.ctx, w, h).data)
  piece.ctx.putImageData(garment, 0, 0)

  const { el, ctx } = makeCanvas(W, H)
  ctx.fillStyle = "#f1f0ed"
  ctx.fillRect(0, 0, W, H)
  ctx.drawImage(piece.el, Math.round((W - w) / 2), Math.round((H - h) / 2))
  return el
}
