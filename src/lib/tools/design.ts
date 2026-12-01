import { toJpeg } from "../compose"
import { DEFAULT_SETTINGS } from "../data"
import { editImage, runImage, textToImage } from "../fal"
import type { Asset } from "../types"
import { dont, made, PRODUCT, together, type Outcome, type Slot, type Tool } from "./contract"

const NANO = "fal-ai/nano-banana/edit"
const RATIO = "3:4"
const MAI_PRICE = "About $0.04-0.07 per image", NANO_PRICE = "About $0.04 per image"

const BACK = PRODUCT.replace("photo of the garment", "photo of the back of the garment")
const KEEP_LOOK = "Keep its colour, fabric, print and details."
const garment = (key: string, label: string): Slot => ({ key, label, kinds: ["dress"] })
const DRESS = garment("dress", "Garment")
const base = { groups: ["Garment Design"], makes: "dress" } satisfies Partial<Tool>
const extra = (label: string, note: string) => (note ? ` ${label}: ${note}.` : "")
const images = ({ choice }: { choice: Record<string, string> }) => Number(choice.count)

/** MAI edits of one garment, one paid request per `[name, prompt]`. */
async function edits(from: Asset, jobs: [string, string][], ending = PRODUCT): Promise<Outcome> {
  const src = await toJpeg(from.src)
  return together(jobs.map(([name, prompt]) => async () =>
    made("dress", `${from.name} · ${name}`, await editImage(`${prompt} ${ending}`, [src], RATIO), [from])))
}
async function blend(name: string, prompt: string, from: Asset[]): Promise<Outcome> {
  const image_urls = await Promise.all(from.map((a) => toJpeg(a.src)))
  const src = await runImage(NANO, { prompt: `${prompt} ${PRODUCT}`, image_urls, aspect_ratio: RATIO, output_format: "png", sync_mode: true })
  return { asset: made("dress", name, src, from), demo: false }
}

const STRENGTH: Record<string, string> = {
  Subtle: "Borrow only small touches of the style, so the garment still reads as the original.",
  Balanced: "Mix the style and the original garment evenly.",
  Bold: "Let the style lead, keeping only the garment's basic type and cut.",
}
const RELATED: [string, string][] = [
  ["new neckline", "a version with a different neckline"],
  ["new length", "a version with a clearly different length"],
  ["separates", "two-piece separates"],
  ["evening", "an evening version"],
]
const SHAPE: Record<string, string> = {
  Fitted: "fitted, cut close from shoulder to hem",
  Hourglass: "hourglass, with a defined waist and fuller bust and hip",
  "A-line": "A-line, narrow at the top and widening evenly to the hem",
  Boxy: "boxy, straight and square with no waist shaping",
  Oversized: "oversized, with dropped shoulders and generous volume",
  Cocoon: "cocoon, rounded through the middle and narrowing to the hem",
  Empire: "empire, seamed just under the bust and falling loose below",
}
const SET = ["Skirt", "Trousers", "Jacket", "Top"]
const pieces = (piece: string) => (piece === "Full set" ? SET : SET.filter((p) => p === piece))
const REDESIGN = [
  { id: "collar", label: "Collar", options: ["Keep", "Crew", "V-neck", "Square", "Halter", "Mandarin", "Shirt collar"] },
  { id: "sleeves", label: "Sleeves", options: ["Keep", "Sleeveless", "Cap", "Short", "Three-quarter", "Long", "Puff"] },
  { id: "length", label: "Length", options: ["Keep", "Mini", "Knee", "Midi", "Maxi"] },
]
const changes = (choice: Record<string, string>) =>
  REDESIGN.flatMap(({ id, label }) => (choice[id] && choice[id] !== "Keep" ? [`${label.toLowerCase()}: ${choice[id].toLowerCase()}`] : []))

export const design: Tool[] = [
  {
    ...base, id: "text-to-image", name: "Text-to-Image", description: "Makes garment ideas from a written description.",
    inputs: [], runLabel: "Generate", price: MAI_PRICE, count: images,
    note: { label: "Describe the garment", placeholder: "Bias-cut slip dress in sage silk satin", required: true },
    choices: [{ id: "count", label: "Images", options: ["1", "2", "3", "4"] }],
    make: async (_, brief) => together(Array.from({ length: images(brief) }, () => async () => {
      const out = await textToImage(`${brief.note}. ${dont("show more than one garment or view", "add layers, belts or accessories that weren't described")} ${PRODUCT}`, { ...DEFAULT_SETTINGS, ratio: RATIO, count: 1 })
      return made("dress", brief.note.slice(0, 32), out.images[0], [])
    })),
  },
  {
    ...base, id: "collage", name: "Fashion Collage",
    description: "Combines a garment with one or two inspirations in a single design. The result is a visual composition, not a pattern.",
    inputs: [garment("base", "Base garment"),
      { key: "inspiration", label: "Inspiration", kinds: ["dress", "look", "fabric", "sketch"] },
      { key: "inspiration2", label: "Second inspiration", kinds: ["dress", "look", "fabric", "sketch"], optional: true }],
    runLabel: "Make collage", price: NANO_PRICE,
    note: { label: "What to combine", placeholder: "Sleeves from the inspiration, colour from the base" },
    make: ({ base: b, inspiration, inspiration2 }, { note }) => blend(`${b.name} collage`,
      `Image 1 is the base garment. Every other image is inspiration. Design one new garment that keeps the base's type and overall shape and combines it with parts, fabrics and details from the inspiration.${extra("What to combine", note)} ${dont("place the images side by side or paste cut-outs", "show more than one garment", "leave visible joins between the parts", "copy a person or background from any image")}`,
      inspiration2 ? [b, inspiration, inspiration2] : [b, inspiration]),
  },
  {
    ...base, id: "style-fusion", name: "Style Fusion",
    description: "Redraws a garment in the style of another image. Strength is only wording in the prompt: the model can't weigh style against content precisely.",
    inputs: [garment("content", "Garment"), { key: "style", label: "Style reference", kinds: ["dress", "look", "fabric"] }],
    runLabel: "Fuse styles", price: NANO_PRICE,
    choices: [{ id: "strength", label: "Strength", options: Object.keys(STRENGTH), initial: "Balanced" }],
    make: ({ content, style }, { choice }) => blend(`${content.name} in the style of ${style.name}`,
      `Image 1 is a garment. Image 2 is a style reference. Redesign the garment from image 1 using the colours, textures, motifs and mood of image 2. ${STRENGTH[choice.strength] ?? STRENGTH.Balanced} ${dont("use letters, words, numbers, symbols or signs, even where image 2 shows them", "copy the person, place or background from image 2 as a scene", "change the type of garment", "show more than one garment")}`,
      [content, style]),
  },
  {
    ...base, id: "style-extension", name: "Style Extension", description: "Makes related designs that could sit in the same collection.",
    inputs: [DRESS], runLabel: "Extend", price: MAI_PRICE, count: images,
    note: { label: "Direction", placeholder: "Resort collection, lighter fabrics" },
    choices: [{ id: "count", label: "Designs", options: ["2", "3", "4"] }],
    make: ({ dress }, brief) => edits(dress, RELATED.slice(0, images(brief)).map(([name, what]) => [name,
      `Design a new piece from the same collection as this garment: ${what}. Keep the same colour story, fabric and design language, but make it clearly a different design.${extra("Direction", brief.note)} ${dont("repeat the original design", "only change its colour", "show the original beside it", "show several designs in one image")}`])),
  },
  {
    ...base, id: "redesign", name: "Garment Redesign", description: "Changes the collar, sleeves or length and keeps the rest of the garment.",
    inputs: [DRESS], runLabel: "Redesign", price: MAI_PRICE, choices: REDESIGN,
    note: { label: "Other changes", placeholder: "Add patch pockets" },
    count: ({ note, choice }) => (note || changes(choice).length ? 1 : 0),
    make: ({ dress }, { note, choice }) => edits(dress, [[changes(choice).join(", ") || note.slice(0, 32),
      `Redesign this garment. Make only these changes: ${[...changes(choice), note].filter(Boolean).join("; ")}. Keep everything else exactly the same, including colour, fabric, print and details. ${dont("leave any of the old version showing under or beside a changed part: no old collar, sleeves, cuffs or hem", "change parts that aren't listed", "simply crop or resize the picture")}`]]),
  },
  {
    ...base, id: "silhouette", name: "Reshape Silhouette", description: "Changes the shape of the garment, never a person's body.",
    inputs: [DRESS], runLabel: "Reshape", price: MAI_PRICE, choices: [{ id: "shape", label: "Silhouette", options: Object.keys(SHAPE) }],
    make: ({ dress }, { choice }) => edits(dress, [[choice.shape.toLowerCase(), `Recut this garment so its silhouette is ${SHAPE[choice.shape]}. Change only the garment's shape. ${KEEP_LOOK} ${dont("just stretch or squash the picture", "distort buttons, pockets or the print", "change the neckline, collar, closures or sleeve length", "leave the old outline visible")}`]]),
  },
  {
    ...base, id: "back-view", name: "Back Design Generator",
    description: "Suggests a back for a garment from its front. The model can't see the real back, so treat the result as a suggestion.",
    inputs: [DRESS], runLabel: "Make back", price: MAI_PRICE, note: { label: "Back details", placeholder: "Keyhole opening, hidden zip" },
    make: ({ dress }, { note }) => edits(dress, [["back",
      `This is the front of a garment. Show the same garment from behind, with a back that fits the front's cut, seams and length. ${KEEP_LOOK}${extra("Back details", note)} ${dont("show the front: no lapels, front buttons, front pockets or front neckline", "mirror or copy the front", "show both views", "change the sleeves or length")}`]], BACK),
  },
  {
    ...base, id: "matching-set", name: "Matching Set Generator", description: "Designs pieces to go with a garment. A full set is four images.",
    inputs: [DRESS], runLabel: "Make set", price: MAI_PRICE, choices: [{ id: "piece", label: "Pieces", options: ["Full set", ...SET] }],
    count: ({ choice }) => pieces(choice.piece).length,
    make: ({ dress }, { choice }) => edits(dress, pieces(choice.piece).map((piece) => [piece.toLowerCase(),
      `Design one matching piece to wear as a set with this garment: ${piece.toLowerCase()}. Show only the ${piece.toLowerCase()}. Use the same colour, fabric, print and finishing details. ${dont("show the original garment", "show more than one piece", "repeat the original with parts cut off", "change the fabric or colour")}`])),
  },
]
