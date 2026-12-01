import { expect, it } from "vitest"
import { LIBRARY } from "@/lib/data"
import type { Asset } from "@/lib/types"
import { buildAgentClientContext } from "./context"

const photo: Asset = { id: "up", kind: "sketch", name: "Upload", src: "data:image/png;base64,PIXELS", aiGenerated: false, rights: { basis: "own", confirmed: true } }
const context = buildAgentClientContext({ connected: true, library: LIBRARY, chatAssets: [photo], recentPlans: [] })
const styles = (id: string) => context.assets.find((a) => a.id === id)

it("gives the agent each avatar's editorial styles", () => {
  expect(styles("model-ava")?.styles).toEqual(["evening", "minimal", "tailored"])
  expect(styles("model-mei")?.styles).toEqual(["everyday", "casual", "streetwear"])
  expect(styles("model-zara")?.styles).toEqual(["romantic", "summer", "occasion"])
})
it("leaves styles out of assets without them", () => {
  expect(styles("dress-slip")).not.toHaveProperty("styles")
  expect(styles("up")).not.toHaveProperty("styles")
})
it("never sends pixels or image sources", () => {
  const json = JSON.stringify(context)
  expect(json).not.toMatch(/PIXELS|data:image|fashion\/|"src"/)
})
