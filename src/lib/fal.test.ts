import { afterEach, expect, it, vi } from "vitest"
import { DEFAULT_SETTINGS, RATIOS } from "./data"
import { editImage, SIZES, textToImage } from "./fal"
afterEach(() => vi.unstubAllGlobals())

const ok = { ok: true, status: 200, json: async () => ({ images: [{ url: "data:image/png;base64,x" }] }) }
const bad = { ok: false, status: 422, json: async () => ({ detail: [{ msg: "refused" }] }) }
function stub(...replies: (typeof ok | typeof bad)[]) {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => replies.shift() ?? ok)
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"id:secret"}' })
  vi.stubGlobal("fetch", fetch)
  return fetch
}

it.each(Object.entries(SIZES))("size for %s is one MAI-Image-2.7 accepts", (ratio, { width, height }) => {
  const [w, h] = ratio.split(":").map(Number)
  expect(width / height).toBeCloseTo(w / h, 2)
  expect([width % 16, height % 16]).toEqual([0, 0])
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(768)
  expect(width * height).toBeLessThanOrEqual(4_194_304)
})
it("has a size for every ratio the app offers", () => {
  expect(RATIOS.filter((r) => !SIZES[r.value])).toEqual([])
})
it("makes one request per image, with only fields the model takes", async () => {
  const fetch = stub()
  expect(await textToImage("p", { ...DEFAULT_SETTINGS, count: 3 })).toEqual({ images: Array(3).fill("data:image/png;base64,x"), error: null })
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/microsoft/mai-image-2.7/text-to-image")
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ prompt: "p", image_size: SIZES["4:5"], sync_mode: true, output_format: "png" })
})
it("keeps the paid images when one request fails", async () => {
  stub(ok, bad)
  expect(await textToImage("p", { ...DEFAULT_SETTINGS, count: 2 })).toEqual({ images: ["data:image/png;base64,x"], error: "Made 1 of 2 images. fal.ai: refused" })
})
it("fails when every request fails", async () => {
  stub(bad, bad)
  await expect(textToImage("p", { ...DEFAULT_SETTINGS, count: 2 })).rejects.toThrow("fal.ai: refused")
})
it("edits on the edit endpoint", async () => {
  const fetch = stub()
  await editImage("p", ["a", "b"])
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/microsoft/mai-image-2.7/edit")
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ prompt: "p", image_urls: ["a", "b"], image_size: SIZES["3:4"], sync_mode: true, output_format: "png" })
})
it("without a key of its own, a shared account goes through the studio server and its budget", async () => {
  const { setStudioFal } = await import("./api-keys")
  const fetch = vi.fn(async (_url: string, _init: { body: string; headers: Record<string, string> }) =>
    ({ ok: false, status: 402, json: async () => ({ error: "Out of fal.ai credit: $9.98 of $10.00 used." }) }))
  vi.stubGlobal("localStorage", { getItem: () => null })
  vi.stubGlobal("fetch", fetch)
  setStudioFal(true)
  try {
    await expect(editImage("p", ["data:image/png;base64,x"])).rejects.toThrow("Out of fal.ai credit: $9.98 of $10.00 used.")
    expect(fetch.mock.calls[0][0]).toBe("http://127.0.0.1:2001/fal/microsoft/mai-image-2.7/edit")
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("Authorization")
  } finally { setStudioFal(false) }
})
