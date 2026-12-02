import { afterEach, expect, it, vi } from "vitest"
import type { Asset, Basis } from "../types"
import { ending, firstDisallowed, GUARD, PRODUCT, runTool, sentence, SWATCH, TOOLBOX, together, type Tool } from "./index"
afterEach(() => vi.unstubAllGlobals())
const asset = (over: Partial<Asset> = {}): Asset => ({ id: "a", kind: "dress", name: "A", src: "a", aiGenerated: false, rights: { basis: "own", confirmed: true }, ...over })
const out = { asset: asset(), demo: false }
const tool = (over: Partial<Tool> = {}): Tool => ({ id: "t", name: "T", description: "", groups: [], inputs: [{ key: "g", label: "Design", kinds: ["dress"] }], makes: "dress", runLabel: "Run", price: "", make: vi.fn(async () => out), ...over })
const key = (fal: string) => vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal }) })
const brief = { note: "", choice: {} }
it("checks rights before anything else, optional images included", async () => {
  key("k")
  const t = tool({ inputs: [{ key: "g", label: "Design", kinds: ["dress"] }, { key: "x", label: "More", kinds: ["look"], optional: true }] })
  const r = await runTool(t, { g: asset(), x: asset({ kind: "look", name: "Bad" }) }, brief)
  expect(r.message).toMatch(/^Bad: /)
  expect(t.make).not.toHaveBeenCalled()
})
it.each<[string, Partial<Tool>, string]>([
  ["a missing image", { inputs: [{ key: "z", label: "Fabric", kinds: ["fabric"] }] }, "Pick an image for fabric."],
  ["a missing note", { note: { label: "Edit", placeholder: "", required: true } }, "Fill in “Edit” first."],
  ["nothing to do", { count: () => 0 }, "Choose at least one change first."],
])("doesn't spend money on %s", async (_n, over, message) => {
  key("k")
  const t = tool(over)
  expect(await runTool(t, { g: asset() }, brief)).toEqual({ asset: null, demo: false, message })
  expect(t.make).not.toHaveBeenCalled()
})
it("without a key uses the demo, or says what is needed", async () => {
  key("")
  const demo = vi.fn(async () => ({ ...out, demo: true })), t = tool({ demo })
  expect((await runTool(t, { g: asset() }, brief)).demo).toBe(true)
  expect(t.make).not.toHaveBeenCalled()
  expect((await runTool(tool(), { g: asset() }, brief)).message).toBe("Add your fal.ai API key in Settings to use T.")
})
it.each([
  [true, "", true],
  [false, "key", false],
] as const)("stops when the fal.ai connection changes from %s", async (expectedConnected, currentKey, expectedDemo) => {
  key(currentKey)
  const make = vi.fn(async () => out)
  const demo = vi.fn(async () => ({ ...out, demo: true }))
  const t = tool({ make, demo })
  expect(await runTool(t, { g: asset() }, brief, expectedConnected)).toEqual({
    asset: null,
    demo: expectedDemo,
    message: "The fal.ai connection changed. Review the new estimate before running again.",
  })
  expect(make).not.toHaveBeenCalled()
  expect(demo).not.toHaveBeenCalled()
})
it("shows a failure and keeps partial sets", async () => {
  key("k")
  expect((await runTool(tool({ make: async () => { throw Error("boom") } }), { g: asset() }, brief)).message).toBe("boom")
  expect(await together([async () => asset(), async () => { throw Error("no") }])).toMatchObject({ asset: { id: "a" }, message: "Made 1 of 2 images. no" })
})
it("has unique ids, and unique slot keys in each tool", () => {
  const ids = TOOLBOX.map((t) => t.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const t of TOOLBOX) expect(new Set(t.inputs.map((s) => s.key)).size).toBe(t.inputs.length)
})
it("never runs more than two paid jobs at once, and keeps their order", async () => {
  let now = 0, most = 0
  const job = (id: string, ms: number) => async () => {
    most = Math.max(most, ++now)
    await new Promise((r) => setTimeout(r, ms))
    now--
    return asset({ id })
  }
  const r = await together([job("1", 12), job("2", 2), job("3", 2), job("4", 2)])
  expect(most).toBe(2)
  expect([r.asset, ...r.others!].map((a) => a!.id)).toEqual(["1", "2", "3", "4"])
})
const pic = (basis: Basis, id = "a"): Asset => asset({ id, kind: "look", name: "Pic", rights: { basis, confirmed: true, personConsent: true, license: "L" } })
const imageTool = (over: Partial<Tool> = {}) => tool({ inputs: [{ key: "image", label: "Image", kinds: ["look"] }], makes: "look", ...over })
it("only: refuses a basis that isn't listed, before any call", async () => {
  key("k")
  const t = imageTool({ only: ["own", "generated"] })
  const r = await runTool(t, { image: pic("licensed") }, brief)
  expect(r.message).toBe("T only works on your own image and made in the studio. Pic is licensed.")
  expect(t.make).not.toHaveBeenCalled()
  await runTool(t, { image: pic("own") }, brief)
  expect(t.make).toHaveBeenCalledTimes(1)
})
it("paint: needs a mask made on this same image", async () => {
  key("k")
  const t = imageTool({ paint: { slot: "image", label: "Brush over it" } })
  const stopped = "Brush over what to remove first."
  expect((await runTool(t, { image: pic("own") }, brief)).message).toBe(stopped)
  expect((await runTool(t, { image: pic("own", "b") }, { ...brief, mask: { for: "a", src: "m" } })).message).toBe(stopped)
  expect(t.make).not.toHaveBeenCalled()
  await runTool(t, { image: pic("own") }, { ...brief, mask: { for: "a", src: "m" } })
  expect(t.make).toHaveBeenCalledTimes(1)
})
it("firstDisallowed checks tool.only against input rights bases", () => {
  const onlyOwn = imageTool({ only: ["own", "generated"] })
  const anyBasis = imageTool()
  const okOwn = pic("own", "ok1")
  const okGen = pic("generated", "ok2")
  const badLic = pic("licensed", "bad1")
  const badWeb = pic("web", "bad2")
  const badPd = pic("public-domain", "bad3")

  expect(firstDisallowed(anyBasis, [badLic, badWeb, badPd])).toBeNull()
  expect(firstDisallowed(onlyOwn, [okOwn, okGen])).toBeNull()
  expect(firstDisallowed(onlyOwn, [okOwn, badLic])).toEqual({
    asset: badLic,
    reason: "T only works on your own image and made in the studio. Pic is licensed.",
  })
  expect(firstDisallowed(onlyOwn, [badWeb])?.reason).toBe(
    "T only works on your own image and made in the studio. Pic is from the web.",
  )
  expect(firstDisallowed(onlyOwn, [badPd])?.reason).toBe(
    "T only works on your own image and made in the studio. Pic is public domain.",
  )
})
it("sentence trims outer whitespace and trailing dots/spaces", () => {
  expect(sentence("  blue cornflowers... ")).toBe("blue cornflowers")
  expect(sentence(" . . ")).toBe("")
})
it("ending picks the right safety text", () => {
  expect(ending("fabric")).toBe(SWATCH); expect(ending("dress")).toBe(PRODUCT); expect(ending("look")).toBe(GUARD)
})
