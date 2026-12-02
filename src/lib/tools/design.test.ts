import { afterEach, expect, it, vi } from "vitest"
import type { Asset, Kind } from "../types"
vi.mock("../compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`) }))
import { SIZES } from "../fal"
import { design } from "./design"
import { defaultChoices, PRODUCT, runTool, type Tool } from "./index"

const GPT = "https://fal.run/openai/gpt-image-2.6/flare"
const png = "data:image/png;base64,x"
const ok = { ok: true, status: 200, json: async () => ({ images: [{ url: png }] }) }
const bad = { ok: false, status: 422, json: async () => ({ detail: [{ msg: "refused" }] }) }
afterEach(() => vi.unstubAllGlobals())

function stub(...replies: (typeof ok | typeof bad)[]) {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => replies.shift() ?? ok)
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"id:secret"}' })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
const tool = (id: string) => design.find((t) => t.id === id)!
const asset = (id: string, kind: Kind = "dress", over: Partial<Asset> = {}): Asset =>
  ({ id, kind, name: id, src: id, aiGenerated: false, rights: { basis: "own", confirmed: true, personConsent: true, credit: `by ${id}` }, ...over })
const all = (t: Tool) => Object.fromEntries(t.inputs.map((s) => [s.key, asset(s.key, s.kinds[0])]))
const brief = (t: Tool, choice: Record<string, string> = {}, note = t.note?.required ? "a coat" : "") => ({ note, choice: { ...defaultChoices(t), ...choice } })
const sent = (fetch: ReturnType<typeof stub>) => fetch.mock.calls.map(([url, init]) => ({ url, body: JSON.parse(init.body) }))
async function go(id: string, choice: Record<string, string> = {}, note?: string, picked = all(tool(id))) {
  const fetch = stub(), t = tool(id), b = brief(t, choice, note)
  return { out: await runTool(t, picked, b), calls: sent(fetch), count: t.count?.(b) ?? 1 }
}

it("registers the eight tools, all making garments", () => {
  expect(design.map((t) => t.id)).toEqual(["text-to-image", "collage", "style-fusion", "style-extension", "redesign", "silhouette", "back-view", "matching-set"])
  for (const t of design) expect(t).toMatchObject({ groups: ["Garment Design"], makes: "dress", price: expect.stringContaining("$") })
})

it.each<[string, Record<string, string>, number, string, object]>([
  ["text-to-image", {}, 1, `${GPT}/text-to-image`, {}],
  ["text-to-image", { count: "4" }, 4, `${GPT}/text-to-image`, {}],
  ["style-extension", {}, 2, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
  ["style-extension", { count: "4" }, 4, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
  ["redesign", { collar: "Halter" }, 1, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
  ["silhouette", { shape: "Cocoon" }, 1, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
  ["back-view", {}, 1, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
  ["matching-set", {}, 4, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
  ["matching-set", { piece: "Jacket" }, 1, `${GPT}/edit`, { image_urls: ["jpeg:dress"] }],
])("%s %o sends %i requests with only documented fields", async (id, choice, n, url, images) => {
  const { out, calls, count } = await go(id, choice)
  expect(count).toBe(n)
  expect(calls).toHaveLength(n)
  for (const c of calls) {
    expect(c.url).toBe(url)
    expect(c.body).toEqual({ prompt: expect.any(String), image_size: SIZES["3:4"], quality: "high", sync_mode: true, output_format: "png", ...images })
  }
  expect(out.message).toBeUndefined()
  expect(out.others).toHaveLength(n - 1)
  const from = tool(id).inputs.map((s) => s.key)
  for (const a of [out.asset!, ...out.others!]) expect(a).toMatchObject({ kind: "dress", src: png, aiGenerated: true, derivedFrom: from })
})

it.each<[string, string[]]>([
  ["collage", ["base", "inspiration", "inspiration2"]],
  ["collage", ["base", "inspiration"]],
  ["style-fusion", ["content", "style"]],
])("%s sends %o to the image editor in order", async (id, keys) => {
  const picked = Object.fromEntries([...keys].reverse().map((k) => [k, asset(k)]))
  const { out, calls, count } = await go(id, {}, undefined, picked)
  expect(count).toBe(1)
  expect(calls).toEqual([{ url: `${GPT}/edit`, body: { prompt: expect.stringMatching(/^Image 1 is /), image_urls: keys.map((k) => `jpeg:${k}`), image_size: SIZES["3:4"], quality: "high", output_format: "png", sync_mode: true } }])
  expect(out).toMatchObject({ demo: false, asset: { kind: "dress", src: png, derivedFrom: keys, rights: { basis: "generated", credit: keys.map((k) => `by ${k}`).join(", ") } } })
})

it.each(design.map((t) => [t.id]))("%s ends every prompt as a garment by itself", async (id) => {
  const { calls } = await go(id, id === "redesign" ? { length: "Mini" } : {}, "with pockets")
  expect(calls.length).toBeGreaterThan(0)
  const ending = id === "back-view" ? PRODUCT.replace("the garment", "the back of the garment") : PRODUCT
  for (const c of calls) expect(c.body.prompt.endsWith(` ${ending}`)).toBe(true)
  if (id === "back-view") expect(calls[0].body.prompt).toContain("photo of the back of the garment by itself")
  if (tool(id).note) for (const c of calls) expect(c.body.prompt).toContain("with pockets")
})

it("gives each image of a set its own prompt", async () => {
  for (const [id, choice] of [["style-extension", { count: "4" }], ["matching-set", {}]] as const)
    expect(new Set((await go(id, choice)).calls.map((c) => c.body.prompt)).size).toBe(4)
})
it.each(["style-fusion", "silhouette"])("%s words every choice differently", async (id) => {
  const { id: key, options } = tool(id).choices![0], prompts = new Set<string>()
  for (const o of options) prompts.add((await go(id, { [key]: o })).calls[0].body.prompt)
  expect(prompts.size).toBe(options.length)
  expect([...prompts].join()).not.toContain("undefined")
})

it("redesign sends nothing when everything is kept", async () => {
  const { out, calls } = await go("redesign", {}, "  ")
  expect(out).toEqual({ asset: null, demo: false, message: "Choose at least one change first." })
  expect(calls).toEqual([])
})
it("redesign names only the parts that change", async () => {
  expect((await go("redesign", { sleeves: "Puff", length: "Midi" }, "add pockets")).calls[0].body.prompt).toContain("only these changes: sleeves: puff; length: midi; add pockets.")
  expect((await go("redesign", {}, "add pockets")).calls[0].body.prompt).toContain("only these changes: add pockets.")
})
it("text-to-image needs a description", async () => {
  const { out, calls } = await go("text-to-image", {}, " ")
  expect(out.message).toBe("Fill in “Describe the garment” first.")
  expect(calls).toEqual([])
})

it.each(design.flatMap((t) => t.inputs.map((s) => [t.id, s.key])))("%s sends nothing when %s is blocked", async (id, key) => {
  const t = tool(id), picked = { ...all(t), [key]: asset("x", "dress", { name: "Bad", rights: { basis: "web", confirmed: false } }) }
  const { out, calls } = await go(id, { collar: "V-neck" }, "note", picked)
  expect(out).toMatchObject({ asset: null, message: expect.stringMatching(/^Bad: /) })
  expect(calls).toEqual([])
})
it("keeps what worked in a set, and explains a failed blend", async () => {
  const t = tool("matching-set")
  stub(ok, bad)
  expect(await runTool(t, all(t), brief(t))).toMatchObject({ asset: { name: "dress · skirt" }, others: [{ name: "dress · jacket" }, { name: "dress · top" }], message: "Made 3 of 4 images. fal.ai: refused" })
  const c = tool("collage")
  stub(bad)
  expect(await runTool(c, all(c), brief(c))).toEqual({ asset: null, demo: false, message: "fal.ai: refused" })
})
it.each(design.map((t) => [t.id]))("%s asks for a key and sends nothing without one", async (id) => {
  const t = tool(id), fetch = stub()
  vi.stubGlobal("localStorage", { getItem: () => "{}" })
  expect((await runTool(t, all(t), brief(t, { collar: "V-neck" }))).message).toBe(`Add your fal.ai API key in Settings to use ${t.name}.`)
  expect(fetch).not.toHaveBeenCalled()
})
