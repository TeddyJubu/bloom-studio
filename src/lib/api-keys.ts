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

let studioFal = false
/** Set when the studio server runs fal.ai on its own key for this sign-in (see server/history.mjs). */
export const setStudioFal = (on: boolean) => { studioFal = on }
/** Your own key wins; without one, a shared account uses the studio's, within its budget. */
export const usesStudioFal = () => readApiKeys().fal === "" && studioFal
export const hasFal = () => readApiKeys().fal !== "" || studioFal
