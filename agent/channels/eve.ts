import { localDev } from "eve/channels/auth"
import { eveChannel } from "eve/channels/eve"

export default eveChannel({
  auth: [localDev()],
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
