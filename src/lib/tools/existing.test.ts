import { afterEach, beforeEach, expect, it, vi } from "vitest"
vi.mock("../provider", () => ({ provider: Object.fromEntries(["tryOn", "campaign", "catalogShot", "dressToSketch", "cleanSketch", "sketchToDress"].map((m) => [m, vi.fn(async () => ({ asset: null, demo: true }))])) }))
import { DEFAULT_SHOT, FRAMINGS, LIBRARY, POSES, SCENES } from "../data"
import { provider } from "../provider"
import type { Shot } from "../types"
import { defaultChoices, runTool, type Brief, type Picked } from "./contract"
import { existing, shotFrom } from "./existing"

const tool = (id: string) => existing.find((t) => t.id === id)!
const get = (id: string) => LIBRARY.find((a) => a.id === id)!
const dress = get("dress-slip"), model = get("model-ava"), sketch = get("sketch-wrap")
const brief = (choice: Brief["choice"] = {}, note = ""): Brief => ({ choice, note })
const key = (fal: string) => vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal }) })
beforeEach(() => key(""))
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

it.each<[keyof Shot, { id: string; name: string }[]]>([["scene", SCENES], ["pose", POSES], ["framing", FRAMINGS]])("maps every %s name to its id", (field, list) => {
  for (const o of list) expect(shotFrom({ [field]: o.name })).toEqual({ ...DEFAULT_SHOT, [field]: o.id })
})
it("falls back to the default shot for unknown or missing names", () => {
  expect(shotFrom({})).toEqual(DEFAULT_SHOT)
  expect(shotFrom({ scene: "Moon", pose: "", framing: "full" })).toEqual(DEFAULT_SHOT)
})
it("starts on the default shot and only offers names it can map", () => {
  for (const t of existing) expect(shotFrom(defaultChoices(t))).toEqual(DEFAULT_SHOT)
  expect(tool("campaign").choices?.map((c) => c.options)).toEqual([SCENES.map((s) => s.name)])
  expect(tool("catalog").choices?.map((c) => c.options)).toEqual([POSES.map((p) => p.name), FRAMINGS.map((f) => f.name)])
})
it.each<[string, "" | "key"]>([["demo", ""], ["connected", "key"]])("%s: runs the same provider method", async (_n, fal) => {
  key(fal)
  const run = (id: string, picked: Picked, b = brief()) => runTool(tool(id), picked, b)
  await run("try-on", { dress, model })
  expect(provider.tryOn).toHaveBeenCalledWith(dress, model)
  await run("campaign", { dress }, brief({ scene: "Desert dunes" }, " wind "))
  expect(provider.campaign).toHaveBeenCalledWith(dress, { ...DEFAULT_SHOT, scene: "dunes" }, "wind")
  await run("catalog", { dress, model }, brief({ pose: "¾ turn", framing: "Waist up" }))
  expect(provider.catalogShot).toHaveBeenCalledWith(dress, model, { ...DEFAULT_SHOT, pose: "three-quarter", framing: "waist-up" })
  await run("dress-to-sketch", { dress })
  expect(provider.dressToSketch).toHaveBeenCalledWith(dress)
  await run("sketch-clean", { sketch })
  if (fal) expect(provider.cleanSketch).toHaveBeenCalledWith(sketch)
  else expect(provider.cleanSketch).not.toHaveBeenCalled()
  await run("sketch-to-dress", { sketch }, brief({}, "linen"))
  expect(provider.sketchToDress).toHaveBeenCalledWith(sketch, "linen")
})
it("stops a blocked image before the provider", async () => {
  const bad = { ...model, rights: { basis: "web" as const, confirmed: false } }
  expect((await runTool(tool("try-on"), { dress, model: bad }, brief())).message).toMatch(/^Ava: /)
  expect(provider.tryOn).not.toHaveBeenCalled()
})
it("offers the sketch clean-up just before rendering, with no demo and no vectorizing fee", () => {
  const ids = existing.map((t) => t.id), clean = tool("sketch-clean")
  expect(ids.indexOf("sketch-clean")).toBe(ids.indexOf("sketch-to-dress") - 1)
  expect(clean).toMatchObject({ makes: "sketch", inputs: [{ key: "sketch", kinds: ["sketch"] }], price: tool("try-on").price })
  expect(clean.demo).toBeUndefined()
  expect(clean.description).toContain("not production CAD")
})
it("groups the tools as agreed", () => {
  expect(Object.fromEntries(existing.map((t) => [t.id, t.groups]))).toEqual({
    "try-on": ["Looks & Try-On", "E-commerce Visuals"], campaign: ["E-commerce Visuals", "Looks & Try-On"], catalog: ["E-commerce Visuals", "Looks & Try-On"],
    "dress-to-sketch": ["Garment Design"], "sketch-clean": ["Garment Design"], "sketch-to-dress": ["Garment Design"],
  })
})
