import { createServer } from "node:http"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { handler, open } from "./history.mjs"

const PNG = "data:image/png;base64,iVBORw0KGgo="
let server, base
const auth = { authorization: `Basic ${Buffer.from("studio:pw").toString("base64")}` }
beforeAll(async () => {
  server = createServer(handler(open(":memory:"), { password: "pw" }))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  base = `http://127.0.0.1:${server.address().port}/history`
})
afterAll(() => server.close())

const post = (asset, headers = auth) =>
  fetch(base, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(asset) })

describe("history server", () => {
  it("asks for the password", async () => {
    const res = await fetch(base)
    expect(res.status).toBe(401)
    expect(res.headers.get("www-authenticate")).toContain('realm="eve"')
  })

  it("keeps an image and its bytes, newest first, once per id", async () => {
    expect((await post({ id: "a", name: "First", src: PNG })).status).toBe(201)
    await new Promise((r) => setTimeout(r, 5))
    await post({ id: "b", name: "Second", src: PNG })
    await post({ id: "a", name: "Again", src: PNG })
    const rows = await (await fetch(base, { headers: auth })).json()
    expect(rows.map((r) => r.asset.name)).toEqual(["Second", "First"])
    expect(rows[0].asset.src).toBeUndefined()
    const img = await fetch(`${base}/a`, { headers: auth })
    expect(img.headers.get("content-type")).toBe("image/png")
    expect(Buffer.from(await img.arrayBuffer()).toString("base64")).toBe("iVBORw0KGgo=")
  })

  it("refuses links and bad bodies", async () => {
    expect((await post({ id: "c", src: "https://example.com/x.png" })).status).toBe(400)
    expect((await fetch(base, { method: "POST", headers: auth, body: "{" })).status).toBe(400)
  })
})
