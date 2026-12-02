import { createServer } from "node:http"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { addUser, handler, open, PRICES } from "./history.mjs"

const PNG = "data:image/png;base64,iVBORw0KGgo="
const basic = (user, pw) => ({ authorization: `Basic ${Buffer.from(`${user}:${pw}`).toString("base64")}` })
const owner = basic("studio", "pw"), teddy = basic("teddy", "teddy-pass")
const sentToFal = []
let falStatus = 200
let uploadStatus = 200
const uploads = []
let server, base
beforeAll(async () => {
  const db = open(":memory:")
  addUser(db, "teddy", "teddy-pass", 0.1)
  addUser(db, "upscaler", "upscale-pass", 0.1)
  const fetchFal = async (url, init) => {
    if (url.includes("/storage/upload/initiate") || url.startsWith("https://upload.example/")) {
      uploads.push({ url, init })
      return new Response(JSON.stringify({ upload_url: "https://upload.example/image", file_url: "https://fal.media/input.png" }), { status: uploadStatus })
    }
    if (url.endsWith("/bria/increase-resolution")) {
      expect(JSON.parse(init.body).image_url).toBe("https://fal.media/input.png")
    }
    sentToFal.push({ url, key: init.headers.authorization })
    return new Response(JSON.stringify({ images: [{ url: "https://fal.media/x.png" }] }), { status: falStatus })
  }
  const check = async ({ result, request, inputs }) => (result.endsWith("bad.jpg") ? `wrong for ${request} with ${inputs.length} inputs` : null)
  server = createServer(handler(db, { password: "pw", falKey: "secret", fetchFal, check }))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  base = `http://127.0.0.1:${server.address().port}`
})
afterAll(() => server.close())

const post = (path, body, headers = owner) =>
  fetch(base + path, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) })
const me = async (headers) => (await fetch(`${base}/me`, { headers })).json()

describe("studio server", () => {
  it("asks for a login, and accepts the owner and saved users", async () => {
    const res = await fetch(`${base}/history`)
    expect(res.status).toBe(401)
    expect(res.headers.get("www-authenticate")).toContain('realm="eve"')
    expect((await fetch(`${base}/me`, { headers: basic("teddy", "wrong") })).status).toBe(401)
    expect(await me(owner)).toEqual({ name: "studio", budget: null, spent: 0, fal: true })
    expect(await me(teddy)).toMatchObject({ name: "teddy", budget: 0.1, spent: 0 })
  })

  it("keeps an image and its bytes, newest first, once per id", async () => {
    expect((await post("/history", { id: "a", name: "First", src: PNG })).status).toBe(201)
    await new Promise((r) => setTimeout(r, 5))
    await post("/history", { id: "b", name: "Second", src: PNG })
    await post("/history", { id: "a", name: "Again", src: PNG })
    const rows = await (await fetch(`${base}/history`, { headers: owner })).json()
    expect(rows.map((r) => r.asset.name)).toEqual(["Second", "First"])
    expect(rows[0].asset.src).toBeUndefined()
    const img = await fetch(`${base}/history/a`, { headers: owner })
    expect(img.headers.get("content-type")).toBe("image/png")
    expect(Buffer.from(await img.arrayBuffer()).toString("base64")).toBe("iVBORw0KGgo=")
  })

  it("keeps each user's History to themselves", async () => {
    await post("/history", { id: "t", name: "Teddy's", src: PNG }, teddy)
    const rows = await (await fetch(`${base}/history`, { headers: teddy })).json()
    expect(rows.map((r) => r.asset.id)).toEqual(["t"])
    expect((await fetch(`${base}/history/a`, { headers: teddy })).status).toBe(404)
  })

  it("refuses links and bad bodies", async () => {
    expect((await post("/history", { id: "c", src: "https://example.com/x.png" })).status).toBe(400)
    expect((await fetch(`${base}/history`, { method: "POST", headers: owner, body: "{" })).status).toBe(400)
  })

  it("checks a picture for a signed-in user, and refuses bad bodies", async () => {
    expect(await (await post("/check", { result: "https://fal.media/ok.jpg", request: "a dress" }, teddy)).json()).toEqual({ problem: null })
    expect(await (await post("/check", { result: "https://fal.media/bad.jpg", request: "a dress", inputs: ["x"] }, teddy)).json())
      .toEqual({ problem: "wrong for a dress with 1 inputs" })
    expect((await post("/check", { request: "a dress" }, teddy)).status).toBe(400)
    expect((await fetch(`${base}/check`, { method: "POST", body: "{}" })).status).toBe(401)
  })

  it("runs fal.ai on the studio's key and stops at the budget", async () => {
    const run = () => post("/fal/bria/fibo-edit-1.5/virtual-try-on", { prompt: "x" }, teddy)
    const first = await run()
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ images: [{ url: "https://fal.media/x.png" }] }) // fal.ai's reply, unchanged
    expect(sentToFal.at(-1)).toEqual({ url: "https://fal.run/bria/fibo-edit-1.5/virtual-try-on", key: "Key secret" })
    expect((await me(teddy)).spent).toBeCloseTo(0.04)
    falStatus = 422
    expect((await run()).status).toBe(422)
    expect((await me(teddy)).spent).toBeCloseTo(0.04) // refused, so refunded
    falStatus = 200
    await run()
    const over = await run() // a third would pass $0.10
    expect(over.status).toBe(402)
    expect((await over.json()).error).toContain("$0.08 of $0.10")
    expect(sentToFal).toHaveLength(3)
  })

  it("uploads shared-account Bria inputs server-side and refunds failed uploads", async () => {
    const headers = basic("upscaler", "upscale-pass")
    const run = () => post("/fal/bria/increase-resolution", { image_url: PNG, desired_increase: 2 }, headers)
    const before = sentToFal.length
    expect((await run()).status).toBe(200)
    expect(uploads).toHaveLength(2)
    expect(uploads[0].init.headers.Authorization).toBe("Key secret")
    expect(uploads[1].init.headers).not.toHaveProperty("Authorization")
    expect((await me(headers)).spent).toBeCloseTo(0.04)
    uploadStatus = 503
    expect((await run()).status).toBe(502)
    expect(sentToFal).toHaveLength(before + 1)
    expect((await me(headers)).spent).toBeCloseTo(0.04)
    uploadStatus = 200
    expect((await run()).status).toBe(200)
    const attempts = uploads.length
    expect((await run()).status).toBe(402)
    expect(uploads).toHaveLength(attempts)
  })

  it("refuses endpoints without a price, and never passes on fal.ai's 401", async () => {
    expect((await post("/fal/fal-ai/some-video-model", {}, teddy)).status).toBe(400)
    expect(PRICES).toMatchObject({
      "fal-ai/object-removal/mask": 6_000,
      "bria/increase-resolution": 40_000,
      "ideogram/v4/tiling": 40_000,
    })
    falStatus = 401
    const res = await post("/fal/fal-ai/recraft/upscale/crisp", {}, owner)
    expect(res.status).toBe(502)
    expect(res.headers.get("www-authenticate")).toBeNull()
    falStatus = 200
  })
})
