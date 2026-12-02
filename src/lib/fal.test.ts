import { afterEach, expect, it, vi } from "vitest"
import { DEFAULT_SETTINGS, RATIOS } from "./data"
import { checkImage, rejected } from "./check"
import { editImage, runImage, SIZES, textToImage } from "./fal"
vi.mock("./check", () => ({ checkImage: vi.fn(async () => null), rejected: vi.fn() }))
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

const ok = { ok: true, status: 200, json: async () => ({ images: [{ url: "data:image/png;base64,x" }] }) }
const bad = { ok: false, status: 422, json: async () => ({ detail: [{ msg: "refused" }] }) }
function stub(...replies: (typeof ok | typeof bad)[]) {
  const fetch = vi.fn(async (_url: string, _init: { body: string }) => replies.shift() ?? ok)
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"id:secret"}' })
  vi.stubGlobal("fetch", fetch)
  return fetch
}

it.each(Object.entries(SIZES))("size for %s is one GPT Image 2.6 accepts", (ratio, { width, height }) => {
  const [w, h] = ratio.split(":").map(Number)
  expect(width / height).toBeCloseTo(w / h, 2)
  expect([width % 16, height % 16]).toEqual([0, 0])
  expect(width * height).toBeGreaterThanOrEqual(655_360)
  expect(Math.max(width, height) / Math.min(width, height)).toBeLessThanOrEqual(3)
})
it("has a size for every ratio the app offers", () => {
  expect(RATIOS.filter((r) => !SIZES[r.value])).toEqual([])
})
it("makes one request per image, with only fields the model takes", async () => {
  const fetch = stub()
  expect(await textToImage("p", { ...DEFAULT_SETTINGS, count: 3 })).toEqual({ images: Array(3).fill("data:image/png;base64,x"), error: null })
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/openai/gpt-image-2.6/flare/text-to-image")
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ prompt: "p", image_size: SIZES["4:5"], quality: "high", output_format: "jpeg" })
})
it("keeps the paid images when one request fails", async () => {
  stub(ok, bad)
  expect(await textToImage("p", { ...DEFAULT_SETTINGS, count: 2 })).toEqual({ images: ["data:image/png;base64,x"], error: "Made 1 of 2 images. fal.ai: refused" })
})
it("fails when every request fails", async () => {
  stub(bad, bad)
  await expect(textToImage("p", { ...DEFAULT_SETTINGS, count: 2 })).rejects.toThrow("fal.ai: refused")
})
it("uploads Bria data URLs before a personal-key upscale without exposing the key to storage", async () => {
  const fetch = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.includes("/storage/upload/initiate")) return new Response(JSON.stringify({ upload_url: "https://upload.example/image", file_url: "https://fal.media/input.png" }))
    if (url.startsWith("https://upload.example/")) return new Response(null, { status: 200 })
    return new Response(JSON.stringify({ image: { url: "data:image/png;base64,x" } }))
  })
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"id:secret"}' })
  vi.stubGlobal("fetch", fetch)
  await runImage("bria/increase-resolution", { image_url: "data:image/png;base64,YWJj", desired_increase: 2 })
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(fetch.mock.calls[0][1].headers).toMatchObject({ Authorization: "Key id:secret" })
  expect(fetch.mock.calls[1][1]).toMatchObject({ method: "PUT", headers: { "Content-Type": "image/png" } })
  expect(fetch.mock.calls[1][1].headers).not.toHaveProperty("Authorization")
  expect(Array.from(fetch.mock.calls[1][1].body as Uint8Array)).toEqual([97, 98, 99])
  expect(JSON.parse(fetch.mock.calls[2][1].body as string)).toEqual({ image_url: "https://fal.media/input.png", desired_increase: 2 })
})
it("does not run or retry a paid upscale after an upload fails", async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response("refused", { status: 503 }))
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"id:secret"}' })
  vi.stubGlobal("fetch", fetch)
  await expect(runImage("bria/increase-resolution", { image_url: "data:image/png;base64,YWJj" })).rejects.toThrow("upload")
  expect(fetch).toHaveBeenCalledTimes(1)
})
it("passes hosted Bria URLs through without uploading", async () => {
  const fetch = stub()
  await runImage("bria/increase-resolution", { image_url: "https://fal.media/input.png" })
  expect(fetch).toHaveBeenCalledTimes(1)
})
it("edits on the edit endpoint", async () => {
  const fetch = stub()
  await editImage("p", ["a", "b"])
  expect(fetch.mock.calls[0][0]).toBe("https://fal.run/openai/gpt-image-2.6/flare/edit")
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ prompt: "p", image_urls: ["a", "b"], image_size: SIZES["3:4"], quality: "high", output_format: "jpeg" })
  await editImage("p", ["a"], "auto")
  expect(JSON.parse(fetch.mock.calls[1][1].body).image_size).toBe("auto")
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
    expect(fetch.mock.calls[0][0]).toBe("http://127.0.0.1:2001/fal/openai/gpt-image-2.6/flare/edit")
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("Authorization")
  } finally { setStudioFal(false) }
})
it("has Haiku check each picture against its prompt and inputs", async () => {
  stub()
  await editImage("p", ["a"])
  expect(checkImage).toHaveBeenCalledWith("data:image/png;base64,x", "p", ["a"])
  expect(rejected).not.toHaveBeenCalled()
})
it("shows a picture Haiku rejects, then makes it once more", async () => {
  const fetch = stub()
  vi.mocked(checkImage).mockResolvedValueOnce("The dress is blue.")
  expect(await editImage("p", ["a"])).toBe("data:image/png;base64,x")
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(rejected).toHaveBeenCalledExactlyOnceWith("data:image/png;base64,x", "The dress is blue.", true)
})
it("keeps the second picture if it's wrong too, and stops there", async () => {
  const fetch = stub()
  vi.mocked(checkImage).mockResolvedValueOnce("Still blue.").mockResolvedValueOnce("Still blue.")
  expect(await editImage("p", ["a"])).toBe("data:image/png;base64,x")
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(vi.mocked(rejected).mock.calls.map((c) => c[2])).toEqual([true, false])
})
