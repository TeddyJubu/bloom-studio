import { loadImage, toJpeg } from "../compose"
import { asPng, cutBackdrop, pad } from "../compose-image"
import { toMask } from "../compose-mask"
import { runImage } from "../fal"
import type { Asset, Kind } from "../types"
import { dont, DRAWN, ending, GUARD, made, PRODUCT, together, type Brief, type Outcome, type Slot, type Tool } from "./contract"

export { DRAWN }

const NANO = "fal-ai/nano-banana/edit"
const CUTOUT = "pixelcut/background-removal"
const UPSCALE = "fal-ai/recraft/upscale/crisp"
const BRIA_UPSCALE = "bria/increase-resolution"
const REMOVE = "fal-ai/object-removal/mask"
const NANO_PRICE = "About $0.04 per image"

const PICTURE: Slot = { key: "image", label: "Image", kinds: ["look", "dress"] }
const nano = (prompt: string, image_urls: string[], aspect_ratio = "auto") =>
  runImage(NANO, { prompt, image_urls, aspect_ratio, output_format: "png", sync_mode: true })
/** A garment stays a garment and a photo stays a photo. */
const result = (from: Asset, what: string, src: string, kind: Kind = from.kind, demo = false): Outcome =>
  ({ asset: made(kind, `${from.name} · ${what}`, src, [from]), demo })
const sentence = (note: string) => note.trim().replace(/[.\s]+$/, "")

/** Resizes the painted strokes to the sent JPEG (not the original), then removes what was brushed. */
async function erase(a: Asset, brief: Brief, what: string): Promise<Outcome> {
  const photo = await toJpeg(a.src)
  const { naturalWidth: w, naturalHeight: h } = await loadImage(photo)
  const src = await runImage(REMOVE, {
    image_url: photo,
    mask_url: await toMask(brief.mask!.src, w, h),
    model: "best_quality",
    mask_expansion: 15,
    enable_safety_checker: true,
  })
  return result(a, what, src)
}

const COLOURS = ["Black", "Ivory", "Navy", "Sage", "Terracotta", "Butter yellow", "Cobalt", "Burgundy", "Blush", "Chocolate"]
const COLOURWAYS: [string, string][] = [
  ["muted, earthy", "a muted, earthy colourway"],
  ["bright, saturated", "a bright, saturated colourway"],
  ["dark, tonal", "a dark, tonal colourway"],
]

const BACKDROP: Record<string, string> = {
  "Plain white": "a plain, evenly lit white studio backdrop",
  "Soft grey": "a soft grey studio backdrop with a gentle floor shadow",
  "Sunlit street": "a quiet sunlit city street, softly out of focus",
  Beach: "an empty sandy beach in soft late-afternoon light",
  Garden: "a green garden in soft daylight, softly out of focus",
}
/** Cutting out keeps the photo. Only a redraw can lose pegs or hangers. It may leave a tilt or creases. */
const CUT = "Cut out the photo", REDRAW = "Redraw without pegs"
/** Keeps a paid cut-out even if this browser can't put it on white. */
const onWhite = async (image_url: string) => {
  const cutout = await runImage(CUTOUT, { image_url, output_format: "rgba", sync_mode: true })
  return toJpeg(cutout).then((src) => ({ src, message: undefined }),
    () => ({ src: cutout, message: "The studio couldn't add the white, so this is the cut-out on a transparent background." }))
}
const OWN = "Describe it below"
const SHAPE: Record<string, number> = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "9:16": 9 / 16, "3:2": 3 / 2, "16:9": 16 / 9 }
/** Labels are the ones people pick from. `mono` styles drop the garment's colour; the rest keep it. */
const STYLE: Record<string, { mono?: boolean; look: string }> = {
  "Design Sketch": { mono: true, look: "a fashion designer's quick working sketch in black fineliner: fast contours gone over twice in places, every seam, hem and opening marked, parts of the garment filled with rough black or grey marker strokes, and skin and hair left as line only" },
  "Minimal Outline": { mono: true, look: "a quick, minimal black pen drawing: a few confident, slightly uneven lines with gaps in them for the outer edges and main seams, any print in simple outline, with no shading or fill" },
  "Pencil Sketch": { mono: true, look: "a raw graphite pencil sketch: searching lines, light and heavy pressure, and scribbled hatching in the folds, with a few searching outlines around the body left showing" },
  Illustration: { look: "a hand-inked fashion drawing: dip-pen contours that swell and thin, one uneven wash of flat colour that misses the lines in places, and rough hatching in the folds" },
  "Color Marker": { look: "a quick, loose wax-crayon and marker drawing: each garment scribbled in with broad, uneven strokes of one flat colour that stop short of its edges, so a lot of bare paper shows inside it, with simple features and no highlights or fabric sheen" },
  Watercolor: { look: "a loose watercolour fashion illustration: a few wet, transparent washes that bleed past the lines and leave parts of the garment bare paper, with broken, bold black brush-pen strokes for some edges and folds" },
  "Color Block": { look: "a gouache colour-block drawing: a few large, simple shapes, each one flat opaque colour with wobbly hand-painted edges and dry-brush gaps, no folds, gradients or shading, and quick brush marks for the features" },
}
const styles = (mono: boolean) => Object.keys(STYLE).filter((s) => !!STYLE[s].mono === mono)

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
    id: "white-background", name: "White Background Maker", groups: ["E-commerce Visuals", "Image Editing"],
    description: "Puts clothing, bags, shoes or accessories on white. A cut-out keeps pegs and creases. A redraw removes pegs and hangers, but details can shift.",
    inputs: [{ key: "image", label: "Product photo", kinds: ["dress"] }], makes: "dress", runLabel: "Make white background",
    price: "About $0.02 cut out, or $0.06 redrawn", priceFor: ({ choice }) => (choice.method === REDRAW ? "About $0.06 per image" : "About $0.02 per image"),
    choices: [{ id: "method", label: "Method", options: [CUT, REDRAW] }],
    make: async ({ image: a }, { choice }) => {
      const photo = await toJpeg(a.src), redraw = choice.method === REDRAW
      const product = !redraw ? photo : await nano(
        `Show the main product in this photo (clothing, bag, shoes or accessory) as a shop's catalogue photo: complete, straightened, centred and seen from the same side, on pure white (#ffffff). Remove whatever holds it up or lies around it. Keep its cut, proportions, colour, fabric or material, print and details. ${dont("keep pegs, hangers, lines, hooks or the old background", "add a label, tag, lettering, belt, pockets, hardware or trim", "change the colour or lighten the print", "tint the background or add a horizon")} ${PRODUCT.replace("plain light backdrop", "plain white backdrop")}`, [photo], "3:4")
      // The model's white is slightly off, so a redraw is cut out as well. If that fails, the paid redraw is kept.
      const { src, message } = await onWhite(product).catch((e: Error) => {
        if (!redraw) throw e
        return { src: product, message: `The background may not be pure white. ${e.message}` }
      })
      return { ...result(a, redraw ? "on white, redrawn" : "on white", src), message }
    },
    demo: async ({ image: a }, { choice }) => ({
      ...result(a, "on white", await toJpeg(await cutBackdrop(a.src)), a.kind, true),
      message: `${choice.method === REDRAW ? "The demo can't redraw. " : ""}The demo clears a plain backdrop by its colour. It works best on one garment by itself.`,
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
    description: "Up to 4096 px. 2× and 4× return a JPEG, so use Sharpen on cut-outs to keep them transparent.",
    inputs: [PICTURE], makes: "look", runLabel: "Upscale",
    choices: [{ id: "size", label: "Size", options: ["Sharpen", "2×", "4×"], initial: "2×" }],
    price: "About $0.04 per image, or $0.01 to sharpen",
    priceFor: ({ choice }) => (choice.size === "Sharpen" ? "Less than $0.01 per image" : "About $0.04 per image"),
    make: async ({ image: a }, { choice }) => {
      if (choice.size === "Sharpen") {
        return result(a, "sharpened", await runImage(UPSCALE, { image_url: await asPng(a.src), sync_mode: true, enable_safety_checker: true }))
      }
      const increase = choice.size === "4×" ? 4 : 2
      const max = increase === 4 ? 1024 : 2048
      return result(a, `${increase}×`, await runImage(BRIA_UPSCALE, {
        image_url: await asPng(a.src, max), desired_increase: increase, preserve_color: true, output_type: "jpeg", sync_mode: true,
      }))
    },
  },
  {
    id: "illustration", name: "Fashion Illustration", groups: ["Garment Design", "Image Editing"],
    description: "Redraws a photo or garment as a fashion illustration. A drawing for mood and presentation, not a technical flat.",
    inputs: [PICTURE], makes: "look", runLabel: "Illustrate", price: NANO_PRICE,
    choices: [
      { id: "type", label: "Type", options: ["Sketch", "Color"] },
      { id: "sketch", label: "Style", options: styles(true), menu: true, when: { id: "type", is: "Sketch" } },
      { id: "color", label: "Style", options: styles(false), menu: true, when: { id: "type", is: "Color" } },
    ],
    make: async ({ image: a }, { choice }) => {
      const style = STYLE[choice.type === "Color" ? choice.color : choice.sketch] ?? STYLE["Design Sketch"]
      return result(a, "illustration", await nano(
        `Redraw this whole image by hand as ${style.look}. It is a raw sketch made quickly by a person's hand: lines wobble, overshoot, break and restart, pressure varies, fills miss the edges, and hair, shoes and hems trail off unfinished. Bare paper inside a garment is paper, never skin. ${style.mono ? "" : "Fill all skin with a full layer of the person's own skin tone, exactly as light or dark as in the photo, with no bare paper showing through it. "}Draw anyone's eyes, nose and mouth with a few simple marks. Draw it on plain white paper, and leave the paper bare around the subject. Draw everything in that medium, including the face, hair, skin and clothing: simplified, with visible marks of the medium and no photographic texture. It must not look like a photo, or a photo on a painted background. Keep the garment's cut, print and details${style.mono ? "" : ", its colour, everyone's skin tone and hair colour,"} and the same pose and framing.${style.mono ? " Use only black, white and grey." : ""} ${dont("trace the photo or tidy the lines into clean, digital edges", "leave any photographic part, smooth shading or glossy highlight", "draw a background, floor line, cast shadow or frame", "leave out a person's eyes, nose or mouth", style.mono ? "use any colour, even the garment's own" : "lighten, darken or change anyone's skin tone", "change the garment's design, or add a print or texture it doesn't have", "add a signature, notes or a second figure")} ${DRAWN}`, [await toJpeg(a.src)]), "look")
    },
  },
  {
    id: "smart-recolor", name: "Smart Recolor", groups: ["Image Editing", "Fabric & Pattern"],
    description: "Changes the colour of a garment or pattern while keeping its fabric, texture and folds. The model redraws the picture, so small details can shift.",
    inputs: [{ key: "image", label: "Image", kinds: ["look", "dress", "fabric"] }], makes: "look", runLabel: "Recolour", price: NANO_PRICE,
    choices: [
      { id: "mode", label: "Mode", options: ["One colour", "Three colourways"] },
      { id: "colour", label: "Colour", options: COLOURS, menu: true, when: { id: "mode", is: "One colour" } },
    ],
    note: { label: "What to recolour", placeholder: "e.g. the sweater only" },
    count: ({ choice }) => (choice.mode === "Three colourways" ? 3 : 1),
    make: async ({ image: a }, { note, choice }) => {
      const photo = await toJpeg(a.src)
      const what = sentence(note) || "the main garment or pattern"
      const recolour = (to: string) => nano(
        `Recolour ${what} in this image to ${to}. Change only colour: keep fabric texture, shading, folds, print layout and everything else the same. ${dont("change anything but colour", "leave patches of the old colour", "flatten the shading or texture", "recolour skin, hair or background")} ${ending(a.kind)}`,
        [photo])
      if (choice.mode === "Three colourways") {
        return together(COLOURWAYS.map(([label, target]) => async () => made(a.kind, `${a.name} · ${label}`, await recolour(target), [a])))
      }
      const colour = (COLOURS.includes(choice.colour) ? choice.colour : COLOURS[0]).toLowerCase()
      return result(a, colour, await recolour(colour))
    },
  },
  {
    id: "magic-eraser", name: "Magic Eraser", groups: ["Image Editing"],
    description: "Removes what you brush over and fills in behind it. What's filled in is a guess.",
    inputs: [PICTURE], makes: "look", runLabel: "Erase", price: "Less than $0.01 per image",
    paint: { slot: "image", label: "Brush over what to remove" },
    make: ({ image: a }, brief) => erase(a, brief, "erased"),
  },
  {
    id: "watermark-removal", name: "Watermark Removal", groups: ["Image Editing"],
    description: "Removes your own studio marks or stamps from your own photos and images made here. It doesn't work on images from the web or licensed images.",
    inputs: [PICTURE], makes: "look", runLabel: "Remove mark", price: "Less than $0.01 per image",
    only: ["own", "generated"],
    paint: { slot: "image", label: "Brush over the mark" },
    make: ({ image: a }, brief) => erase(a, brief, "mark removed"),
  },
]
