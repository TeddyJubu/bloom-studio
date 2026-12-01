import { toJpeg } from "../compose"
import { asPng, cutBackdrop, pad } from "../compose-image"
import { runImage } from "../fal"
import type { Asset, Kind } from "../types"
import { dont, GUARD, made, PRODUCT, type Outcome, type Slot, type Tool } from "./contract"

const NANO = "fal-ai/nano-banana/edit"
const CUTOUT = "pixelcut/background-removal"
const UPSCALE = "fal-ai/recraft/upscale/crisp"
const NANO_PRICE = "About $0.04 per image"

/** GUARD for drawings: an unchanged face would have to stay a photo. Everything else in it still applies. */
export const DRAWN = GUARD.replace("keeps their face and body unchanged", "keeps their likeness, pose and body proportions")
const PICTURE: Slot = { key: "image", label: "Image", kinds: ["look", "dress"] }
const nano = (prompt: string, image_urls: string[], aspect_ratio = "auto") =>
  runImage(NANO, { prompt, image_urls, aspect_ratio, output_format: "png", sync_mode: true })
/** A garment stays a garment and a photo stays a photo. */
const result = (from: Asset, what: string, src: string, kind: Kind = from.kind, demo = false): Outcome =>
  ({ asset: made(kind, `${from.name} · ${what}`, src, [from]), demo })
const sentence = (note: string) => note.replace(/[.\s]+$/, "")

const BACKDROP: Record<string, string> = {
  "Plain white": "a plain, evenly lit white studio backdrop",
  "Soft grey": "a soft grey studio backdrop with a gentle floor shadow",
  "Sunlit street": "a quiet sunlit city street, softly out of focus",
  Beach: "an empty sandy beach in soft late-afternoon light",
  Garden: "a green garden in soft daylight, softly out of focus",
}
const OWN = "Describe it below"
const SHAPE: Record<string, number> = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "9:16": 9 / 16, "3:2": 3 / 2, "16:9": 16 / 9 }
const MEDIUM: Record<string, string> = {
  Pencil: "a loose graphite pencil fashion sketch on white paper",
  Watercolour: "a watercolour fashion illustration with soft washes on white paper",
  Marker: "a fashion marker rendering with confident strokes on white paper",
  "Ink line": "a black ink line drawing with no shading on white paper",
}

export const image: Tool[] = [
  {
    id: "image-editor", name: "AI Fashion Image Editor", groups: ["Image Editing"],
    description: "Changes what you describe and keeps the rest. The model redraws the whole picture, so small details can shift.",
    inputs: [PICTURE], makes: "look", runLabel: "Edit image", price: NANO_PRICE,
    note: { label: "What to change", placeholder: "e.g. make the coat navy (no brand names or logos)", required: true },
    make: async ({ image: a }, { note }) => result(a, "edited", await nano(
      `Edit this fashion image. Make only this change: ${sentence(note)}. Keep everything else the same, including framing, light and background. ${dont("leave any of the old version showing under, over or beside the change", "change anything that wasn't asked for", "crop, zoom or shift the picture", "change the person's pose or expression")} ${GUARD}`, [await toJpeg(a.src)])),
  },
  {
    id: "extractor", name: "Clothing Extractor", groups: ["Garment Design", "Image Editing"],
    description: "Shows one garment from a photo by itself, without the person. Hidden parts are the model's guess.",
    inputs: [{ key: "image", label: "Photo", kinds: ["look"] }], makes: "dress", runLabel: "Extract garment", price: NANO_PRICE,
    note: { label: "Which garment", placeholder: "e.g. the jacket" },
    make: async ({ image: a }, { note }) => result(a, "garment", await nano(
      `Take ${note ? `this garment from the photo: ${sentence(note)}` : "the main garment from the photo"}. Show only that garment, front view, as if photographed empty. Keep its cut, colour, fabric, print and details. Leave out the person, every body part and everything else. ${dont("keep other clothes, layers, shoes, jewellery or bags", "keep the photo's background, shadow of the person or pose", "invent sleeves, straps or details that aren't visible", "change the colour, print or length")} ${PRODUCT}`,
      [await toJpeg(a.src)], "3:4"), "dress"),
  },
  {
    id: "background-remover", name: "Background Remover", groups: ["Image Editing", "E-commerce Visuals"],
    description: "Cuts out the subject on a transparent background.",
    inputs: [PICTURE], makes: "look", runLabel: "Remove background", price: "About $0.02 per image",
    make: async ({ image: a }) => result(a, "cut out", await runImage(CUTOUT, { image_url: await toJpeg(a.src), output_format: "rgba", sync_mode: true })),
    demo: async ({ image: a }) => ({
      ...result(a, "cut out", await cutBackdrop(a.src), a.kind, true),
      message: "The demo clears a plain backdrop by its colour. It works best on one garment by itself.",
    }),
  },
  {
    id: "background-changer", name: "Background Changer", groups: ["Image Editing", "E-commerce Visuals"],
    description: "Puts the subject in front of a new background. The model redraws the picture, so small details can shift.",
    inputs: [PICTURE], makes: "look", runLabel: "Change background", price: NANO_PRICE,
    choices: [{ id: "backdrop", label: "Background", options: [...Object.keys(BACKDROP), OWN] }],
    note: { label: "Your background or extra detail", placeholder: "e.g. a white gallery with tall windows" },
    count: ({ note, choice }) => (choice.backdrop === OWN && !note ? 0 : 1),
    make: async ({ image: a }, { note, choice }) => {
      const scene = [BACKDROP[choice.backdrop], sentence(note)].filter(Boolean).join(", ")
      return result(a, "new background", await nano(
        `Replace only the background of this image with ${scene}. Keep the subject's position, size, pose and clothing the same, and match the light to the new background. ${dont("leave any of the old background, its shadow or a halo around the subject", "let the background show through the subject", "change, crop or resize the subject", "add people, animals or objects in front of the subject")} ${GUARD}`, [await toJpeg(a.src)]))
    },
  },
  {
    id: "extender", name: "Image Extender", groups: ["Image Editing"],
    description: "Fills in around a picture to make a wider or taller one. The added parts are invented, and the original can shift slightly.",
    inputs: [PICTURE], makes: "look", runLabel: "Extend image", price: NANO_PRICE,
    choices: [{ id: "shape", label: "New shape", options: Object.keys(SHAPE), initial: "16:9" }],
    make: async ({ image: a }, { choice }) => {
      const shape = Object.hasOwn(SHAPE, choice.shape) ? choice.shape : "16:9"
      return result(a, shape, await nano(
        `The middle of this picture is the original. The smeared bands at its edges are placeholders. Replace the bands completely with a natural continuation of the scene, matching its colour, light and grain so no seam or darker area shows. Keep the original the same size, in the same place and unchanged. ${dont("add people", "leave smears, stripes, seams, frames or blurred bands", "mirror or repeat the subject", "move, crop, resize or redraw the original")} ${GUARD}`,
        [await pad(a.src, SHAPE[shape])], shape))
    },
  },
  {
    id: "upscaler", name: "Image Upscaler", groups: ["Image Editing", "E-commerce Visuals"],
    description: "Enlarges and sharpens a picture. Detail it adds is a guess, and very large pictures are reduced to 2048 px first.",
    inputs: [PICTURE], makes: "look", runLabel: "Upscale", price: "Less than $0.01 per image",
    make: async ({ image: a }) => result(a, "upscaled", await runImage(UPSCALE, { image_url: await asPng(a.src), sync_mode: true, enable_safety_checker: true })),
  },
  {
    id: "illustration", name: "Fashion Illustration", groups: ["Garment Design", "Image Editing"],
    description: "Redraws a photo or garment as a fashion illustration. A drawing for mood and presentation, not a technical flat.",
    inputs: [PICTURE], makes: "look", runLabel: "Illustrate", price: NANO_PRICE,
    choices: [{ id: "medium", label: "Style", options: Object.keys(MEDIUM) }],
    make: async ({ image: a }, { choice }) => result(a, "illustration", await nano(
      `Redraw this whole image by hand as ${MEDIUM[choice.medium] ?? MEDIUM.Pencil}. Draw everything in that medium, including the face, hair, skin and clothing: simplified, with visible marks of the medium and no photographic texture. It must not look like a photo, or a photo on a painted background. Keep the garment's cut, print and details${choice.medium === "Ink line" || choice.medium === "Pencil" ? "" : ", its colour"} and the same pose and framing. ${dont("leave any photographic part", "put a photo on a painted background", "change the garment's design", "add a signature, notes or a second figure")} ${DRAWN}`, [await toJpeg(a.src)]), "look"),
  },
]
