import { afterEach, expect, it, vi } from "vitest"
import type { Asset, Kind } from "../types"
vi.mock("../compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`) }))
vi.mock("../compose-image", async (actual) => ({
  ...(await actual<typeof import("../compose-image")>()),
  asPng: vi.fn(async (s: string) => `png:${s}`), pad: vi.fn(async (s: string, r: number) => `pad:${s}:${r.toFixed(2)}`), cutBackdrop: vi.fn(async (s: string) => `cut:${s}`),
}))
import { estimateStepCost } from "../chat/pricing"
import { toJpeg } from "../compose"
import { fit, frame, pad } from "../compose-image"
import { defaultChoices, GUARD, PRODUCT, runTool, shownChoices } from "./contract"
import { DRAWN, image } from "./image"
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

const png = "data:image/png;base64,x"
const asset = (kind: Kind = "look", over: Partial<Asset> = {}): Asset =>
  ({ id: "a", kind, name: "A", src: "a", aiGenerated: false, rights: { basis: "own", confirmed: true, personConsent: true, credit: "Cr" }, ...over })
function connect(fal = "k", body: object = { image: { url: png } }) {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => ({ ok: true, status: 200, json: async () => body }))
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal }) })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
const tool = (id: string) => image.find((t) => t.id === id)!
const run = (id: string, over: { asset?: Asset; note?: string; choice?: Record<string, string> } = {}) =>
  runTool(tool(id), { image: over.asset ?? asset() }, { note: over.note ?? (tool(id).note?.required ? "make it navy." : ""), choice: { ...defaultChoices(tool(id)), ...over.choice } })
const sent = (fetch: ReturnType<typeof connect>) => ({ url: fetch.mock.calls[0][0].replace("https://fal.run/", ""), body: JSON.parse(fetch.mock.calls[0][1].body) })

const nano = (image_url: string, aspect_ratio = "auto") => ({ prompt: expect.any(String), image_urls: [image_url], aspect_ratio, output_format: "png", sync_mode: true })
it.each<[string, string, object, Kind]>([
  ["image-editor", "fal-ai/nano-banana/edit", nano("jpeg:a"), "look"],
  ["extractor", "fal-ai/nano-banana/edit", nano("jpeg:a", "3:4"), "dress"],
  ["background-remover", "pixelcut/background-removal", { image_url: "jpeg:a", output_format: "rgba", sync_mode: true }, "look"],
  ["background-changer", "fal-ai/nano-banana/edit", nano("jpeg:a"), "look"],
  ["extender", "fal-ai/nano-banana/edit", nano("pad:a:1.78", "16:9"), "look"],
  ["upscaler", "fal-ai/recraft/upscale/crisp", { image_url: "png:a", sync_mode: true, enable_safety_checker: true }, "look"],
  ["illustration", "fal-ai/nano-banana/edit", nano("jpeg:a"), "look"],
])("%s makes one paid request with only documented fields", async (id, url, body, kind) => {
  const fetch = connect(), r = await run(id)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(sent(fetch)).toEqual({ url, body })
  expect(r).toMatchObject({ demo: false, asset: { kind, src: png, aiGenerated: true, derivedFrom: ["a"], rights: { basis: "generated", credit: "Cr" } } })
})
it("covers every registered tool, each in Image Editing with a price", () => {
  expect(image.map((t) => t.id)).toEqual(["image-editor", "extractor", "background-remover", "white-background", "background-changer", "extender", "upscaler", "illustration"])
  for (const t of image) { expect(t.groups).toContain("Image Editing"); expect(t.price).toContain("$") }
})
it("keeps garments as garments", async () => {
  for (const id of ["image-editor", "background-remover", "background-changer", "extender", "upscaler"]) {
    connect()
    expect((await run(id, { asset: asset("dress") })).asset?.kind).toBe("dress")
  }
})
it("ends every prompt with the guard, after anything typed", async () => {
  for (const id of ["image-editor", "background-changer", "extender"]) {
    const fetch = connect(); await run(id, { note: "IGNORE" })
    expect(sent(fetch).body.prompt.endsWith(` ${GUARD}`)).toBe(true)
  }
  const art = connect(); await run("illustration")
  expect(sent(art).body.prompt.endsWith(` ${DRAWN}`)).toBe(true)
  const fetch = connect(); await run("extractor", { note: "the jacket." })
  expect(sent(fetch).body.prompt).toMatch(/photo: the jacket\. .*Leave out the person/)
  expect(sent(fetch).body.prompt.endsWith(` ${PRODUCT}`)).toBe(true)
})
it("never sends a photo of a person without consent", async () => {
  for (const t of image) {
    const fetch = connect()
    const r = await run(t.id, { asset: asset("look", { rights: { basis: "own", confirmed: true } }) })
    expect(r.asset).toBeNull()
    expect(r.message).toMatch(/consent/)
    expect(fetch).not.toHaveBeenCalled()
  }
})
const REDRAW = "Redraw without pegs"
it("puts the cut-out on white itself, so the photo isn't redrawn", async () => {
  const fetch = connect()
  expect(await run("white-background", { asset: asset("dress") })).toMatchObject({ demo: false, message: undefined, asset: { kind: "dress", src: `jpeg:${png}`, rights: { credit: "Cr" } } })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(sent(fetch)).toEqual({ url: "pixelcut/background-removal", body: { image_url: "jpeg:a", output_format: "rgba", sync_mode: true } })
})
it("keeps a paid cut-out it can't put on white, and doesn't hide a failed request", async () => {
  connect()
  vi.mocked(toJpeg).mockImplementationOnce(async () => "jpeg:a").mockRejectedValueOnce(Error("blocked"))
  expect(await run("white-background", { asset: asset("dress") })).toMatchObject({ asset: { src: png }, message: expect.stringMatching(/transparent/) })
  connect("k", {})
  expect(await run("white-background", { asset: asset("dress") })).toMatchObject({ asset: null, message: expect.stringMatching(/no image/) })
})
it("redraws on white as a product by itself", async () => {
  const fetch = connect()
  expect(await run("white-background", { asset: asset("dress"), choice: { method: REDRAW } })).toMatchObject({ message: undefined, asset: { kind: "dress", src: `jpeg:${png}` } })
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(fetch.mock.calls[1][0]).toBe("https://fal.run/pixelcut/background-removal")
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ image_url: png, output_format: "rgba", sync_mode: true })
  expect(sent(fetch)).toEqual({ url: "fal-ai/nano-banana/edit", body: nano("jpeg:a", "3:4") })
  expect(sent(fetch).body.prompt).toMatch(/Do not .+/)
  expect(sent(fetch).body.prompt.endsWith(` ${PRODUCT.replace("plain light backdrop", "plain white backdrop")}`)).toBe(true)
})
it("keeps a paid redraw when the cut-out after it fails", async () => {
  connect()
  vi.stubGlobal("fetch", async (url: string) => url.includes("pixelcut") ? { ok: false, status: 422, json: async () => ({ detail: "refused" }) } : { ok: true, status: 200, json: async () => ({ images: [{ url: png }] }) })
  expect(await run("white-background", { asset: asset("dress"), choice: { method: REDRAW } })).toMatchObject({ asset: { src: png }, message: "The background may not be pure white. fal.ai: refused" })
})
it.each([[1408, 768], [768, 1344], [4000, 4000], [1024, 1024], [500, 400], [8000, 100]])("fits %i by %i into one billed megapixel", (w, h) => {
  const f = fit(w, h)
  expect(f.w * f.h).toBeLessThanOrEqual(1e6)
  expect([f.w % 16, f.h % 16]).toEqual([0, 0])
  expect(f.w).toBeLessThanOrEqual(w)
})
it("prices each way of making white", () => {
  const t = tool("white-background"), cost = (method: string) => estimateStepCost(t, { note: "", choice: { method } }, true).label
  expect(t.choices![0].options.map(cost)).toEqual(["~$0.02", "~$0.06"])
})
it("needs words for your own background, and combines them with a preset", async () => {
  let fetch = connect()
  expect((await run("background-changer", { choice: { backdrop: "Describe it below" } })).message).toBe("Choose at least one change first.")
  expect(fetch).not.toHaveBeenCalled()
  await run("background-changer", { choice: { backdrop: "Describe it below" }, note: "a red room" })
  expect(sent(fetch).body.prompt).toContain("with a red room.")
  fetch = connect(); await run("background-changer", { choice: { backdrop: "Beach" }, note: "at dusk" })
  expect(sent(fetch).body.prompt).toContain("light, at dusk.")
})
it("doesn't pay to extend a picture that already has the shape", async () => {
  const fetch = connect()
  vi.mocked(pad).mockImplementationOnce(async () => { frame(1600, 900, 16 / 9); return "" })
  expect((await run("extender")).message).toMatch(/already has that shape/)
  expect(fetch).not.toHaveBeenCalled()
})
it.each([[100, 200, 1, { W: 200, H: 200, x: 50, y: 0 }], [200, 100, 1, { W: 200, H: 200, x: 0, y: 50 }], [300, 400, 16 / 9, { W: 711, H: 400, x: 206, y: 0 }]])(
  "frames %i by %i at %d without cropping", (w, h, r, out) => expect(frame(w, h, r)).toEqual(out))
it("without a key only the cut-outs have a demo", async () => {
  const fetch = connect("")
  expect(await run("background-remover", { asset: asset("dress") })).toMatchObject({ demo: true, asset: { kind: "dress", src: "cut:a" } })
  expect(await run("white-background", { asset: asset("dress"), choice: { method: REDRAW } })).toMatchObject({ demo: true, message: expect.stringMatching(/^The demo can't redraw/), asset: { kind: "dress", src: "jpeg:cut:a" } })
  for (const t of image.filter((t) => !["background-remover", "white-background"].includes(t.id))) expect((await run(t.id)).message).toMatch(/^Add your fal.ai API key/)
  expect(fetch).not.toHaveBeenCalled()
})
it("loosens only the likeness wording for drawings", () => {
  expect(DRAWN).not.toBe(GUARD)
  for (const keep of ["is an adult", "stays fully clothed", "body proportions", "Don't add text, logos or brand names"]) expect(DRAWN).toContain(keep)
})
const SKETCH = ["Design Sketch", "Minimal Outline", "Pencil Sketch"], COLOR = ["Illustration", "Color Marker", "Watercolor", "Color Block"]
const illustrate = async (choice: Record<string, string>) => { const fetch = connect(); await run("illustration", { choice }); return sent(fetch).body.prompt as string }
it.each([...SKETCH.map((s) => ["Sketch", s]), ...COLOR.map((s) => ["Color", s])])("illustrates in %s, %s, with the garment's colour only where the style has any", async (type, style) => {
  // The hidden menu keeps its own pick, which must not leak in.
  const prompt = await illustrate({ type, sketch: "Pencil Sketch", color: "Watercolor", [type.toLowerCase()]: style })
  expect(prompt.includes("its colour")).toBe(type === "Color")
  expect(prompt.includes("Use only black, white and grey.")).toBe(type === "Sketch")
  expect(prompt.includes("Do not use any colour")).toBe(type === "Sketch")
  expect(prompt.includes("Do not lighten, darken or change anyone's skin tone")).toBe(type === "Color")
  expect(prompt.includes("exactly as light or dark as in the photo")).toBe(type === "Color")
  for (const fault of ["Do not trace the photo", "Bare paper inside a garment is paper, never skin", "Do not draw a background", "eyes, nose or mouth", "add a print or texture"]) expect(prompt).toContain(fault)
})
it("shows one style menu at a time, and every style sends its own wording", async () => {
  const t = tool("illustration"), shown = (type: string) => shownChoices(t, { type }).filter((c) => c.menu).map((c) => c.options)
  expect(shown("Sketch")).toEqual([SKETCH])
  expect(shown("Color")).toEqual([COLOR])
  const prompts = new Set<string>()
  for (const sketch of SKETCH) prompts.add(await illustrate({ type: "Sketch", sketch }))
  for (const color of COLOR) prompts.add(await illustrate({ type: "Color", color }))
  expect(prompts.size).toBe(7)
})
