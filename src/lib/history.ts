import { DEFAULT_AGENT_URL, readAgentUrl } from "./chat/store"
import { dataUrl } from "./fal"
import type { Asset } from "./types"

/** One generated image, as the history server keeps it. */
export interface Saved { asset: Asset; createdAt: string }

/** Hosted, history shares the agent's address (and password). Locally it runs on its own port. */
export function historyUrl() {
  const agent = readAgentUrl()
  return agent === DEFAULT_AGENT_URL ? "http://127.0.0.1:2001/history" : `${agent}/history`
}

const withSrc = (row: { asset: Omit<Asset, "src">; createdAt: string }): Saved =>
  ({ createdAt: row.createdAt, asset: { ...row.asset, src: `${historyUrl()}/${encodeURIComponent(row.asset.id)}` } })

async function ok(res: Response) {
  if (res.ok) return res.json()
  const body = await res.json().catch(() => null) as { error?: string } | null
  throw Error(body?.error ?? `History server: error ${res.status}`)
}

/** Newest first. */
export async function listHistory(): Promise<Saved[]> {
  const rows = await ok(await fetch(historyUrl(), { cache: "no-store" })) as Parameters<typeof withSrc>[0][]
  return rows.map(withSrc)
}

/** The server only takes image bytes, so links are fetched here first. */
export async function addHistory(asset: Asset): Promise<Saved> {
  const src = asset.src.startsWith("data:") ? asset.src : await dataUrl(await (await fetch(asset.src)).blob())
  return withSrc(await ok(await fetch(historyUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...asset, src }),
  })))
}

/** Tools draw inputs on a canvas, so hand them bytes rather than a link to another address. */
export async function inlined(asset: Asset): Promise<Asset> {
  return asset.src.startsWith("data:") ? asset : { ...asset, src: await dataUrl(await (await fetch(asset.src)).blob()) }
}
