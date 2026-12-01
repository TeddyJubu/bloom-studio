export interface ApiKeys { fal: string; claude: string; pexels: string }

const STORE = "image-studio:api-keys:v1"
const text = (v: unknown) => (typeof v === "string" ? v : "")

// ponytail: plain localStorage, fine for one person on their own Mac. Move keys to a server before hosting this.
export function readApiKeys(): ApiKeys {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "{}")
    return { fal: text(v?.fal), claude: text(v?.claude), pexels: text(v?.pexels) }
  }
  catch { return { fal: "", claude: "", pexels: "" } }
}
/** False when the browser won't store them. */
export function saveApiKeys(keys: ApiKeys): boolean {
  try { localStorage.setItem(STORE, JSON.stringify(keys)); return true }
  catch { return false }
}
