import { afterEach, beforeEach, expect, it, vi } from "vitest"
vi.mock("./compose", () => ({ toJpeg: vi.fn(async (s: string) => `jpeg:${s}`) }))
vi.mock("./provider", () => ({ provider: { sketchToDress: vi.fn(async () => ({ asset: null, demo: false })) } }))
import { provider } from "./provider"
import { draft, drawing, whenQuiet } from "./realtime"
import { PRODUCT, runTool } from "./tools/contract"
import { realtime } from "./tools/realtime"
import type { Asset } from "./types"

const png = "data:image/png;base64,x"
const sketch: Asset = { id: "s", kind: "sketch", name: "Flat", src: "s", aiGenerated: false, rights: { basis: "own", confirmed: true, credit: "Cr" } }
const blocked: Asset = { ...sketch, rights: { basis: "web", confirmed: false } }
function connect() {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => ({ ok: true, status: 200, json: async () => ({ images: [{ url: png }] }) }))
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"k"}' })
  vi.stubGlobal("fetch", fetch)
  return fetch
}
beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks() })

it("keeps the rights and credit of the sketch drawn over", () => {
  expect(drawing(png)).toMatchObject({ kind: "sketch", rights: { basis: "own", confirmed: true }, derivedFrom: undefined })
  expect(drawing(png, sketch)).toMatchObject({ rights: sketch.rights, derivedFrom: ["s"] })
})
it("drafts with one small FLUX request and only documented fields", async () => {
  const fetch = connect()
  const r = await runTool(draft, { sketch: drawing(png, sketch) }, { note: "linen", choice: {} })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/fal-ai/flux-2/klein/4b/edit")
  const body = JSON.parse(fetch.mock.calls[0][1].body)
  expect(body).toEqual({ prompt: expect.stringContaining("Fabric and colour: linen."), image_urls: [`jpeg:${png}`], image_size: { width: 576, height: 768 }, output_format: "png", sync_mode: true })
  expect(body.prompt.endsWith(` ${PRODUCT}`)).toBe(true)
  expect(r.asset).toMatchObject({ kind: "dress", aiGenerated: true, rights: { credit: "Cr" } })
})
it("never sends a drawing over a blocked sketch", async () => {
  const fetch = connect()
  for (const t of [draft, realtime[0]]) expect((await runTool(t, { sketch: drawing(png, blocked) }, { note: "", choice: {} })).asset).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
  expect(provider.sketchToDress).not.toHaveBeenCalled()
})
it("sends the final render to the provider, and nothing without a drawing", async () => {
  connect()
  const d = drawing(png)
  await runTool(realtime[0], { sketch: d }, { note: " silk ", choice: {} })
  expect(provider.sketchToDress).toHaveBeenCalledWith(d, "silk")
  expect((await runTool(realtime[0], {}, { note: "", choice: {} })).message).toBe("Draw something first.")
})
it("waits for a pause, then runs once", async () => {
  const job = vi.fn(async () => {}), q = whenQuiet(job, 100)
  q.poke(); vi.advanceTimersByTime(80); q.poke(); vi.advanceTimersByTime(80)
  expect(job).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(20)
  expect(job).toHaveBeenCalledTimes(1)
})
it("never runs two at once, and catches up once after", async () => {
  let done = () => {}
  const job = vi.fn(() => new Promise<void>((r) => { done = r })), q = whenQuiet(job, 100)
  q.poke(); await vi.advanceTimersByTimeAsync(100)
  for (let i = 0; i < 3; i++) { q.poke(); await vi.advanceTimersByTimeAsync(100) }
  expect(job).toHaveBeenCalledTimes(1)
  done(); await vi.advanceTimersByTimeAsync(0)
  expect(job).toHaveBeenCalledTimes(2)
  done(); await vi.advanceTimersByTimeAsync(500)
  expect(job).toHaveBeenCalledTimes(2)
})
it("runs nothing after cancel", async () => {
  const job = vi.fn(async () => {}), q = whenQuiet(job, 100)
  q.poke(); q.cancel(); await vi.advanceTimersByTimeAsync(500)
  expect(job).not.toHaveBeenCalled()
})
