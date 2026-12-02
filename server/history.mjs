// History: every generated image, kept in one SQLite file (bytes included, so nothing expires).
// Run: node server/history.mjs. Hosted, it shares the agent's password (same realm, so the browser asks once).
import { timingSafeEqual } from "node:crypto"
import { createServer } from "node:http"
import { DatabaseSync } from "node:sqlite"

const MAX_BODY = 60 * 1024 * 1024
const DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/

export function open(file) {
  const db = new DatabaseSync(file)
  db.exec(`CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    bytes BLOB NOT NULL,
    asset TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS images_created ON images (created_at);`)
  return db
}

/** Rows are written once and never edited, so there's no updated_at. */
export function handler(db, { user = "studio", password } = {}) {
  const list = db.prepare("SELECT asset, created_at FROM images ORDER BY created_at DESC, rowid DESC")
  const image = db.prepare("SELECT type, bytes FROM images WHERE id = ?")
  const insert = db.prepare("INSERT OR IGNORE INTO images (id, type, bytes, asset, created_at) VALUES (?, ?, ?, ?, ?)")
  const expected = password && Buffer.from(`Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`)
  const allowed = (header = "") => {
    if (!expected) return true
    const got = Buffer.from(header)
    return got.length === expected.length && timingSafeEqual(got, expected)
  }

  return async (req, res) => {
    // Local only: the studio and this server sit on different ports. Hosted, they share an address.
    const origin = req.headers.origin
    if (origin && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      res.setHeader("access-control-allow-origin", origin)
      res.setHeader("access-control-allow-headers", "authorization, content-type")
      res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS")
    }
    const send = (status, body, type = "application/json") => {
      res.writeHead(status, { "content-type": type })
      res.end(type === "application/json" ? JSON.stringify(body) : body)
    }
    if (req.method === "OPTIONS") return send(204, "", "text/plain")
    if (!allowed(req.headers.authorization)) {
      res.setHeader("www-authenticate", 'Basic realm="eve", charset="UTF-8"')
      return send(401, { error: "Password needed." })
    }

    const path = new URL(req.url ?? "/", "http://x").pathname.replace(/\/+$/, "")
    try {
      if (req.method === "GET" && path === "/history") {
        // ponytail: whole list, no paging. One person's metadata stays small; page it past ~10k images.
        return send(200, list.all().map((r) => ({ asset: JSON.parse(r.asset), createdAt: r.created_at })))
      }
      const id = path.startsWith("/history/") ? decodeURIComponent(path.slice(9)) : undefined
      if (req.method === "GET" && id) {
        const row = image.get(id)
        if (!row) return send(404, { error: "No such image." })
        res.setHeader("cache-control", "private, max-age=31536000, immutable")
        return send(200, Buffer.from(row.bytes), row.type)
      }
      if (req.method === "POST" && path === "/history") {
        const asset = JSON.parse(await body(req))
        const match = typeof asset?.src === "string" && DATA_URL.exec(asset.src)
        if (typeof asset?.id !== "string" || !asset.id || asset.id.length > 100 || !match)
          return send(400, { error: "Send an asset with an id and a base64 image data URL." })
        const { src: _src, ...rest } = asset
        const createdAt = new Date().toISOString()
        insert.run(asset.id, match[1], Buffer.from(match[2], "base64"), JSON.stringify(rest), createdAt)
        return send(201, { asset: rest, createdAt })
      }
      return send(404, { error: "Not found." })
    } catch (e) {
      console.error(e)
      return send(e instanceof SyntaxError ? 400 : e.status ?? 500, { error: e.status ? e.message : "History couldn't do that." })
    }
  }
}

function body(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on("data", (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        req.destroy()
        reject(Object.assign(Error("Image too large."), { status: 413 }))
      } else chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

if (import.meta.main) {
  const port = Number(process.env.HISTORY_PORT ?? 2001)
  const host = process.env.HISTORY_HOST ?? "127.0.0.1"
  const db = open(process.env.HISTORY_DB ?? "history.db")
  createServer(handler(db, { user: process.env.EVE_BASIC_USER || "studio", password: process.env.EVE_BASIC_PASSWORD }))
    .listen(port, host, () => console.log(`History on http://${host}:${port}/history`))
}
