import { httpBasic, localDev } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

// Hosted (friday): a password, because the agent spends the Anthropic key.
// Locally the variable is unset and only localDev() applies.
const password = process.env.EVE_BASIC_PASSWORD

export default eveChannel({
  auth: [...(password ? [httpBasic({ username: process.env.EVE_BASIC_USER || "studio", password })] : []), localDev()],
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
