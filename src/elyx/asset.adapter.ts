// An Elyx adapter: makes an `Asset` (src/lib/types.ts) from a few plain props, so components that
// take one or a list of them (RightsPanel, AssetGrid, AssetActions…) render with real library
// pictures and can be edited in Elyx's inspector. Only Elyx loads this file; the app never imports it.
import type { Asset, Kind, Rights } from "../lib/types"
// Imported rather than written as "fashion/…" paths: Elyx only draws images a module imports.
import modelAva from "../../public/fashion/model-ava.png"
import modelMei from "../../public/fashion/model-mei.png"
import modelZara from "../../public/fashion/model-zara.png"
import dressSlip from "../../public/fashion/dress-slip.png"
import dressWrap from "../../public/fashion/dress-wrap.png"
import sketchWrap from "../../public/fashion/sketch-wrap.svg"
import fabricFloral from "../../public/fashion/fabric-floral.svg"
import fabricGingham from "../../public/fashion/fabric-gingham.svg"
import fabricDenim from "../../public/fashion/fabric-denim.svg"
import lookAvaSlip from "../../public/fashion/tryon-ava-slip.png"
import lookZaraWrap from "../../public/fashion/tryon-zara-wrap.png"

type Picture =
  | "ava" | "mei" | "zara"
  | "emerald-slip" | "lavender-wrap"
  | "wrap-dress-flat"
  | "poppy-floral" | "lilac-gingham" | "indigo-denim"
  | "ava-in-emerald-slip" | "zara-in-lavender-wrap"

/** The pictures of the studio's own library (src/lib/data.ts). */
const PICTURES: Record<Picture, { kind: Kind; name: string; src: string }> = {
  ava: { kind: "model", name: "Ava", src: modelAva },
  "emerald-slip": { kind: "dress", name: "Emerald slip", src: dressSlip },
  "poppy-floral": { kind: "fabric", name: "Poppy floral", src: fabricFloral },
  "ava-in-emerald-slip": { kind: "look", name: "Ava in Emerald slip", src: lookAvaSlip },
  "wrap-dress-flat": { kind: "sketch", name: "Wrap dress flat", src: sketchWrap },
  mei: { kind: "model", name: "Mei", src: modelMei },
  "lavender-wrap": { kind: "dress", name: "Lavender wrap", src: dressWrap },
  "lilac-gingham": { kind: "fabric", name: "Lilac gingham", src: fabricGingham },
  "zara-in-lavender-wrap": { kind: "look", name: "Zara in Lavender wrap", src: lookZaraWrap },
  zara: { kind: "model", name: "Zara", src: modelZara },
  "indigo-denim": { kind: "fabric", name: "Indigo denim", src: fabricDenim },
}
/** A list shows the pictures of the same kind in turn, as the library's grids do, one per kind. */
function nth(picture: Picture, index: number): Picture {
  const same = (Object.keys(PICTURES) as Picture[]).filter((key) => PICTURES[key].kind === PICTURES[picture].kind)
  return same[(same.indexOf(picture) + index) % same.length]
}

type Source = "made-in-studio" | "owned" | "unconfirmed" | "licensed" | "licence-missing" | "found-online" | "no-consent"

/** Each source is a whole rights record, as the add-image dialog saves it; checkRights() turns it into the badge. */
function rightsFor(source: Source): Rights {
  switch (source) {
    case "made-in-studio": return { basis: "generated", confirmed: true }
    case "owned": return { basis: "own", confirmed: true, credit: "Studio sketchbook", personConsent: true }
    case "unconfirmed": return { basis: "own", confirmed: false, personConsent: true }
    case "licensed": return { basis: "licensed", confirmed: true, license: "CC BY 4.0", credit: "Lena Park", sourceUrl: "https://www.pexels.com/photo/1234567/", personConsent: true }
    case "licence-missing": return { basis: "licensed", confirmed: true, credit: "Lena Park", personConsent: true }
    case "found-online": return { basis: "web", confirmed: false, sourceUrl: "https://www.pinterest.com/pin/1234567/", personConsent: true }
    case "no-consent": return { basis: "own", confirmed: true, personConsent: false }
  }
}

export function asset(
  {
    picture = "ava",
    source = "made-in-studio",
  }: {
    /** Which library picture, and so its kind and name. In a list, the next items take the other pictures of its kind. */
    picture?: Picture
    /** Where the image came from: sets the rights badge (AI-generated, Your image, Reference only, Needs consent…). */
    source?: Source
  } = {},
  index = 0,
): Asset {
  const key = nth(picture, index)
  const { kind, name, src } = PICTURES[key]
  const made = source === "made-in-studio"
  return {
    // Not a library id, so user-only actions (Edit rights, Remove image) show for uploaded sources.
    id: `${made ? "result" : "upload"}-${key}-${index}`,
    kind,
    name,
    src,
    rights: rightsFor(source),
    aiGenerated: made,
  }
}
