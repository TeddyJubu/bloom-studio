// An Elyx adapter: makes a tool `Choice` (src/lib/tools/contract.ts) for ChoiceField, from the
// choices the studio's tools really offer. Only Elyx loads this file; the app never imports it.
// The options are copied here rather than imported from src/lib/tools, which loads the fal.ai code.
import type { Choice } from "../lib/tools/contract"

type Which = "sleeves" | "length" | "collar" | "images" | "upscale-size" | "sketch-or-colour" | "material" | "camera-angles"

const CHOICES: Record<Which, Choice> = {
  sleeves: { id: "sleeves", label: "Sleeves", options: ["Keep", "Sleeveless", "Cap", "Short", "Three-quarter", "Long", "Puff"] },
  length: { id: "length", label: "Length", options: ["Keep", "Mini", "Knee", "Midi", "Maxi"] },
  collar: { id: "collar", label: "Collar", options: ["Keep", "Crew", "V-neck", "Square", "Halter", "Mandarin", "Shirt collar"] },
  images: { id: "count", label: "Images", options: ["1", "2", "3", "4"] },
  "upscale-size": { id: "size", label: "Size", options: ["Sharpen", "2×", "4×"], initial: "2×" },
  "sketch-or-colour": { id: "type", label: "Type", options: ["Sketch", "Color"] },
  material: { id: "material", label: "Material", options: ["Embroidery", "Knit", "Woven jacquard", "Printed cotton", "Denim", "Velvet", "Lace", "Leather emboss"], menu: true },
  "camera-angles": {
    id: "angles", label: "Where the camera goes", menu: true,
    options: ["Three-quarter views (2)", "Sides and back (3)", "All around (7)", "45° right", "90° right", "135° right", "Back", "135° left", "90° left", "45° left", "From above"],
  },
}

export function choice(
  {
    scenario = "sleeves",
  }: {
    /** Which tool choice. The first few show as chips; material and camera angles as a menu. */
    scenario?: Which
  } = {},
): Choice {
  return CHOICES[scenario]
}
