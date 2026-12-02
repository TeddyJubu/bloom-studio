import { afterEach, expect, it, vi } from "vitest"
import type { Asset } from "../types"
vi.mock("../compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`), PixelsBlocked: class extends Error {} }))
vi.mock("../compose-fabric", () => ({}))
vi.mock("../compose-image", () => ({ asPng: async () => "png", pad: async () => "pad", withinMegapixel: async () => "1mp" }))
import { defaultChoices, runTool, TOOLBOX } from "./index"
afterEach(() => vi.unstubAllGlobals())

/** Their endpoints take no prompt (White Background Maker's redraw does: see image.test.ts). Sketch-to-Image takes one only with a note. */
const NO_PROMPT = ["background-remover", "magic-eraser", "upscaler", "watermark-removal", "white-background"]
it.each(TOOLBOX.filter((t) => !NO_PROMPT.includes(t.id)).map((t) => [t.id, t] as const))("%s says what not to do in every request", async (_id, t) => {
  const bodies: { prompt?: string; instruction?: string; additional_prompt?: string }[] = []
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"k"}' })
  vi.stubGlobal("fetch", async (url: string, init?: { body: string }) => {
    if (init?.body && !url.includes("vectorize")) bodies.push(JSON.parse(init.body))
    return { ok: true, status: 200, json: async () => ({ images: [{ url: "data:image/png;base64,x" }], image: { url: "data:image/svg+xml,x" } }) }
  })
  const asset = (kind: Asset["kind"]): Asset => ({ id: kind, kind, name: kind, src: kind, aiGenerated: true, rights: { basis: "generated", confirmed: true } })
  await runTool(t, Object.fromEntries(t.inputs.map((s) => [s.key, asset(s.kinds[0])])), { note: "red", choice: defaultChoices(t) })
  expect(bodies.length).toBeGreaterThan(0)
  for (const b of bodies) expect(b.prompt ?? b.instruction ?? b.additional_prompt ?? "").toMatch(/Do not .+/)
})
