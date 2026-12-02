import { afterEach, expect, it, vi } from "vitest"
import type { Asset, Basis, Kind } from "../types"
vi.mock("../compose", () => ({
  toJpeg: vi.fn(async (s: string) => `jpeg:${s}`),
  loadImage: vi.fn(async (s: string) => (s.startsWith("jpeg:") ? { naturalWidth: 1536, naturalHeight: 1024 } : { naturalWidth: 3000, naturalHeight: 2000 })),
}))
vi.mock("../compose-image", async (actual) => ({
  ...(await actual<typeof import("../compose-image")>()),
  asPng: vi.fn(async (s: string) => `png:${s}`), pad: vi.fn(async (s: string, r: number) => `pad:${s}:${r.toFixed(2)}`), cutBackdrop: vi.fn(async (s: string) => `cut:${s}`),
}))
vi.mock("../compose-mask", () => ({
  toMask: vi.fn(async (s: string, w: number, h: number) => `mask:${s}:${w}x${h}`),
}))
import { estimateStepCost, parsePriceRange } from "../chat/pricing"
import { loadImage, toJpeg } from "../compose"
import { asPng, fit, frame, pad } from "../compose-image"
import { toMask } from "../compose-mask"
import { defaultChoices, GUARD, PRODUCT, runTool, shownChoices, SWATCH, type Brief } from "./contract"
import { SIZES } from "../fal"
import { DRAWN, image } from "./image"
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

const png = "data:image/png;base64,x"
const asset = (kind: Kind = "look", over: Partial<Asset> = {}): Asset =>
  ({ id: "a", kind, name: "A", src: "a", aiGenerated: false, rights: { basis: "own", confirmed: true, personConsent: true, credit: "Cr" }, ...over })
function connect(fal = "k", body: object = { image: { url: png }, images: [{ url: png }] }) {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => ({ ok: true, status: 200, json: async () => body }))
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal }) })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
const tool = (id: string) => image.find((t) => t.id === id)!
const run = (id: string, over: { asset?: Asset; note?: string; choice?: Record<string, string>; mask?: Brief["mask"] } = {}) => {
  const a = over.asset ?? asset()
  const t = tool(id)
  const mask = "mask" in over ? over.mask : t.paint ? { for: a.id, src: "m" } : undefined
  return runTool(t, { image: a }, { note: over.note ?? (t.note?.required ? "make it navy." : ""), choice: { ...defaultChoices(t), ...over.choice }, mask })
}
const sent = (fetch: ReturnType<typeof connect>, call = 0) => ({ url: fetch.mock.calls[call][0].replace("https://fal.run/", ""), body: JSON.parse(fetch.mock.calls[call][1].body) })

const gpt = (image_url: string, ratio = "auto") => ({ prompt: expect.any(String), image_urls: [image_url], image_size: SIZES[ratio] ?? "auto", quality: "high", output_format: "png", sync_mode: true })
const bria = (desired_increase: 2 | 4) => ({ image_url: "png:a", desired_increase, preserve_color: true, output_type: "jpeg", sync_mode: true })
const erase = { image_url: "jpeg:a", mask_url: "mask:m:1536x1024", model: "best_quality", mask_expansion: 15, enable_safety_checker: true }
it.each<[string, string, object, Kind]>([
  ["image-editor", "openai/gpt-image-2.6/flare/edit", gpt("jpeg:a"), "look"],
  ["extractor", "openai/gpt-image-2.6/flare/edit", gpt("jpeg:a", "3:4"), "dress"],
  ["background-remover", "pixelcut/background-removal", { image_url: "jpeg:a", output_format: "rgba", sync_mode: true }, "look"],
  ["background-changer", "openai/gpt-image-2.6/flare/edit", gpt("jpeg:a"), "look"],
  ["extender", "openai/gpt-image-2.6/flare/edit", gpt("pad:a:1.78", "16:9"), "look"],
  ["upscaler", "bria/increase-resolution", bria(2), "look"],
  ["illustration", "openai/gpt-image-2.6/flare/edit", gpt("jpeg:a"), "look"],
  ["smart-recolor", "openai/gpt-image-2.6/flare/edit", gpt("jpeg:a"), "look"],
  ["magic-eraser", "fal-ai/object-removal/mask", erase, "look"],
  ["watermark-removal", "fal-ai/object-removal/mask", erase, "look"],
])("%s makes one paid request with only documented fields", async (id, url, body, kind) => {
  const fetch = connect(), r = await run(id)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(sent(fetch)).toEqual({ url, body })
  expect(r).toMatchObject({ demo: false, asset: { kind, src: png, aiGenerated: true, derivedFrom: ["a"], rights: { basis: "generated", credit: "Cr" } } })
})
it("covers every registered tool, each in Image Editing with a price", () => {
  expect(image.map((t) => t.id)).toEqual([
    "image-editor", "extractor", "background-remover", "white-background",
    "background-changer", "extender", "upscaler", "illustration",
    "smart-recolor", "magic-eraser", "watermark-removal",
  ])
  for (const t of image) { expect(t.groups).toContain("Image Editing"); expect(t.price).toContain("$") }
})
it("keeps garments as garments", async () => {
  for (const id of ["image-editor", "background-remover", "background-changer", "extender", "upscaler", "smart-recolor", "magic-eraser", "watermark-removal"]) {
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
  expect(sent(fetch)).toEqual({ url: "openai/gpt-image-2.6/flare/edit", body: gpt("jpeg:a", "3:4") })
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
  expect(t.choices![0].options.map(cost)).toEqual(["~$0.02", "~$0.07–$0.12"])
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

const RECOLOR_COLOURS = ["Black", "Ivory", "Navy", "Sage", "Terracotta", "Butter yellow", "Cobalt", "Burgundy", "Blush", "Chocolate"]
it("smart-recolor keeps each asset kind, picks the right safety ending, and cleans punctuation notes", async () => {
  const t = tool("smart-recolor")
  expect(t.groups).toEqual(["Image Editing", "Fabric & Pattern"])
  expect(t.makes).toBe("look")
  expect(t.inputs).toEqual([{ key: "image", label: "Image", kinds: ["look", "dress", "fabric"] }])
  expect(shownChoices(t, { mode: "One colour" }).find((c) => c.id === "colour")).toMatchObject({ menu: true, options: RECOLOR_COLOURS })
  expect(shownChoices(t, { mode: "Three colourways" }).some((c) => c.id === "colour")).toBe(false)

  for (const [kind, end] of [["look", GUARD], ["dress", PRODUCT], ["fabric", SWATCH]] as const) {
    const fetch = connect()
    const r = await run("smart-recolor", { asset: asset(kind), note: "the sweater only.", choice: { mode: "One colour", colour: "Navy" } })
    const { prompt } = sent(fetch).body as { prompt: string }
    expect(r.asset?.kind).toBe(kind)
    expect(prompt.startsWith("Recolour the sweater only in this image to navy.")).toBe(true)
    expect(prompt).toContain("Do not change anything but colour. Do not leave patches of the old colour. Do not flatten the shading or texture. Do not recolour skin, hair or background.")
    expect(prompt.endsWith(` ${end}`)).toBe(true)
  }

  for (const note of ["", ".", "...", " . "]) {
    const fetch = connect()
    await run("smart-recolor", { note, choice: { mode: "One colour", colour: "Sage" } })
    expect(sent(fetch).body.prompt).toContain("Recolour the main garment or pattern in this image to sage.")
  }
})
it("smart-recolor runs three colourways with together(), keeping input kind and pricing for 3 images", async () => {
  const t = tool("smart-recolor")
  expect(estimateStepCost(t, { note: "", choice: { mode: "One colour", colour: "Black" } }, true).label).toBe("~$0.05–$0.10")
  expect(estimateStepCost(t, { note: "", choice: { mode: "Three colourways" } }, true).label).toBe("~$0.15–$0.30")

  const fetch = connect()
  const r = await run("smart-recolor", { asset: asset("fabric"), note: "...", choice: { mode: "Three colourways" } })
  expect(fetch).toHaveBeenCalledTimes(3)
  const prompts = [0, 1, 2].map((i) => sent(fetch, i).body.prompt as string)
  expect(prompts[0]).toContain("Recolour the main garment or pattern in this image to a muted, earthy colourway.")
  expect(prompts[1]).toContain("Recolour the main garment or pattern in this image to a bright, saturated colourway.")
  expect(prompts[2]).toContain("Recolour the main garment or pattern in this image to a dark, tonal colourway.")
  for (const p of prompts) expect(p.endsWith(` ${SWATCH}`)).toBe(true)
  expect([r.asset, ...(r.others ?? [])].map((a) => a?.kind)).toEqual(["fabric", "fabric", "fabric"])
})
it.each(["magic-eraser", "watermark-removal"] as const)("%s scales the mask to the sent JPEG's size (1536×1024), not the 3000×2000 original", async (id) => {
  const fetch = connect()
  await run(id, { asset: asset("look", { src: "big-3000x2000" }) })
  expect(loadImage).toHaveBeenCalledWith("jpeg:big-3000x2000")
  expect(loadImage).not.toHaveBeenCalledWith("big-3000x2000")
  expect(toMask).toHaveBeenCalledWith("m", 1536, 1024)
  expect(sent(fetch).body).toMatchObject({ image_url: "jpeg:big-3000x2000", mask_url: "mask:m:1536x1024" })
})
it("magic-eraser and watermark-removal require a fresh mask and enforce watermark-removal's basis restriction", async () => {
  expect(tool("magic-eraser").paint).toEqual({ slot: "image", label: "Brush over what to remove" })
  expect(tool("watermark-removal").paint).toEqual({ slot: "image", label: "Brush over the mark" })
  expect(estimateStepCost(tool("magic-eraser"), { note: "", choice: {} }, true).label).toBe("Up to $0.01")
  expect(estimateStepCost(tool("watermark-removal"), { note: "", choice: {} }, true).label).toBe("Up to $0.01")

  for (const id of ["magic-eraser", "watermark-removal"]) {
    const fetch = connect()
    expect((await run(id, { mask: undefined })).message).toBe("Brush over what to remove first.")
    expect((await run(id, { mask: { for: "other", src: "m" } })).message).toBe("Brush over what to remove first.")
    expect(fetch).not.toHaveBeenCalled()
  }

  for (const basis of ["licensed", "web", "public-domain"] as Basis[]) {
    const fetch = connect()
    const r = await run("watermark-removal", { asset: asset("look", { rights: { basis, confirmed: true, personConsent: true, license: "L" } }) })
    expect(r.asset).toBeNull()
    expect(r.message).toMatch(/only works on/)
    expect(fetch).not.toHaveBeenCalled()
  }
  for (const basis of ["own", "generated"] as Basis[]) {
    const fetch = connect()
    const r = await run("watermark-removal", { asset: asset("look", { rights: { basis, confirmed: true, personConsent: true } }) })
    expect(r.asset).not.toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
  }
  for (const basis of ["licensed", "web"] as Basis[]) {
    const fetch = connect()
    const r = await run("magic-eraser", { asset: asset("look", { rights: { basis, confirmed: true, personConsent: true, license: "L" } }) })
    expect(r.asset).not.toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
  }
})
it("upscaler offers Sharpen, 2× (initial), and 4× with 4096 px input caps and per-mode pricing", async () => {
  const t = tool("upscaler")
  expect(t.choices).toEqual([{ id: "size", label: "Size", options: ["Sharpen", "2×", "4×"], initial: "2×" }])
  expect(parsePriceRange(t.price)).toEqual({ min: 0.01, max: 0.04, upperBoundOnly: false, hasVectorizingFee: false })
  expect(estimateStepCost(t, { note: "", choice: { size: "Sharpen" } }, true).label).toBe("Up to $0.01")
  expect(estimateStepCost(t, { note: "", choice: { size: "2×" } }, true).label).toBe("~$0.04")
  expect(estimateStepCost(t, { note: "", choice: { size: "4×" } }, true).label).toBe("~$0.04")

  let fetch = connect()
  await run("upscaler", { choice: { size: "2×" } })
  expect(asPng).toHaveBeenCalledWith("a", 2048)
  expect(sent(fetch)).toEqual({ url: "bria/increase-resolution", body: bria(2) })

  vi.clearAllMocks()
  fetch = connect()
  await run("upscaler", { choice: { size: "4×" } })
  expect(asPng).toHaveBeenCalledWith("a", 1024)
  expect(sent(fetch)).toEqual({ url: "bria/increase-resolution", body: bria(4) })

  vi.clearAllMocks()
  fetch = connect()
  await run("upscaler", { choice: { size: "Sharpen" } })
  expect(asPng).toHaveBeenCalledWith("a")
  expect(sent(fetch)).toEqual({ url: "fal-ai/recraft/upscale/crisp", body: { image_url: "png:a", sync_mode: true, enable_safety_checker: true } })
})
