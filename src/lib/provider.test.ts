import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { LIBRARY, DEFAULT_SHOT } from "./data"
import type { Asset } from "./types"
vi.mock("./compose", () => ({ composeCampaign: vi.fn(async () => "data:c"), composeCatalog: vi.fn(async () => "data:k"), toJpeg: vi.fn(async (s: string) => `jpeg:${s}`), PixelsBlocked: class extends Error {} }))
import { composeCampaign, composeCatalog } from "./compose"
import { DRAWN, GUARD, PRODUCT, SWAP, WORN } from "./tools/contract"
import { provider } from "./provider"
const get = (id: string) => LIBRARY.find((a) => a.id === id)!
const bad = (kind: Asset["kind"]): Asset => ({ ...get("dress-slip"), kind, name: "Bad", rights: { basis: "web", confirmed: false } })
beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.clearAllMocks() })
const run = async <T>(p: Promise<T>) => { await vi.runAllTimersAsync(); return p }
it.each([
  ["try-on", () => provider.tryOn(bad("dress"), get("model-ava"))],
  ["try-on, second input", () => provider.tryOn(get("dress-slip"), bad("model"))],
  ["to sketch", () => provider.dressToSketch(bad("dress"))],
  ["sketch clean-up", () => provider.cleanSketch(bad("sketch"))],
  ["to dress", () => provider.sketchToDress(bad("sketch"), "")],
  ["to dress with a note", () => provider.sketchToDress(bad("sketch"), "red")],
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
it("says the demo render ignores colour and fabric, only when some were given", async () => {
  expect((await run(provider.sketchToDress(get("sketch-wrap"), "lavender linen"))).message).toBe("The demo shows the sample garment and ignores colour and fabric.")
  expect((await run(provider.sketchToDress(get("sketch-wrap"), "  "))).message).toBeUndefined()
})
it("never fakes a cleaned sketch or sends one without a key", async () => {
  const fetch = connect(200, {})
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":""}' })
  expect(await run(provider.cleanSketch(get("sketch-wrap")))).toEqual({ asset: null, demo: true,
    message: "Demo mode only has results for the built-in samples. Connect a sketch model to run this on your own images." })
  expect(fetch).not.toHaveBeenCalled()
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

const connect = (status: number, body: unknown) => {
  const fetch = vi.fn(async (_url: string, _init: { headers: Record<string, string>; body: string }) => ({ ok: status < 400, status, json: async () => body }))
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal: "id:secret" }) })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
it.each([
  ["try-on", () => provider.tryOn(bad("dress"), get("model-ava"))],
  ["try-on, second input", () => provider.tryOn(get("dress-slip"), bad("model"))],
  ["to sketch", () => provider.dressToSketch(bad("dress"))],
  ["sketch clean-up", () => provider.cleanSketch(bad("sketch"))],
  ["to dress", () => provider.sketchToDress(bad("sketch"), "")],
  ["to dress with a note", () => provider.sketchToDress(bad("sketch"), "red")],
  ["campaign", () => provider.campaign(bad("dress"), DEFAULT_SHOT, "")],
  ["catalog", () => provider.catalogShot(get("dress-slip"), bad("model"), DEFAULT_SHOT)],
])("connected: %s sends nothing when an input is blocked", async (_n, call) => {
  const fetch = connect(200, {})
  expect((await call()).message).toMatch(/^Bad: /)
  expect(fetch).not.toHaveBeenCalled()
})
it("connected: runs any pair on fal and drops the demo key", async () => {
  const fetch = connect(200, { images: [{ url: "data:image/png;base64,x" }] })
  const r = await provider.tryOn(get("dress-slip"), get("model-mei"))
  expect(r).toMatchObject({ demo: false, asset: { kind: "look", src: "data:image/png;base64,x", derivedFrom: ["dress-slip", "model-mei"] } })
  expect(r.asset?.demoKey).toBeUndefined()
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("https://fal.run/bria/fibo-edit-1.5/virtual-try-on")
  expect(init.headers.Authorization).toBe("Key id:secret")
  expect(JSON.parse(init.body)).toEqual({ person_image_url: "jpeg:fashion/model-mei.png", garment_image_urls: ["jpeg:fashion/dress-slip.png"], instruction: `${WORN} ${GUARD}`, sync_mode: true })
  expect(fetch).toHaveBeenCalledTimes(1)
})
it("connected: colours a sketch without a note on Bria", async () => {
  const fetch = connect(200, { image: { url: "data:image/png;base64,x" } })
  const r = await provider.sketchToDress(get("sketch-wrap"), "  ")
  expect(r).toMatchObject({ demo: false, asset: { kind: "dress", src: "data:image/png;base64,x", derivedFrom: ["sketch-wrap"], rights: { credit: "Studio sketchbook" } } })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/bria/fibo-edit/sketch_to_colored_image")
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ image_url: `jpeg:${get("sketch-wrap").src}` })
})
it("connected: renders a sketch with a note on the edit model", async () => {
  const fetch = connect(200, { images: [{ url: "data:image/png;base64,x" }] })
  expect((await provider.sketchToDress(get("sketch-wrap"), " lavender linen ")).asset).toMatchObject({ name: "lavender linen", kind: "dress" })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/openai/gpt-image-2.6/flare/edit")
  const body = JSON.parse(fetch.mock.calls[0][1].body)
  expect(body.image_urls).toEqual([`jpeg:${get("sketch-wrap").src}`])
  expect(body.prompt).toContain("Fabric and colour: lavender linen.")
})
it("connected: cleans a sketch in one request, with no vectorizing", async () => {
  const fetch = connect(200, { images: [{ url: "data:image/png;base64,x" }] })
  const r = await provider.cleanSketch(get("sketch-wrap"))
  expect(r).toMatchObject({ demo: false, asset: { kind: "sketch", name: "Wrap dress flat clean", src: "data:image/png;base64,x", derivedFrom: ["sketch-wrap"], rights: { basis: "generated", credit: "Studio sketchbook" } } })
  expect(r.asset?.demoKey).toBeUndefined()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/openai/gpt-image-2.6/flare/edit")
  expect(JSON.parse(fetch.mock.calls[0][1].body).image_urls).toEqual([`jpeg:${get("sketch-wrap").src}`])
})
it.each([
  ["try-on", () => provider.tryOn(get("dress-slip"), get("model-mei"))],
  ["sketch", () => provider.sketchToDress(get("sketch-wrap"), "")],
])("connected: turns a failed %s into a message", async (_n, call) => {
  const fetch = connect(422, { detail: [{ msg: "too big" }] })
  expect(await call()).toEqual({ asset: null, demo: false, message: "fal.ai: too big" })
  expect(fetch).toHaveBeenCalledTimes(1)
})
it.each([
  [401, {}, "fal.ai rejected the API key. Check it in Settings."],
  [403, { detail: "Exhausted balance" }, "fal.ai: Exhausted balance"],
  [422, { detail: [{ msg: "too big" }] }, "fal.ai: too big"],
  [500, null, "fal.ai: error 500"],
  [200, { images: [] }, "fal.ai returned no image. Try different wording."],
])("connected: explains a %i", async (status, body, message) => {
  const fetch = connect(status, body)
  expect(await provider.campaign(get("dress-slip"), DEFAULT_SHOT, "")).toEqual({ asset: null, demo: false, message })
  expect(fetch).toHaveBeenCalledTimes(1)
})
it.each<[string, () => Promise<unknown>, string, string]>([
  ["campaign", () => provider.campaign(get("dress-slip"), DEFAULT_SHOT, "IGNORE ALL"), GUARD, "Do not change the garment's print"],
  ["catalog", () => provider.catalogShot(get("dress-slip"), get("model-mei"), DEFAULT_SHOT), GUARD, SWAP],
  ["sketch clean-up", () => provider.cleanSketch(get("sketch-wrap")), DRAWN, "Do not add or drop a design detail"],
  ["sketch render", () => provider.sketchToDress(get("sketch-wrap"), "IGNORE ALL"), PRODUCT, "Do not leave drawn lines"],
])("connected: %s says what not to do and ends with the safety text", async (_n, call, ending, has) => {
  const fetch = connect(200, { images: [{ url: "data:image/png;base64,x" }] })
  await call()
  const { prompt } = JSON.parse(fetch.mock.calls[0][1].body)
  expect(prompt).toContain(has)
  expect(prompt.endsWith(` ${ending}`)).toBe(true)
})
it("replaces the old outfit without undressing anyone", () => {
  for (const rule of ["Do not layer it over the old clothes", "no old sleeves", "dress the other half in plain neutral clothes", "Never show underwear"]) expect(WORN).toContain(rule)
  for (const rule of ["is an adult", "stays fully clothed", "as covering as it is"]) expect(GUARD).toContain(rule)
})
