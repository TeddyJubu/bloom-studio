import { httpBasic, localDev, type AuthFn } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

// Hosted (friday): a login, because the agent spends the Anthropic key.
// Locally the variable is unset and only localDev() applies.
const password = process.env.EVE_BASIC_PASSWORD

/** Shared accounts (server/history.mjs add-user): the studio server says whether a login is good. */
const studioUser: AuthFn = async (req) => {
  const authorization = req.headers.get("authorization")
  if (!authorization?.startsWith("Basic ")) return null
  const res = await fetch(`http://127.0.0.1:${process.env.HISTORY_PORT ?? 2001}/me`, { headers: { authorization } }).catch(() => null)
  if (!res?.ok) return null
  const { name } = await res.json() as { name: string }
  return { attributes: {}, authenticator: "studio-users", principalId: name, principalType: "user" }
}

export default eveChannel({
  auth: [...(password ? [httpBasic({ username: process.env.EVE_BASIC_USER || "studio", password }), studioUser] : []), localDev()],
  cors: {
    origin: [
      "http://localhost:4173",
      "http://127.0.0.1:4173",
      "http://localhost:4174",
      "http://127.0.0.1:4174",
      "http://localhost:4175",
      "http://127.0.0.1:4175",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ],
    methods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["authorization", "content-type"],
    exposeHeaders: "*",
  },
})
