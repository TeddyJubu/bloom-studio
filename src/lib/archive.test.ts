import { describe, expect, it } from "vitest"
import type { Asset } from "./types"
import { archiveEntries } from "./archive"
import { mergeAssets } from "./chat/context"
import { imageExtension } from "./download"

const look: Asset = {
  id: "look",
  kind: "look",
  name: "Recent look",
  src: "http://127.0.0.1:2001/history/look",
  rights: { basis: "generated", confirmed: true },
  aiGenerated: true,
}

describe("archive entries", () => {
  it("shows saved images in the server's order with their rights", () => {
    const entries = archiveEntries([
      { asset: look, createdAt: "2025-05-02T10:00:00.000Z" },
      { asset: { ...look, id: "older", name: "Earlier look" }, createdAt: "2025-05-01T10:00:00.000Z" },
    ])

    expect(entries.map((entry) => entry.id)).toEqual(["look", "older"])
    expect(entries[0]).toMatchObject({ title: "Recent look", src: look.src, asset: look })
    expect(mergeAssets([look], [{ ...look, name: "Chat copy" }])[0]).toBe(look)
  })

  it("uses the image format for downloads, including mislabeled bundled JPEGs", () => {
    expect(imageExtension("data:image/svg+xml;base64,PHN2Zz4=")).toBe("svg")
    expect(imageExtension("data:image/jpeg;base64,AAAA")).toBe("jpg")
    expect(imageExtension("fashion/dress-slip.png")).toBe("jpg")
    expect(imageExtension("images/generated.png")).toBe("jpg")
  })
})
