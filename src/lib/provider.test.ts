import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { LIBRARY, DEFAULT_SHOT } from "./data"
import type { Asset } from "./types"
vi.mock("./compose", () => ({ composeCampaign: vi.fn(async () => "data:c"), composeCatalog: vi.fn(async () => "data:k"), PixelsBlocked: class extends Error {} }))
import { composeCampaign, composeCatalog } from "./compose"
import { provider } from "./provider"
const get = (id: string) => LIBRARY.find((a) => a.id === id)!
const bad = (kind: Asset["kind"]): Asset => ({ ...get("dress-slip"), kind, name: "Bad", rights: { basis: "web", confirmed: false } })
beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })
const run = async <T>(p: Promise<T>) => { await vi.runAllTimersAsync(); return p }
it.each([
  ["try-on", () => provider.tryOn(bad("dress"), get("model-ava"))],
  ["try-on, second input", () => provider.tryOn(get("dress-slip"), bad("model"))],
  ["to sketch", () => provider.dressToSketch(bad("dress"))],
  ["to dress", () => provider.sketchToDress(bad("sketch"), "")],
  ["campaign", () => provider.campaign(bad("dress"), DEFAULT_SHOT, "")],
  ["catalog", () => provider.catalogShot(get("dress-slip"), bad("model"), DEFAULT_SHOT)],
])("%s refuses a blocked input before any delay or drawing", async (_n, call) => {
  const r = await call() // resolves without advancing timers
  expect(r).toMatchObject({ asset: null, demo: false })
  expect(r.message).toMatch(/^Bad: /)
  expect(vi.getTimerCount()).toBe(0)
  expect(composeCampaign).not.toHaveBeenCalled()
  expect(composeCatalog).not.toHaveBeenCalled()
})
it.each([["dress-slip", "model-ava", "fashion/tryon-ava-slip.png"], ["dress-wrap", "model-zara", "fashion/tryon-zara-wrap.png"]])("try-on %s on %s", async (d, m, src) => {
  const r = await run(provider.tryOn(get(d), get(m)))
  expect(r).toMatchObject({ demo: true, asset: { kind: "look", src, aiGenerated: true, derivedFrom: [d, m], rights: { basis: "generated", confirmed: true } } })
})
it("explains an unsupported pair", async () => {
  expect(await run(provider.tryOn(get("dress-slip"), get("model-mei")))).toEqual({ asset: null, demo: true,
    message: "Demo mode only has results for the built-in samples. Connect a try-on model to run this on your own images." })
})
it("names a rendered dress from its note and keeps its credit", async () => {
  const r = await run(provider.sketchToDress(get("sketch-wrap"), "  lavender linen "))
  expect(r.asset).toMatchObject({ name: "lavender linen", kind: "dress", demoKey: "wrap", rights: { credit: "Studio sketchbook" } })
})
it("campaign keeps the note and says the demo ignores it", async () => {
  const r = await run(provider.campaign(get("dress-slip"), DEFAULT_SHOT, "warm"))
  expect(r.asset?.note).toBe("warm")
  expect(r.message).toBe("Demo scenes are drawn, so art direction notes need a connected scene model.")
})
it("turns a drawing failure into a message", async () => {
  vi.mocked(composeCampaign).mockRejectedValueOnce(Error("boom"))
  expect(await run(provider.campaign(get("dress-slip"), DEFAULT_SHOT, ""))).toEqual({ asset: null, demo: true, message: "Couldn't compose the image: boom" })
})
