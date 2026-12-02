import { readApiKeys, usesStudioFal } from "./api-keys"
import { serverUrl } from "./urls"
import { checkImage, rejected } from "./check"
import { prepareFalInput } from "./fal-upload.mjs"
import type { Settings } from "./types"

/** GPT Image 2.6 Flare at high quality, for every generation and edit. Billed by tokens: about $0.04-0.05 of output per
 * megapixel at high, plus the prompt, reasoning and $8 per million reference-image tokens (fal.ai, Dec 2026). */
const IMAGE = "openai/gpt-image-2.6/flare"
const QUALITY = "high"
/** About a megapixel each. The model needs multiples of 16, at least 655,360 pixels and at most 3:1. */
export const SIZES: Record<string, { width: number; height: number }> = {
  "1:1": { width: 1024, height: 1024 },
  "4:5": { width: 896, height: 1120 },
  "3:4": { width: 864, height: 1152 },
  "3:2": { width: 1248, height: 832 },
  "16:9": { width: 1536, height: 864 },
  "9:16": { width: 864, height: 1536 },
}
const VECTOR = "fal-ai/recraft/vectorize"
// Image calls cost money. The only retry: a picture Haiku says is wrong is made once more, so at most twice.
const TRIES = 2
const TIMEOUT = 180_000

function reason(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail)) return detail.map((d) => d?.msg).filter(Boolean).join(", ")
  return ""
}

async function call<T>(model: string, input: object): Promise<T> {
  const key = readApiKeys().fal
  const studio = !key && usesStudioFal()
  if (!key && !studio) throw Error("Add your fal.ai API key in Settings.")
  if (!studio) input = await prepareFalInput(model, input, key)
  let res: Response
  let body: unknown
  try {
    // A shared account has no key: the studio server adds its own and charges the account's budget.
    res = await fetch(studio ? `${serverUrl()}/fal/${model}` : `https://fal.run/${model}`, {
      method: "POST",
      headers: { ...(studio ? {} : { Authorization: `Key ${key}` }), "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(TIMEOUT),
    })
    body = await res.json().catch((e) => { if ((e as Error).name === "TimeoutError") throw e; return null })
  } catch (e) {
    throw Error((e as Error).name === "TimeoutError" ? "fal.ai took too long. It may still charge for this image." : "Couldn't reach fal.ai. Check your connection.")
  }
  const own = (body as { error?: unknown } | null)?.error
  if (studio && !res.ok && typeof own === "string") throw Error(own)
  if (res.status === 401) throw Error("fal.ai rejected the API key. Check it in Settings.")
  if (res.status === 429) throw Error("fal.ai is limiting requests. Wait a moment and try again.")
  if (!res.ok) throw Error(`fal.ai: ${reason(body) || `error ${res.status}`}`)
  return body as T
}

/** Hosted files expire, so keep the bytes. Falls back to the link rather than lose a paid result. */
async function keep(url: string): Promise<string> {
  if (url.startsWith("data:")) return url
  try {
    const res = await fetch(url)
    if (!res.ok) return url
    return await dataUrl(await res.blob())
  } catch { return url }
}
export function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/** fal.ai answers with a link to a JPEG rather than the picture itself, so the reply stays small (it passes through
 * the studio server on a shared login) and the browser fetches the picture straight from fal's CDN. */
async function image(model: string, input: object): Promise<string> {
  const out = await call<{ images?: { url?: string }[] }>(model, { output_format: "jpeg", ...input })
  const url = out?.images?.find((i) => i?.url)?.url
  if (!url) throw Error("fal.ai returned no image. Try different wording.")
  return url
}

/** Makes the picture, and while its bytes download, Haiku checks it against the prompt. A wrong one is shown and made again. */
async function checked(model: string, input: { prompt: string; image_urls?: string[]; [field: string]: unknown }): Promise<string> {
  for (let tries = 1; ; tries++) {
    const url = await image(model, input)
    const [src, problem] = await Promise.all([keep(url), checkImage(url, input.prompt, input.image_urls)])
    if (!problem) return src
    void rejected(src, problem, tries < TRIES)
    if (tries === TRIES) return src
  }
}

/** One image per request, so a failure loses only that one. The model takes no seed. Keeps what worked if some requests fail. */
export async function textToImage(prompt: string, { ratio, count }: Settings): Promise<{ images: string[]; error: string | null }> {
  const runs = await Promise.allSettled(Array.from({ length: count }, () => checked(`${IMAGE}/text-to-image`, { prompt, image_size: SIZES[ratio], quality: QUALITY })))
  const made = runs.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
  const failed = runs.find((r) => r.status === "rejected")
  if (!failed) return { images: made, error: null }
  if (!made.length) throw failed.reason
  return { images: made, error: `Made ${made.length} of ${count} images. ${(failed.reason as Error).message}` }
}

/** Any image endpoint. Reads `images` or `image`, and keeps the bytes. Pass only fields the endpoint documents. */
export async function runImage(model: string, input: object): Promise<string> {
  const out = await call<{ images?: { url?: string }[]; image?: { url?: string } }>(model, input)
  const url = out?.images?.find((i) => i?.url)?.url ?? out?.image?.url
  if (!url) throw Error("fal.ai returned no image. Try different wording.")
  return keep(url)
}

/** `ratio` "auto" keeps the first image's shape. */
export const editImage = async (prompt: string, image_urls: string[], ratio = "3:4") =>
  checked(`${IMAGE}/edit`, { prompt, image_urls, image_size: SIZES[ratio] ?? "auto", quality: QUALITY })

export async function vectorize(image_url: string): Promise<string> {
  const out = await call<{ image?: { url?: string } }>(VECTOR, { image_url })
  if (!out?.image?.url) throw Error("fal.ai returned no vector image.")
  return keep(out.image.url)
}
