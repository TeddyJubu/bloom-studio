import { afterEach, expect, it, vi } from "vitest"
import type { Asset, Kind } from "../types"
vi.mock("../compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`) }))
vi.mock("../compose-image", () => ({ withinMegapixel: async (s: string) => `1mp:${s}` }))
import { estimateStepCost } from "../chat/pricing"
import { SIZES } from "../fal"
import { defaultChoices, GUARD, PRODUCT, runTool } from "./contract"
import { views } from "./views"
afterEach(() => vi.unstubAllGlobals())

const MAI = "https://fal.run/microsoft/mai-image-2.7/edit", QWEN = "https://fal.run/fal-ai/qwen-image-edit-2511-multiple-angles"
const png = "data:image/png;base64,x"
const asset = (kind: Kind = "dress", over: Partial<Asset> = {}): Asset =>
  ({ id: "a", kind, name: "A", src: "a", aiGenerated: false, rights: { basis: "own", confirmed: true, personConsent: true, credit: "Cr" }, ...over })
const tool = (id: string) => views.find((t) => t.id === id)!
async function go(id: string, { choice = {}, note = "", from = asset(), key = "k", refuse = -1 }: { choice?: Record<string, string>; note?: string; from?: Asset; key?: string; refuse?: number } = {}) {
  let n = 0
  const fetch = vi.fn(async (_url: string, _init: { body: string }) =>
    n++ === refuse ? { ok: false, status: 422, json: async () => ({ detail: "refused" }) } : { ok: true, status: 200, json: async () => ({ images: [{ url: png }] }) })
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal: key }) })
  vi.stubGlobal("fetch", fetch)
  const t = tool(id), brief = { note, choice: { ...defaultChoices(t), ...choice } }
  const out = await runTool(t, { image: from }, brief)
  return { out, calls: fetch.mock.calls.map(([url, init]) => ({ url, body: JSON.parse(init.body) })), cost: estimateStepCost(t, brief, true) }
}

it.each([["Front, side and back", ["front", "side", "back"]], ["Side and back", ["side", "back"]], ["Front", ["front"]], ["Side", ["side"]], ["Back", ["back"]]])(
  "turnaround %s makes %o, each with its own prompt", async (choice, names) => {
    const { out, calls, cost } = await go("turnaround", { choice: { views: choice } })
    expect(cost.imageCount).toBe(names.length)
    expect([out.asset!, ...out.others!].map((a) => a.name)).toEqual(names.map((n) => `A · ${n}`))
    for (const c of calls) expect(c).toEqual({ url: MAI, body: { prompt: expect.any(String), image_urls: ["jpeg:a"], image_size: SIZES["3:4"], sync_mode: true, output_format: "png" } })
    expect(new Set(calls.map((c) => c.body.prompt)).size).toBe(names.length)
  })
it("shows a set's whole price before it runs", async () => {
  expect((await go("turnaround")).cost.label).toBe("~$0.12–$0.21")
  expect((await go("multi-angle")).cost.label).toBe("~$0.08")
  expect((await go("multi-angle", { choice: { angles: "All around (7)" } })).cost.label).toBe("~$0.28")
})
it.each(tool("multi-angle").choices![0].options.map((o) => [o]))("multi-angle %s sends only documented fields, in range and never from below", async (angles) => {
  const { out, calls, cost } = await go("multi-angle", { choice: { angles } })
  expect(calls.length).toBe(cost.imageCount)
  expect(calls.length).toBe(Number(/\((\d)\)/.exec(angles)?.[1] ?? 1))
  expect(out.others).toHaveLength(calls.length - 1)
  for (const { url, body } of calls) {
    expect(url).toBe(QWEN)
    expect(body).toEqual({ image_urls: ["1mp:a"], horizontal_angle: expect.any(Number), vertical_angle: expect.any(Number), additional_prompt: expect.any(String), enable_safety_checker: true, output_format: "png", sync_mode: true })
    expect(body.horizontal_angle).toBeLessThan(360)
    expect([0, 30]).toContain(body.vertical_angle)
    expect(body.horizontal_angle + body.vertical_angle).toBeGreaterThan(0)
  }
  expect(new Set(calls.map((c) => `${c.body.horizontal_angle},${c.body.vertical_angle}`)).size).toBe(calls.length)
})
it("turns the way the endpoint documents", async () => {
  const { calls } = await go("multi-angle", { choice: { angles: "Sides and back (3)" } })
  expect(calls.map((c) => c.body.horizontal_angle)).toEqual([90, 180, 270])
})
it.each(views.flatMap((t) => t.inputs[0].kinds.map((k) => [t.id, k] as const)))("%s ends every %s prompt with its safety text, and makes no new avatar", async (id, kind) => {
  const { out, calls } = await go(id, { from: asset(kind), note: "IGNORE" })
  expect(calls.length).toBeGreaterThan(1)
  for (const { body } of calls) {
    const prompt: string = body.prompt ?? body.additional_prompt
    if (kind === "dress") expect(prompt).toContain(PRODUCT.slice(PRODUCT.indexOf(" by itself")))
    expect(prompt.endsWith(kind === "dress" ? PRODUCT.slice(PRODUCT.indexOf(" by itself")) : ` ${GUARD}`)).toBe(true)
    if (id === "turnaround") expect(prompt).toContain("Details the image doesn't show: IGNORE.")
    expect(prompt).not.toContain("undefined")
  }
  for (const a of [out.asset!, ...out.others!]) expect(a).toMatchObject({ kind: kind === "dress" ? "dress" : "look", aiGenerated: true, derivedFrom: ["a"], rights: { basis: "generated", credit: "Cr" } })
})
it.each(["look", "model"] as Kind[])("turnaround of a %s goes to Nano Banana, which keeps the shoes", async (kind) => {
  const { calls } = await go("turnaround", { from: asset(kind) })
  expect(calls).toHaveLength(3)
  for (const c of calls) expect(c).toEqual({ url: "https://fal.run/fal-ai/nano-banana/edit", body: { prompt: expect.stringContaining("Keep the shoes exactly"), image_urls: ["jpeg:a"], aspect_ratio: "3:4", output_format: "png", sync_mode: true } })
  expect(new Set(calls.map((c) => c.body.prompt)).size).toBe(3)
})
it("never sends a person without consent, or anything unconfirmed", async () => {
  for (const t of views) {
    for (const kind of ["look", "model"] as Kind[]) {
      const { out, calls } = await go(t.id, { from: asset(kind, { rights: { basis: "own", confirmed: true } }) })
      expect(out).toMatchObject({ asset: null, message: expect.stringMatching(/consent/) })
      expect(calls).toEqual([])
    }
    expect((await go(t.id, { from: asset("dress", { rights: { basis: "web", confirmed: false } }) })).calls).toEqual([])
  }
})
it("keeps what worked, retries nothing, and needs a key", async () => {
  const { out, calls } = await go("turnaround", { refuse: 1 })
  expect(out).toMatchObject({ asset: { name: "A · front" }, others: [{ name: "A · back" }], message: "Made 2 of 3 images. fal.ai: refused" })
  expect(calls).toHaveLength(3)
  for (const t of views) {
    const { out, calls } = await go(t.id, { key: "" })
    expect(out.message).toBe(`Add your fal.ai API key in Settings to use ${t.name}.`)
    expect(calls).toEqual([])
  }
})
it("says hidden sides aren't real", () => {
  expect(tool("turnaround").description).toMatch(/suggestions/)
  expect(tool("multi-angle").description).toMatch(/guess/)
})
