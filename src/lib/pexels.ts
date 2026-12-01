import { readApiKeys } from "./api-keys"
import type { Asset } from "./types"

export const PEXELS_STORE = "image-studio:pexels-avatars:v1"

export function readPexels(): Asset[] {
  try {
    const v = JSON.parse(localStorage.getItem(PEXELS_STORE) ?? "[]")
    // Drop entries the library couldn't show: a missing `rights` would crash it.
    return Array.isArray(v) ? v.filter((a) => a?.id && a.kind === "model" && a.rights?.basis) : []
  }
  catch { return [] }
}

interface Photo { id: number; url: string; photographer: string; src: { large: string } }
export async function loadPexels(): Promise<Asset[]> {
  const key = readApiKeys().pexels
  if (!key) throw Error("Add your Pexels API key in Settings.")
  const res = await fetch("https://api.pexels.com/v1/search?query=full+body+fashion+model&orientation=portrait&per_page=8", { headers: { Authorization: key } })
    .catch(() => { throw Error("Couldn't reach Pexels. Check your connection.") })
  if (res.status === 401 || res.status === 403) throw Error("Pexels rejected the API key. Check it in Settings.")
  if (res.status === 429) throw Error("Pexels request limit reached. Try again later.")
  if (!res.ok) throw Error(`Pexels: error ${res.status}`)
  const { photos = [] } = (await res.json()) as { photos?: Photo[] }
  if (!photos.length) throw Error("Pexels found no photos. Try again later.")
  const models = photos.map((p): Asset => ({
    id: `pexels-${p.id}`, kind: "model", name: p.photographer, src: p.src.large, aiGenerated: false, collection: "pexels",
    // The Pexels licence doesn't include the person's consent, so personConsent stays unset and the rights check decides.
    rights: { basis: "licensed", confirmed: true, license: "Pexels License", credit: `Photo by ${p.photographer} on Pexels`, sourceUrl: p.url },
  }))
  try { localStorage.setItem(PEXELS_STORE, JSON.stringify(models)) } catch { /* Shown now, loaded again next time. */ }
  return models
}
