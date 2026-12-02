// Studio server, one SQLite file: users, each user's History (image bytes included, so nothing expires),
// and fal.ai on the studio's own key, charged against each user's budget.
//   node server/history.mjs                                   serve
//   node server/history.mjs add-user <name> <dollars|unlimited>   password on stdin; re-run to change it
//   node server/history.mjs users                             list budgets and spend
// The owner is EVE_BASIC_USER / EVE_BASIC_PASSWORD, the agent's login, with no budget. Without a password
// (locally) everyone is the owner. The realm matches eve's, so one login covers the agent too.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import { DatabaseSync } from "node:sqlite"
import { checkWith } from "../src/lib/haiku-check.mjs"
import { prepareFalInput } from "../src/lib/fal-upload.mjs"

const MAX_BODY = 60 * 1024 * 1024
const DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/
const NAME = /^[a-z0-9_.-]{1,40}$/i
const FAL_TIMEOUT = 180_000

/**
 * The most one request can cost, in millionths of a dollar (fal.ai prices checked 2026-12-02).
 * Charged before the request, refunded if fal.ai refuses it. Endpoints not listed are refused.
 */
export const PRICES = {
  "openai/gpt-image-2.6/flare/text-to-image": 100_000, // tokens: about $0.04-0.05 of output at high, plus reasoning
  "openai/gpt-image-2.6/flare/edit": 150_000, // plus up to three reference images at $8 per million tokens
  "bria/fibo-edit/sketch_to_colored_image": 40_000,
  "bria/fibo-edit-1.5/virtual-try-on": 40_000,
  "pixelcut/background-removal": 16_000,
  "fal-ai/qwen-image-edit-2511-multiple-angles": 35_000, // per megapixel; the studio sends at most 1
  "fal-ai/recraft/upscale/crisp": 4_000,
  "fal-ai/recraft/vectorize": 10_000,
  "fal-ai/z-image/turbo/tiling/lora": 25_000, // square_hd, 1 megapixel
  "fal-ai/flux-2/klein/4b/edit": 10_000, // per megapixel; drafts are under 1
  "fal-ai/object-removal/mask": 6_000,
  "bria/increase-resolution": 40_000,
  "ideogram/v4/tiling": 40_000,
}
const dollars = (micros) => micros == null ? null : micros / 1_000_000

export function open(file, owner = "studio") {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout = 3000;
  CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    bytes BLOB NOT NULL,
    asset TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    name TEXT PRIMARY KEY,
    password TEXT NOT NULL,
    budget INTEGER,
    spent INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`)
  // Images saved before there were users belong to the owner.
  if (!db.prepare("SELECT name FROM pragma_table_info('images')").all().some((c) => c.name === "owner")) {
    db.exec("ALTER TABLE images ADD COLUMN owner TEXT NOT NULL DEFAULT ''")
    db.prepare("UPDATE images SET owner = ? WHERE owner = ''").run(owner)
  }
  db.exec("DROP INDEX IF EXISTS images_created; CREATE INDEX IF NOT EXISTS images_owner ON images (owner, created_at)")
  return db
}

const hash = (password, salt = randomBytes(16).toString("hex")) => `scrypt:${salt}:${scryptSync(password, salt, 32).toString("hex")}`
function matches(password, stored) {
  const [, salt, digest] = stored.split(":")
  return timingSafeEqual(Buffer.from(digest, "hex"), scryptSync(password, salt, 32))
}
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

/** Adds a user, or changes their password and budget. What they've spent is kept. */
export function addUser(db, name, password, budgetDollars) {
  if (!NAME.test(name)) throw Error("Names are 1-40 letters, digits, dots, dashes or underscores.")
  if (password.length < 6) throw Error("Use a password of at least 6 characters.")
  if (budgetDollars !== null && !(budgetDollars > 0)) throw Error("The budget is a number of dollars, or unlimited.")
  const now = new Date().toISOString()
  db.prepare(`INSERT INTO users (name, password, budget, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (name) DO UPDATE SET password = excluded.password, budget = excluded.budget, updated_at = excluded.updated_at`)
    .run(name, hash(password), budgetDollars === null ? null : Math.round(budgetDollars * 1_000_000), now, now)
}

/** `check(job)` is Haiku looking at a finished picture (see src/lib/haiku-check.mjs); left out, /check is off. */
export function handler(db, { owner = "studio", password, falKey, fetchFal = fetch, check } = {}) {
  const list = db.prepare("SELECT asset, created_at FROM images WHERE owner = ? ORDER BY created_at DESC, rowid DESC")
  const image = db.prepare("SELECT type, bytes FROM images WHERE id = ? AND owner = ?")
  const insert = db.prepare("INSERT OR IGNORE INTO images (id, type, bytes, asset, created_at, owner) VALUES (?, ?, ?, ?, ?, ?)")
  const user = db.prepare("SELECT name, password, budget, spent FROM users WHERE name = ?")
  const reserve = db.prepare("UPDATE users SET spent = spent + ?, updated_at = ? WHERE name = ? AND (budget IS NULL OR spent + ? <= budget)")
  const refund = db.prepare("UPDATE users SET spent = MAX(spent - ?, 0), updated_at = ? WHERE name = ?")
  // ponytail: scrypt is slow on purpose, so a login is checked once per server run. A changed password needs a restart.
  const verified = new Map()

  /** The signed-in name, or null. */
  const who = (header = "") => {
    if (!password) return owner
    if (verified.has(header)) return verified.get(header)
    const m = /^Basic ([A-Za-z0-9+/=]+)$/.exec(header)
    const text = m ? Buffer.from(m[1], "base64").toString("utf8") : ""
    if (!text.includes(":")) return null
    const name = text.slice(0, text.indexOf(":")), given = text.slice(text.indexOf(":") + 1)
    const row = name === owner ? null : user.get(name)
    const ok = name === owner ? same(given, password) : !!row && matches(given, row.password)
    if (ok) verified.set(header, name)
    return ok ? name : null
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
      // Text and bytes go out as they are (fal.ai's reply is already JSON); only objects are encoded.
      res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body))
    }
    if (req.method === "OPTIONS") return send(204, "", "text/plain")
    const name = who(req.headers.authorization)
    if (!name) {
      res.setHeader("www-authenticate", 'Basic realm="eve", charset="UTF-8"')
      return send(401, { error: "Sign in to use the studio." })
    }

    const path = new URL(req.url ?? "/", "http://x").pathname.replace(/\/+$/, "")
    try {
      if (req.method === "GET" && path === "/me") {
        const row = name === owner ? null : user.get(name)
        return send(200, { name, budget: dollars(row?.budget), spent: dollars(row?.spent ?? 0), fal: !!falKey })
      }
      if (req.method === "GET" && path === "/history") {
        // ponytail: whole list, no paging. One person's metadata stays small; page it past ~10k images.
        return send(200, list.all(name).map((r) => ({ asset: JSON.parse(r.asset), createdAt: r.created_at })))
      }
      const id = path.startsWith("/history/") ? decodeURIComponent(path.slice(9)) : undefined
      if (req.method === "GET" && id) {
        const row = image.get(id, name)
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
        insert.run(asset.id, match[1], Buffer.from(match[2], "base64"), JSON.stringify(rest), createdAt, name)
        return send(201, { asset: rest, createdAt })
      }
      if (req.method === "POST" && path.startsWith("/fal/")) return await fal(name, path.slice(5), req, send)
      if (req.method === "POST" && path === "/check") {
        // ponytail: not charged to the budget. A Haiku look costs well under a cent; charge it if that changes.
        if (!check) return send(404, { error: "The studio can't check pictures." })
        const job = JSON.parse(await body(req))
        if (typeof job?.result !== "string" || typeof job.request !== "string" || !(job.inputs === undefined || Array.isArray(job.inputs)))
          return send(400, { error: "Send a result, a request and the input images." })
        return send(200, { problem: await check({ result: job.result, request: job.request, inputs: job.inputs ?? [] }) })
      }
      return send(404, { error: "Not found." })
    } catch (e) {
      console.error(e)
      return send(e instanceof SyntaxError ? 400 : e.status ?? 500, { error: e.status ? e.message : "The studio server couldn't do that." })
    }
  }

  async function fal(name, model, req, send) {
    if (!falKey) return send(404, { error: "The studio has no fal.ai key. Add your own in Settings." })
    const cost = PRICES[model]
    if (!cost) return send(400, { error: `${model} isn't open on the studio's key.` })
    let input = await body(req)
    const parsed = model === "bria/increase-resolution" ? JSON.parse(input) : null
    if (model === "bria/increase-resolution" && (!parsed || typeof parsed !== "object" || Array.isArray(parsed)))
      return send(400, { error: "Send an image input object." })
    const charged = name !== owner
    if (charged && reserve.run(cost, new Date().toISOString(), name, cost).changes === 0) {
      const row = user.get(name)
      return send(402, { error: `Out of fal.ai credit: $${dollars(row.spent).toFixed(2)} of $${dollars(row.budget).toFixed(2)} used.` })
    }
    if (parsed) {
      try { input = JSON.stringify(await prepareFalInput(model, parsed, falKey, fetchFal)) }
      catch {
        if (charged) refund.run(cost, new Date().toISOString(), name)
        return send(502, { error: "Couldn't upload the image to fal.ai. No upscale was requested." })
      }
    }
    let res
    try {
      res = await fetchFal(`https://fal.run/${model}`, {
        method: "POST",
        headers: { authorization: `Key ${falKey}`, "content-type": "application/json" },
        body: input,
        signal: AbortSignal.timeout(FAL_TIMEOUT),
      })
    } catch {
      // Kept charged: fal.ai may have made (and billed) the image anyway.
      return send(504, { error: "fal.ai took too long. It may still charge for this image." })
    }
    const text = await res.text()
    if (!res.ok && charged) refund.run(cost, new Date().toISOString(), name)
    // The browser must never see fal.ai's 401 as a sign-in request.
    if (res.status === 401 || res.status === 403) return send(502, { error: "fal.ai rejected the studio's key." })
    return send(res.status, text, "application/json")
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
        reject(Object.assign(Error("Request too large."), { status: 413 }))
      } else chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

if (import.meta.main) {
  const owner = process.env.EVE_BASIC_USER || "studio"
  const db = open(process.env.HISTORY_DB ?? "history.db", owner)
  const [command, name, budget] = process.argv.slice(2)
  if (command === "add-user") {
    if (!name || !budget) throw Error("Usage: add-user <name> <dollars|unlimited>, password on stdin")
    if (name === owner) throw Error(`${owner} is the owner's login; change it in .env instead.`)
    addUser(db, name, readFileSync(0, "utf8").trim(), budget === "unlimited" ? null : Number(budget))
    console.log(`Saved ${name}. Restart the server if you changed an existing password.`)
  } else if (command === "users") {
    for (const u of db.prepare("SELECT name, budget, spent FROM users ORDER BY name").all())
      console.log(`${u.name}\t$${dollars(u.spent).toFixed(2)} of ${u.budget == null ? "unlimited" : `$${dollars(u.budget).toFixed(2)}`}`)
  } else {
    const port = Number(process.env.HISTORY_PORT ?? 2001)
    const host = process.env.HISTORY_HOST ?? "127.0.0.1"
    const { default: Anthropic } = await import("@anthropic-ai/sdk")
    const claude = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null
    const check = claude ? (job) => checkWith(claude, job) : undefined
    createServer(handler(db, { owner, password: process.env.EVE_BASIC_PASSWORD, falKey: process.env.FAL_KEY, check }))
      .listen(port, host, () => console.log(`Studio server on http://${host}:${port}`))
  }
}
