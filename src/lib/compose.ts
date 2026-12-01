import { FRAMINGS, SCENES } from "./data"
import type { Subject } from "./types"

export class PixelsBlocked extends Error {
  constructor() {
    super("This browser won't let the studio read the image pixels (the file:// preview does this). Run the dev server to compose.")
  }
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous"
    img.onload = () => resolve(img)
    img.onerror = () => reject(Error(`Couldn't load ${src}`))
    img.src = src
  })
}

export function makeCanvas(width: number, height: number) {
  const el = document.createElement("canvas")
  el.width = width
  el.height = height
  return { el, ctx: el.getContext("2d", { willReadFrequently: true })! }
}

export function toPng(el: HTMLCanvasElement) {
  try {
    return el.toDataURL("image/png")
  } catch {
    throw new PixelsBlocked()
  }
}

/** Average color of the four 12px corners: the backdrop. */
function cornerColor(data: Uint8ClampedArray, width: number, height: number) {
  const sum = [0, 0, 0]
  let n = 0
  for (const [x0, y0] of [[0, 0], [width - 12, 0], [0, height - 12], [width - 12, height - 12]])
    for (let y = y0; y < y0 + 12; y++)
      for (let x = x0; x < x0 + 12; x++) {
        const i = (y * width + x) * 4
        sum[0] += data[i]
        sum[1] += data[i + 1]
        sum[2] += data[i + 2]
        n++
      }
  return [sum[0] / n, sum[1] / n, sum[2] / n]
}

/** Remove a plain backdrop (and its soft shadow) and crop to what's left. */
export function cutOut(img: HTMLImageElement) {
  const { el, ctx } = makeCanvas(img.naturalWidth, img.naturalHeight)
  ctx.drawImage(img, 0, 0)
  let pixels: ImageData
  try {
    pixels = ctx.getImageData(0, 0, el.width, el.height)
  } catch {
    throw new PixelsBlocked()
  }
  const { data, width, height } = pixels
  const [r, g, b] = cornerColor(data, width, height)
  let left = width, top = height, right = 0, bottom = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const ratio = (data[i] + data[i + 1] + data[i + 2]) / (r + g + b)
      const shade = ratio >= 0.6 && ratio < 1 ? ratio : 1
      const distance = Math.hypot(data[i] - r * shade, data[i + 1] - g * shade, data[i + 2] - b * shade)
      const alpha = Math.min(1, Math.max(0, (distance - 16) / 30))
      data[i + 3] = Math.round(alpha * 255)
      if (alpha > 0.5) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
  ctx.putImageData(pixels, 0, 0)
  if (right <= left || bottom <= top) return el
  const crop = makeCanvas(right - left + 1, bottom - top + 1)
  crop.ctx.drawImage(el, left, top, crop.el.width, crop.el.height, 0, 0, crop.el.width, crop.el.height)
  return crop.el
}

export async function composeCampaign(src: string, sceneId: string) {
  const scene = SCENES.find((s) => s.id === sceneId) ?? SCENES[0]
  const dress = cutOut(await loadImage(src))
  const W = 1080, H = 1350
  const { el, ctx } = makeCanvas(W, H)
  const horizon = Math.round(H * scene.horizon)

  const sky = ctx.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, scene.sky[0])
  sky.addColorStop(1, scene.sky[1])
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, horizon)

  const ground = ctx.createLinearGradient(0, horizon, 0, H)
  ground.addColorStop(0, scene.ground[0])
  ground.addColorStop(1, scene.ground[1])
  ctx.fillStyle = ground
  ctx.fillRect(0, horizon, W, H - horizon)

  if (scene.id === "night") {
    for (let i = 0; i < 26; i++) {
      const x = (i * 197) % W
      const y = horizon - 40 - ((i * 89) % 260)
      const radius = 10 + ((i * 7) % 22)
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
      light.addColorStop(0, i % 3 ? "rgb(255 214 150 / 0.55)" : "rgb(170 190 255 / 0.5)")
      light.addColorStop(1, "rgb(255 255 255 / 0)")
      ctx.fillStyle = light
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  } else {
    const glow = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.2, H * 0.1, W)
    glow.addColorStop(0, "rgb(255 255 255 / 0.35)")
    glow.addColorStop(1, "rgb(255 255 255 / 0)")
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
  }

  const h = H * 0.7
  const w = (dress.width / dress.height) * h
  const x = (W - w) / 2
  const y = horizon + H * 0.08 - h
  ctx.fillStyle = "rgb(0 0 0 / 0.28)"
  ctx.filter = "blur(18px)"
  ctx.beginPath()
  ctx.ellipse(W / 2, y + h + 6, w * 0.42, 22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.filter = "none"
  ctx.drawImage(dress, x, y, w, h)
  return toPng(el)
}

export async function composeCatalog(src: string, subject: Subject, framingId: string) {
  const framing = FRAMINGS.find((f) => f.id === framingId) ?? FRAMINGS[0]
  const img = await loadImage(src)
  const iw = img.naturalWidth, ih = img.naturalHeight
  const W = 900, H = 1200
  const { el, ctx } = makeCanvas(W, H)
  const top = (subject.y + subject.h * framing.from) * ih
  const bottom = (subject.y + subject.h * framing.to) * ih
  const cropW = (bottom - top) * 1.12 * (W / H)
  const cropX = (subject.x + subject.w / 2) * iw - cropW / 2
  const cropY = top - (bottom - top) * 0.06
  // Fill with the backdrop first, so a crop past the image's edge stays seamless.
  ctx.drawImage(img, 0, 0, 4, 4, 0, 0, W, H)
  const scale = W / cropW
  ctx.drawImage(img, -cropX * scale, -cropY * scale, iw * scale, ih * scale)
  return toPng(el)
}

/** A flat JPEG small enough to send to a model. Handles SVG sketches, uploads and stock photos. */
export async function toJpeg(src: string, max = 1536) {
  const img = await loadImage(src)
  const iw = img.naturalWidth || 1024, ih = img.naturalHeight || 1365
  const scale = Math.min(1, max / Math.max(iw, ih))
  const { el, ctx } = makeCanvas(Math.round(iw * scale), Math.round(ih * scale))
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, el.width, el.height)
  ctx.drawImage(img, 0, 0, el.width, el.height)
  try {
    return el.toDataURL("image/jpeg", 0.92)
  } catch {
    throw new PixelsBlocked()
  }
}
