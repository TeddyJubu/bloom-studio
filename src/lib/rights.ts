import type { Asset, RightsCheck } from "./types"
const ok = (label: string): RightsCheck => ({ allowed: true, label, tone: "ok" })
const no = (label: string, tone: "warn" | "blocked", reason: string): RightsCheck => ({ allowed: false, label, tone, reason })

export function checkRights({ rights, kind }: Asset): RightsCheck {
  if ((kind === "model" || kind === "look") && rights.basis !== "generated" && !rights.personConsent)
    return no("Needs consent", "blocked", "Photos of real people need their consent before the tools use them.")
  switch (rights.basis) {
    case "generated": return ok("AI-generated")
    case "own": return rights.confirmed ? ok("Your image") : no("Unconfirmed", "warn", "Confirm that you own this image.")
    case "public-domain": return rights.confirmed ? ok("Public domain") : no("Unconfirmed", "warn", "Confirm the image is public domain or CC0.")
    case "licensed": return rights.confirmed && rights.license ? ok("Licensed") : no("Licence missing", "warn", "Add the licence and confirm it allows new work.")
    case "web": return rights.confirmed && rights.license ? ok("Permission on file")
      : no("Reference only", "blocked", "Most images online are copyrighted. Get the owner's permission (and note it) or use a licensed image before making a sketch or try-on from it.")
    default: return no("Unknown", "blocked", "Unknown source.")
  }
}
export function firstBlocked(assets: Asset[]) {
  for (const asset of assets) { const check = checkRights(asset); if (!check.allowed) return { asset, check } }
  return null
}
export function combineCredits(assets: Asset[]) {
  const credits = assets.map((a) => a.rights.credit).filter(Boolean)
  return credits.length ? [...new Set(credits)].join(", ") : undefined
}
