import type { Saved } from "./history"
import type { Asset } from "./types"

export interface ArchiveEntry {
  id: string
  title: string
  src: string
  detail: string
  asset: Asset
}

/** Keeps the server's order: newest first. */
export const archiveEntries = (saved: readonly Saved[]): ArchiveEntry[] =>
  saved.map(({ asset, createdAt }) => ({
    id: asset.id,
    title: asset.name,
    src: asset.src,
    detail: new Date(createdAt).toLocaleString(),
    asset,
  }))
