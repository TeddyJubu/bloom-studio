import { describe, expect, it } from "vitest"
import type { Asset, HistoryItem } from "./types"
import { archiveEntries } from "./archive"
import { mergeAssets } from "./chat/context"
import { imageExtension } from "./download"

const older: Asset = {
  id: "older",
  kind: "look",
  name: "Earlier look",
  src: "data:image/jpeg;base64,AAAA",
  rights: { basis: "own", confirmed: true, credit: "Studio" },
  aiGenerated: false,
  archivedAt: "2025-05-01T10:00:00.000Z",
}

const newer: Asset = {
  ...older,
  id: "newer",
  name: "Recent look",
  rights: { basis: "generated", confirmed: true },
  aiGenerated: true,
  archivedAt: "2025-05-02T10:00:00.000Z",
}

const notSaved: Asset = {
  id: "not-saved",
  kind: "look",
  name: "Not saved",
  src: "data:image/jpeg;base64,BBBB",
  rights: { basis: "generated", confirmed: true },
  aiGenerated: true,
}

const legacy: HistoryItem = {
  id: "legacy",
  prompt: "Legacy image",
  src: "images/generated.png",
  ratio: "4:5",
  createdAt: "Yesterday",
}

const sample: HistoryItem = {
  id: "sample",
  prompt: "Studio sample",
  src: "fashion/tryon-ava-slip.png",
  ratio: "3:4",
  createdAt: "Built in",
}

describe("archive entries", () => {
  it("sorts archived assets newest first and preserves their rights", () => {
    const entries = archiveEntries([older, notSaved, newer], [], [])

    expect(entries.map((entry) => entry.id)).toEqual(["newer", "older"])
    expect(entries[0].asset).toBe(newer)
    expect(entries[1].asset?.rights).toEqual(older.rights)
    expect(entries[1].asset?.kind).toBe("look")
    expect(mergeAssets([newer], [{ ...newer, name: "Chat copy" }])[0]).toBe(newer)
  })

  it("adapts legacy rows as reusable generated looks and leaves samples download-only", () => {
    const entries = archiveEntries([], [legacy], [sample])

    expect(entries[0]).toMatchObject({
      id: legacy.id,
      title: legacy.prompt,
      asset: {
        id: legacy.id,
        kind: "look",
        rights: { basis: "generated", confirmed: true },
        aiGenerated: true,
      },
    })
    expect(entries[1]).toMatchObject({ id: sample.id, sample: true })
    expect(entries[1].asset).toBeUndefined()
    expect(entries.filter((entry) => !entry.sample)).toHaveLength(1)
  })

  it("uses the image format for downloads, including mislabeled bundled JPEGs", () => {
    expect(imageExtension("data:image/svg+xml;base64,PHN2Zz4=")).toBe("svg")
    expect(imageExtension("data:image/jpeg;base64,AAAA")).toBe("jpg")
    expect(imageExtension("fashion/dress-slip.png")).toBe("jpg")
    expect(imageExtension("images/generated.png")).toBe("jpg")
  })
})
