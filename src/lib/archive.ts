import type { Asset, HistoryItem } from "./types"

export interface ArchiveEntry {
  id: string
  title: string
  src: string
  detail: string
  sample: boolean
  asset?: Asset
}

export function archiveEntries(
  library: readonly Asset[],
  legacy: readonly HistoryItem[],
  samples: readonly HistoryItem[],
): ArchiveEntry[] {
  return [
    ...library
      .filter((asset) => asset.archivedAt)
      .sort((a, b) => b.archivedAt!.localeCompare(a.archivedAt!))
      .map((asset) => ({
        id: asset.id,
        title: asset.name,
        src: asset.src,
        detail: new Date(asset.archivedAt!).toLocaleString(),
        sample: false,
        asset,
      })),
    ...legacy.map((item) => ({
      id: item.id,
      title: item.prompt,
      src: item.src,
      detail: `${item.ratio} · ${item.createdAt}`,
      sample: false,
      asset: {
        id: item.id,
        name: item.prompt,
        src: item.src,
        kind: "look" as const,
        rights: { basis: "generated" as const, confirmed: true },
        aiGenerated: true,
      },
    })),
    ...samples.map((item) => ({
      id: item.id,
      title: item.prompt,
      src: item.src,
      detail: `${item.ratio} · Studio sample`,
      sample: true,
    })),
  ]
}
