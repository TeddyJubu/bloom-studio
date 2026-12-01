import { expect, it } from "vitest"
import { LIBRARY } from "@/lib/data"
import type { Asset } from "@/lib/types"
import { buildAgentClientContext } from "./context"

const photo: Asset = { id: "up", kind: "sketch", name: "Upload", src: "data:image/png;base64,PIXELS", aiGenerated: false, rights: { basis: "own", confirmed: true } }
const context = buildAgentClientContext({ connected: true, library: LIBRARY, chatAssets: [photo], recentPlans: [] })
const asset = (id: string) => context.assets.find((a) => a.id === id)

it("gives the agent each avatar's own clothes, and nothing about the person", () => {
  expect(asset("model-ava")?.wears).toEqual(["long sleeves", "full-length trousers"])
  expect(asset("model-mei")?.wears).toEqual(["long sleeves", "ankle-length trousers"])
  expect(asset("model-zara")?.wears).toEqual(["short sleeves", "full-length trousers"])
})
it("leaves it out of assets without it", () => {
  expect(asset("dress-slip")).not.toHaveProperty("wears")
  expect(asset("up")).not.toHaveProperty("wears")
})
it("never sends pixels or image sources", () => {
  const json = JSON.stringify(context)
  expect(json).not.toMatch(/PIXELS|data:image|fashion\/|"src"/)
})
