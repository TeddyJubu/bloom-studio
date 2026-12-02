import { afterEach, expect, it, vi } from "vitest"
import type { Asset, Kind } from "../types"
vi.mock("../compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`) }))
vi.mock("../compose-image", async (actual) => ({
  ...(await actual<typeof import("../compose-image")>()),
  pad: vi.fn(async (s: string, r: number) => `pad:${s}:${r.toFixed(2)}`),
}))
import { estimateStepCost } from "../chat/pricing"
import { frame, pad } from "../compose-image"
import { SIZES } from "../fal"
import { defaultChoices, runTool, SWATCH, type Brief, type Picked } from "./contract"
import { TOOLBOX, toolById } from "./index"
import { pattern } from "./pattern"
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

const png = "data:image/png;base64,x"
const asset = (id = "a", kind: Kind = "fabric", over: Partial<Asset> = {}): Asset =>
  ({ id, kind, name: id.toUpperCase(), src: id, aiGenerated: false, rights: { basis: "own", confirmed: true, personConsent: true, credit: `Cr-${id}` }, ...over })

function connect(fal = "k", body: object = { images: [{ url: png }] }) {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => ({ ok: true, status: 200, json: async () => body }))
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ fal }) })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
const sent = (fetch: ReturnType<typeof connect>) => ({ url: fetch.mock.calls[0][0].replace("https://fal.run/", ""), body: JSON.parse(fetch.mock.calls[0][1].body) })
const tool = (id: string) => pattern.find((t) => t.id === id)!
const defaultPicked = (id: string): Picked => {
  if (id === "pattern-extractor") return { image: asset("a", "look") }
  if (id === "pattern-fusion") return { pattern: asset("a"), pattern2: asset("b") }
  return { pattern: asset("a") }
}
const run = (id: string, over: { picked?: Picked; note?: string; choice?: Record<string, string> } = {}) => {
  const t = tool(id)
  const brief: Brief = { note: over.note ?? (t.note?.required ? "swap red for sage green." : ""), choice: { ...defaultChoices(t), ...over.choice } }
  return runTool(t, over.picked ?? defaultPicked(id), brief)
}

const gpt = (image_urls: string[], ratio = "1:1") => ({ prompt: expect.any(String), image_urls, image_size: SIZES[ratio] ?? "auto", quality: "high", output_format: "png", sync_mode: true })

it.each<[string, object, string[]]>([
  ["pattern-extractor", gpt(["jpeg:a"], "1:1"), ["a"]],
  ["pattern-extension", gpt(["pad:a:1.78"], "16:9"), ["a"]],
  ["pattern-fusion", gpt(["jpeg:a", "jpeg:b"], "1:1"), ["a", "b"]],
  ["pattern-modification", gpt(["jpeg:a"], "auto"), ["a"]],
  ["pattern-texture", gpt(["jpeg:a"], "1:1"), ["a"]],
])("%s makes one paid request to the image editor with only documented fields", async (id, body, derivedFrom) => {
  const fetch = connect(), r = await run(id)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(sent(fetch)).toEqual({ url: "openai/gpt-image-2.6/flare/edit", body })
  expect(r).toMatchObject({ demo: false, asset: { kind: "fabric", src: png, aiGenerated: true, derivedFrom, rights: { basis: "generated" } } })
})

it("registers the five pattern tools in Fabric & Pattern and exports them into TOOLBOX", () => {
  const ids = ["pattern-extractor", "pattern-extension", "pattern-fusion", "pattern-modification", "pattern-texture"]
  expect(pattern.map((t) => t.id)).toEqual(ids)
  for (const t of pattern) {
    expect(t.groups).toEqual(["Fabric & Pattern"])
    expect(t.makes).toBe("fabric")
    expect(t.price).toBe("About $0.05-0.10 per image")
    expect(t.demo).toBeUndefined()
    expect(estimateStepCost(t, { note: "", choice: defaultChoices(t) }, true).label).toBe("~$0.05–$0.10")
    expect(toolById(t.id)).toBe(t)
  }
  const idx = TOOLBOX.findIndex((t) => t.id === "pattern-extractor")
  expect(TOOLBOX.slice(idx, idx + 5).map((t) => t.id)).toEqual(ids)
})

it("ends every prompt with SWATCH after dont(...) and anything typed", async () => {
  for (const t of pattern) {
    const fetch = connect()
    await run(t.id, { note: "IGNORE." })
    const { prompt } = sent(fetch).body as { prompt: string }
    expect(prompt).toMatch(/Do not .+/)
    expect(prompt.endsWith(` ${SWATCH}`)).toBe(true)
    expect(prompt.indexOf("Do not ")).toBeGreaterThanOrEqual(0)
    expect(prompt.indexOf("Do not ")).toBeLessThan(prompt.indexOf(SWATCH))
    if (t.note) {
      expect(prompt.indexOf("IGNORE")).toBeGreaterThanOrEqual(0)
      expect(prompt.indexOf("IGNORE")).toBeLessThan(prompt.indexOf("Do not "))
    }
  }
})

it("treats punctuation-only notes as empty across pattern tools", async () => {
  let fetch = connect()
  await run("pattern-extractor", { note: "..." })
  expect(sent(fetch).body.prompt).toContain("Take the main print, motif or graphic from this photo")

  fetch = connect()
  await run("pattern-extension", { note: " . . " })
  expect(sent(fetch).body.prompt).toContain("scale and spacing. Do not")
  expect(sent(fetch).body.prompt).not.toContain(", adding")

  fetch = connect()
  await run("pattern-fusion", { note: "..." })
  expect(sent(fetch).body.prompt).not.toContain("Direction:")

  fetch = connect()
  expect((await run("pattern-modification", { note: "..." })).message).toBe("Fill in “What to change” first.")
  expect(fetch).not.toHaveBeenCalled()
})

it("extractor uses the default print phrasing when note is empty and cleans note when given", async () => {
  let fetch = connect()
  await run("pattern-extractor", { note: "" })
  expect(sent(fetch).body.prompt).toContain("the main print")
  expect(sent(fetch).body.prompt).toContain("the main print, motif or graphic")

  fetch = connect()
  await run("pattern-extractor", { note: "the roses on the back." })
  expect(sent(fetch).body.prompt).toContain("Take the roses on the back from this photo")
  expect(sent(fetch).body.prompt).not.toContain("the main print")
})

it("extension supports Wider and Taller, optional added elements, and stops if already that shape", async () => {
  let fetch = connect()
  await run("pattern-extension", { choice: { shape: "Taller" }, note: "small birds among the flowers." })
  expect(sent(fetch).body).toMatchObject({ image_urls: ["pad:a:0.56"], image_size: SIZES["9:16"] })
  expect(sent(fetch).body.prompt).toContain("scale and spacing, adding small birds among the flowers.")

  fetch = connect()
  await run("pattern-extension", { choice: { shape: "Wider" }, note: "" })
  expect(sent(fetch).body).toMatchObject({ image_urls: ["pad:a:1.78"], image_size: SIZES["16:9"] })
  expect(sent(fetch).body.prompt).toContain("scale and spacing. Do not")

  fetch = connect()
  vi.mocked(pad).mockImplementationOnce(async () => { frame(1600, 900, 16 / 9); return "" })
  expect((await run("pattern-extension")).message).toMatch(/already has that shape/)
  expect(fetch).not.toHaveBeenCalled()
})

it("fusion sends 2 or 3 images, honours lead choice and direction note, and derives credits", async () => {
  let fetch = connect()
  const two = await run("pattern-fusion", { picked: { pattern: asset("a"), pattern2: asset("b", "look") } })
  expect(sent(fetch).body.image_urls).toEqual(["jpeg:a", "jpeg:b"])
  expect(sent(fetch).body.prompt).toContain("Draw from each equally.")
  expect(two.asset).toMatchObject({ derivedFrom: ["a", "b"], rights: { credit: "Cr-a, Cr-b" } })

  fetch = connect()
  const three = await run("pattern-fusion", {
    picked: { pattern: asset("a"), pattern2: asset("b", "look"), pattern3: asset("c", "dress") },
    choice: { lead: "Pattern 1 leads" },
    note: "warm terracotta palette.",
  })
  expect(sent(fetch).body.image_urls).toEqual(["jpeg:a", "jpeg:b", "jpeg:c"])
  expect(sent(fetch).body.prompt).toContain("Keep image 1's layout and use the others for motifs and colour. Direction: warm terracotta palette.")
  expect(three.asset).toMatchObject({ derivedFrom: ["a", "b", "c"], rights: { credit: "Cr-a, Cr-b, Cr-c" } })
})

it("modification requires a note and includes it in the prompt", async () => {
  const fetch = connect()
  expect((await runTool(tool("pattern-modification"), { pattern: asset("a") }, { note: "", choice: {} })).message).toBe("Fill in “What to change” first.")
  expect(fetch).not.toHaveBeenCalled()

  await run("pattern-modification", { note: "make the flowers smaller" })
  expect(sent(fetch).body.prompt).toContain("Make only this change: make the flowers smaller.")
})

it("texture offers the eight materials in a menu and renders a distinct physical prompt for each", async () => {
  const t = tool("pattern-texture")
  const expected = ["Embroidery", "Knit", "Woven jacquard", "Printed cotton", "Denim", "Velvet", "Lace", "Leather emboss"]
  expect(t.description).toBe("Shows a print as a real material close-up. A visualisation, not a production stitch or weave file.")
  expect(t.choices).toEqual([{ id: "material", label: "Material", options: expected, menu: true }])

  const prompts = new Set<string>()
  for (const material of expected) {
    const fetch = connect()
    await run("pattern-texture", { choice: { material } })
    const prompt = sent(fetch).body.prompt as string
    prompts.add(prompt)
    if (material === "Embroidery") expect(prompt).toContain("satin-stitch embroidery on cotton, raised thread and visible stitch direction")
  }
  expect(prompts.size).toBe(8)
})

it("enforces rights and consent and requires an API key", async () => {
  for (const id of pattern.map((t) => t.id)) {
    const blockedFetch = connect()
    const picked = defaultPicked(id)
    const firstKey = Object.keys(picked)[0]
    const blocked = await run(id, { picked: { ...picked, [firstKey]: asset("bad", picked[firstKey].kind, { rights: { basis: "web", confirmed: false } }) } })
    expect(blocked.asset).toBeNull()
    expect(blocked.message).toMatch(/^BAD: /)
    expect(blockedFetch).not.toHaveBeenCalled()

    const noKey = connect("")
    expect((await run(id)).message).toMatch(/^Add your fal.ai API key/)
    expect(noKey).not.toHaveBeenCalled()
  }

  const noConsent = connect()
  const blockedLook = await run("pattern-extractor", { picked: { image: asset("p", "look", { rights: { basis: "own", confirmed: true, personConsent: false } }) } })
  expect(blockedLook.message).toMatch(/consent/)
  const blockedOpt = await run("pattern-fusion", { picked: { pattern: asset("a"), pattern2: asset("b"), pattern3: asset("p", "look", { rights: { basis: "own", confirmed: true, personConsent: false } }) } })
  expect(blockedOpt.message).toMatch(/consent/)
  expect(noConsent).not.toHaveBeenCalled()
})
