import { describe, expect, it } from "vitest"
import { checkRights, combineCredits, firstBlocked } from "./rights"
import type { Asset, Rights } from "./types"
const make = (rights: Partial<Rights>, kind: Asset["kind"] = "dress"): Asset =>
  ({ id: "x", kind, name: "X", src: "", aiGenerated: false, rights: { basis: "own", confirmed: false, ...rights } })
describe("checkRights", () => {
  it.each<[string, Asset, boolean, string, string]>([
    ["generated", make({ basis: "generated" }), true, "AI-generated", "ok"],
    ["own confirmed", make({ confirmed: true }), true, "Your image", "ok"],
    ["own", make({}), false, "Unconfirmed", "warn"],
    ["pd confirmed", make({ basis: "public-domain", confirmed: true }), true, "Public domain", "ok"],
    ["pd", make({ basis: "public-domain" }), false, "Unconfirmed", "warn"],
    ["licensed", make({ basis: "licensed", confirmed: true, license: "Stock" }), true, "Licensed", "ok"],
    ["licensed no license", make({ basis: "licensed", confirmed: true }), false, "Licence missing", "warn"],
    ["licensed unconfirmed", make({ basis: "licensed", license: "Stock" }), false, "Licence missing", "warn"],
    ["web", make({ basis: "web", confirmed: true, license: "Email" }), true, "Permission on file", "ok"],
    ["web no license", make({ basis: "web", confirmed: true }), false, "Reference only", "blocked"],
    ["web unconfirmed", make({ basis: "web", license: "Email" }), false, "Reference only", "blocked"],
    ["unknown", make({ basis: "nope" as never, confirmed: true }), false, "Unknown", "blocked"],
    ["model no consent", make({ confirmed: true }, "model"), false, "Needs consent", "blocked"],
    ["model consent", make({ confirmed: true, personConsent: true }, "model"), true, "Your image", "ok"],
    ["model consent, unconfirmed", make({ personConsent: true }, "model"), false, "Unconfirmed", "warn"],
    ["photo no consent", make({ confirmed: true }, "look"), false, "Needs consent", "blocked"],
    ["photo consent", make({ confirmed: true, personConsent: true }, "look"), true, "Your image", "ok"],
    ["generated model", make({ basis: "generated" }, "model"), true, "AI-generated", "ok"],
  ])("%s", (_n, a, allowed, label, tone) => expect(checkRights(a)).toMatchObject({ allowed, label, tone }))
})
it("finds the first blocked asset", () => {
  const bad = make({})
  expect(firstBlocked([make({ confirmed: true }), bad])?.asset).toBe(bad)
  expect(firstBlocked([make({ confirmed: true })])).toBeNull()
})
it("combines credits without duplicates", () => {
  expect(combineCredits([make({ credit: "A" }), make({ credit: "B" }), make({ credit: "A" })])).toBe("A, B")
  expect(combineCredits([make({})])).toBeUndefined()
})
