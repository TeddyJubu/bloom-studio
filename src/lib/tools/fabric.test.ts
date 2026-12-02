import { afterEach, expect, it, vi } from "vitest"
import { LIBRARY } from "../data"
import type { Asset } from "../types"
vi.mock("../compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`), toPng: vi.fn(() => "data:demo"), PixelsBlocked: class extends Error {} }))
vi.mock("../compose-fabric", () => ({ clothe: vi.fn(async () => ({})) }))
import { SIZES } from "../fal"
import { clothe } from "../compose-fabric"
import { defaultChoices, PRODUCT, runTool, SWATCH, type Brief, type Picked } from "./contract"
import { fabric as tools } from "./fabric"
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })
const get = (id: string) => LIBRARY.find((a) => a.id === id)!
const tool = (id: string) => tools.find((t) => t.id === id)!
const run = (id: string, picked: Picked = {}, over: Partial<Brief> = {}) => runTool(tool(id), picked, { note: "", choice: defaultChoices(tool(id)), ...over })
const connect = (fal = "id:secret") => {
  const fetch = vi.fn(async (_url: string, _init: { headers: Record<string, string>; body: string }) => ({ ok: true, status: 200, json: async () => ({ images: [{ url: "data:image/png;base64,x" }] }) }))
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal }) })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
const sent = (fetch: ReturnType<typeof connect>) => {
  expect(fetch).toHaveBeenCalledTimes(1)
  return { url: fetch.mock.calls[0][0], body: JSON.parse(fetch.mock.calls[0][1].body) }
}
const sketch = get("sketch-wrap"), floral = get("fabric-floral"), denim = get("fabric-denim"), slip = get("dress-slip")
const bad = (a: Asset): Asset => ({ ...a, name: "Bad", rights: { basis: "web", confirmed: false } })
const pairs: [string, Picked, string][] = [
  ["sketch-print", { print: floral, sketch }, "3:4"],
  ["sketch-fabric", { fabric: floral, sketch }, "3:4"],
  ["fabric-swap", { fabric: floral, garment: slip }, "3:4"],
]

it.each(pairs)("%s sends the garment, then the fabric, and only documented fields", async (id, picked, aspect_ratio) => {
  const fetch = connect()
  const first = picked.sketch ?? picked.garment
  const r = await run(id, picked)
  const { url, body } = sent(fetch)
  const mai = id !== "sketch-print"
  expect(url).toBe(mai ? "https://fal.run/microsoft/mai-image-2.7/edit" : "https://fal.run/fal-ai/nano-banana/edit")
  expect(body).toEqual({ prompt: expect.any(String), image_urls: [`jpeg:${first.src}`, `jpeg:${floral.src}`], ...(mai ? { image_size: SIZES[aspect_ratio] } : { aspect_ratio }), output_format: "png", sync_mode: true })
  expect(body.prompt.endsWith(` ${PRODUCT}`)).toBe(true)
  expect(r).toMatchObject({ demo: false, asset: { kind: "dress", name: `${first.name} in Poppy floral`, src: "data:image/png;base64,x", derivedFrom: [first.id, floral.id], rights: { basis: "generated" } } })
})
it.each(pairs)("%s sends nothing when either image is blocked", async (id, picked) => {
  for (const key of Object.keys(picked))
    for (const live of ["id:secret", ""]) {
      const fetch = connect(live)
      expect((await run(id, { ...picked, [key]: bad(picked[key]) })).message).toMatch(/^Bad: /)
      expect(fetch).not.toHaveBeenCalled()
    }
  expect(clothe).not.toHaveBeenCalled()
})
it.each([
  ["sketch-print", "scale", { Small: "small, with many", Medium: "medium, with several", Large: "large, with only" }],
  ["sketch-print", "position", { "All over": "Cover the whole garment", "Centre front": "at the centre front", "Hem border": "along the hem" }],
  ["sketch-fabric", "weight", { Light: "lightweight", Medium: "mid-weight", Heavy: "heavy" }],
])("%s puts %s in the prompt", async (id, choice, words) => {
  expect(tool(id).choices!.find((c) => c.id === choice)!.options).toEqual(Object.keys(words))
  for (const [option, text] of Object.entries(words)) {
    const fetch = connect()
    await run(id, pairs.find((p) => p[0] === id)![1], { choice: { ...defaultChoices(tool(id)), [choice]: option } })
    expect(sent(fetch).body.prompt).toContain(text)
  }
})
it("makes a pattern that feeds the other tools", async () => {
  const fetch = connect()
  const r = await run("pattern-maker", {}, { note: " blue cornflowers " })
  const { url, body } = sent(fetch)
  expect(url).toBe("https://fal.run/fal-ai/z-image/turbo/tiling/lora")
  expect(body).toEqual({ prompt: expect.stringContaining("blue cornflowers"), image_size: "square_hd", tiling_mode: "both", output_format: "png", sync_mode: true, enable_safety_checker: true })
  expect(r.asset).toMatchObject({ kind: "fabric", name: "blue cornflowers", derivedFrom: [] })
  expect((await run("fabric-swap", { garment: slip, fabric: r.asset! })).asset?.kind).toBe("dress")
})
it("needs words, and has no demo, for a pattern", async () => {
  const fetch = connect()
  expect((await run("pattern-maker")).message).toBe("Fill in “Pattern” first.")
  expect((await run("pattern-maker", {}, { note: "..." })).message).toBe("Fill in “Pattern” first.")
  expect((await run("pattern-maker", {}, { note: " . . " })).message).toBe("Fill in “Pattern” first.")
  expect(fetch).not.toHaveBeenCalled()
  connect("")
  expect((await run("pattern-maker", {}, { note: "dots" })).message).toBe("Add your fal.ai API key in Settings to use Seamless Pattern Maker.")
})
it("upgrades pattern-maker with an optional motif input via ideogram/v4/tiling", async () => {
  const t = tool("pattern-maker")
  expect(t.inputs).toEqual([{ key: "motif", label: "Motifs", kinds: ["fabric", "look", "dress"], optional: true }])
  expect(t.price).toBe("About $0.03 from words, $0.04 from an image")
  expect(t.description).toContain("or your motifs")

  const motif: Asset = { id: "a", kind: "fabric", name: "Motif", src: "a", aiGenerated: false, rights: { basis: "own", confirmed: true, credit: "Cr" } }
  const fetch = connect()
  const r = await run("pattern-maker", { motif }, { note: "blue cornflowers" })
  const { url, body } = sent(fetch)
  expect(url).toBe("https://fal.run/ideogram/v4/tiling")
  expect(body).toEqual({
    prompt: expect.stringContaining("Do not"),
    image_url: "jpeg:a",
    strength: 0.85,
    tiling_mode: "both",
    image_size: "square_hd",
    expansion_model: "None",
    output_format: "png",
    sync_mode: true,
    enable_safety_checker: true,
  })
  expect(body.prompt).toContain("blue cornflowers")
  expect(body.prompt.endsWith(` ${SWATCH}`)).toBe(true)
  expect(r).toMatchObject({ demo: false, asset: { kind: "fabric", name: "blue cornflowers", derivedFrom: ["a"], rights: { basis: "generated", credit: "Cr" } } })

  const blocked = connect()
  expect((await run("pattern-maker", { motif: bad(motif) }, { note: "dots" })).message).toMatch(/^Bad: /)
  expect(blocked).not.toHaveBeenCalled()

  const punct = connect()
  const punctResult = await run("pattern-maker", { motif }, { note: "..." })
  expect(sent(punct).body.prompt).toContain("from the motifs in this image. Arrange")
  expect(punctResult.asset?.name).toBe("Motif · pattern")
})
it("swaps only garments shown by themselves", () => expect(tool("fabric-swap").inputs[0].kinds).toEqual(["dress"]))

it("without a key, re-clothes the garment", async () => {
  const fetch = connect("")
  expect(await run("fabric-swap", { garment: slip, fabric: denim })).toMatchObject({ demo: true, asset: { kind: "dress", src: "data:demo", derivedFrom: ["dress-slip", "fabric-denim"] } })
  expect(clothe).toHaveBeenCalledWith(slip.src, denim.src)
  expect(fetch).not.toHaveBeenCalled()
})
it("without a key, uses a sample sketch's garment and says what it ignores", async () => {
  connect("")
  const r = await run("sketch-print", { sketch, print: floral }, { choice: { scale: "Small", position: "Hem border" } })
  expect(r).toMatchObject({ demo: true, asset: { derivedFrom: ["sketch-wrap", "fabric-floral"] }, message: "The demo tiles the print all over. A connected model places it at “Hem border”." })
  expect(clothe).toHaveBeenLastCalledWith("fashion/dress-wrap.png", floral.src, 90)
  expect((await run("sketch-fabric", { sketch, fabric: denim })).message).toContain("ignores its weight")
})
it.each(["sketch-print", "sketch-fabric"])("%s without a key asks for one on other sketches", async (id) => {
  connect("")
  const r = await run(id, { sketch: { ...sketch, demoKey: undefined }, print: floral, fabric: floral })
  expect(r).toMatchObject({ asset: null, demo: true, message: expect.stringContaining("Add your fal.ai API key in Settings") })
  expect(clothe).not.toHaveBeenCalled()
})
it("ships swatches and looks the tools accept", () => {
  expect(LIBRARY.filter((a) => a.kind === "fabric").map((a) => a.id)).toEqual(["fabric-floral", "fabric-gingham", "fabric-tweed", "fabric-denim"])
  expect(get("look-ava-slip")).toMatchObject({ kind: "look", derivedFrom: ["dress-slip", "model-ava"], aiGenerated: true })
  expect(get("look-zara-wrap")).toMatchObject({ kind: "look", derivedFrom: ["dress-wrap", "model-zara"], aiGenerated: true })
})

const actual = () => vi.importActual<typeof import("../compose-fabric")>("../compose-fabric")
const photo = (w: number, h: number, at: (x: number, y: number) => number[]) =>
  Uint8ClampedArray.from(Array.from({ length: w * h }, (_, i) => [...at(i % w, Math.floor(i / w)), 255]).flat())
it("keeps a pastel garment solid and clears its backdrop and shadow", async () => {
  const { lift } = await actual()
  const inside = (x: number, y: number) => x >= 30 && x < 70 && y >= 20 && y < 90
  const data = photo(100, 120, (x, y) => inside(x, y) ? [195, 170, 215] : y > 95 && x > 30 && x < 70 ? [200, 200, 197] : [240, 240, 236])
  expect(lift(data, 100, 120)).toEqual({ x: 30, y: 20, w: 40, h: 70 })
  expect([data[(50 * 100 + 50) * 4 + 3], data[(100 * 100 + 50) * 4 + 3], data[3]]).toEqual([255, 0, 0])
})
it("refuses photos it can't cut out", async () => {
  const { lift } = await actual()
  expect(() => lift(photo(60, 60, () => [240, 240, 236]), 60, 60)).toThrow("couldn't tell")
  expect(() => lift(photo(60, 60, (x, y) => [[255, 0, 0], [0, 0, 255]][(x + y) % 2]), 60, 60)).toThrow("plain backdrop")
})
it("keeps folds: darker garment pixels make darker cloth", async () => {
  const { weave } = await actual()
  const g = Uint8ClampedArray.from([60, 60, 60, 255, 120, 120, 120, 255]), c = Uint8ClampedArray.from([200, 100, 50, 255, 200, 100, 50, 255])
  weave(g, c)
  expect(g[0]).toBeLessThan(g[4])
  expect([g[3], g[7]]).toEqual([255, 255])
  expect(g[0] / g[1]).toBeCloseTo(2, 1)
})
