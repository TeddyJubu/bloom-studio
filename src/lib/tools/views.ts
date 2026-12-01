import { toJpeg } from "../compose"
import { withinMegapixel } from "../compose-image"
import { editImage, runImage } from "../fal"
import type { Asset } from "../types"
import { dont, GUARD, made, PRODUCT, together, type Slot, type Tool } from "./contract"

const NANO = "fal-ai/nano-banana/edit"
const ANGLES = "fal-ai/qwen-image-edit-2511-multiple-angles"

const SUBJECT: Slot = { key: "image", label: "Garment or person", kinds: ["dress", "look", "model"] }
const isGarment = (a: Asset) => a.kind === "dress"
/** A garment stays a garment. Anyone shown is a photo, so a view never becomes a new avatar. */
const view = (from: Asset, name: string, src: string) => made(isGarment(from) ? "dress" : "look", `${from.name} · ${name}`, src, [from])

const FACES: Record<string, { seen: string; product: string; faults: string[] }> = {
  Front: { seen: "straight from the front", product: "the garment", faults: ["turn it to an angle", "redesign what the image already shows"] },
  Side: { seen: "exactly from the side, in full profile", product: "the side of the garment", faults: ["show the front or a three-quarter view", "flatten the garment's depth"] },
  Back: { seen: "straight from behind", product: "the back of the garment", faults: ["show the front: no front neckline, buttons, lapels or pockets", "mirror or copy the front", "turn anyone's face to the camera"] },
}
const VIEWS: Record<string, string[]> = { "Front, side and back": ["Front", "Side", "Back"], "Side and back": ["Side", "Back"], Front: ["Front"], Side: ["Side"], Back: ["Back"] }
const faces = (views: string) => VIEWS[views] ?? []

/** [name, degrees around the subject, degrees up]. Right and left are the viewer's, as the endpoint's are. No low angles: they would look up at a person's clothes. */
type Angle = [name: string, around: number, up: number]
const R45: Angle = ["45° right", 45, 0], R90: Angle = ["90° right", 90, 0], R135: Angle = ["135° right", 135, 0], BACK: Angle = ["back", 180, 0]
const L135: Angle = ["135° left", 225, 0], L90: Angle = ["90° left", 270, 0], L45: Angle = ["45° left", 315, 0], ABOVE: Angle = ["from above", 0, 30]
const TURNS: Record<string, Angle[]> = {
  "Three-quarter views (2)": [R45, L45],
  "Sides and back (3)": [R90, BACK, L90],
  "All around (7)": [R45, R90, R135, BACK, L135, L90, L45],
  "45° right": [R45], "90° right": [R90], "135° right": [R135], Back: [BACK], "135° left": [L135], "90° left": [L90], "45° left": [L45],
  "From above": [ABOVE],
}
const turns = (angles: string) => TURNS[angles] ?? []

export const views: Tool[] = [
  {
    id: "turnaround", name: "Front, Side & Back Views", groups: ["Garment Design", "E-commerce Visuals"],
    description: "Three views of a garment or person. Sides the picture doesn't show, shoes included, are suggestions.",
    inputs: [SUBJECT], makes: "look", runLabel: "Make views", price: "About $0.04-0.07 per image",
    choices: [{ id: "views", label: "Views", options: Object.keys(VIEWS) }],
    note: { label: "Details the picture doesn't show", placeholder: "e.g. low back with a covered zip" },
    count: ({ choice }) => faces(choice.views).length,
    make: async ({ image: a }, { note, choice }) => {
      const src = await toJpeg(a.src)
      return together(faces(choice.views).map((face) => async () => {
        const { seen, product, faults } = FACES[face]
        // Not MAI for people: it turned flat sandals into heels from the side and back, even when told not to (2026-12-02).
        if (!isGarment(a)) return view(a, face.toLowerCase(), await runImage(NANO, {
          prompt: `Show the same person, standing upright in the same clothes, shoes and jewellery, seen ${seen}, head to toe, whole and centred on an empty, plain pale grey studio backdrop with no floor line. Keep the shoes exactly as in the image: same straps, same sole, same height. Keep every garment's cut, length, colour, fabric, print and details. A belt, tie, waistband, collar, cuff or trim that goes round the body goes all the way round, so this view shows its part of it. Where a side can't be seen in the image, make it a plain, sewable continuation of what can.${note ? ` Details the image doesn't show: ${note}.` : ""} ${dont(...faults, "show more than one view", "change the shoes or jewellery", "change sleeves, length or proportions")} ${GUARD}`,
          image_urls: [src], aspect_ratio: "3:4", output_format: "png", sync_mode: true }))
        const prompt = `Show the same garment by itself, seen ${seen}, whole and centred on an empty, plain pale grey studio backdrop with no floor line. Keep every garment's cut, length, colour, fabric, print and details. A belt, tie, waistband, collar, cuff or trim that goes round the body goes all the way round, so this view shows its part of it. Where a side can't be seen in the image, make it a plain, sewable continuation of what can.${note ? ` Details the image doesn't show: ${note}.` : ""} ${dont(...faults, "show more than one view", "leave off a belt, tie or trim", "change sleeves, length or proportions")} ${PRODUCT.replace("photo of the garment", `photo of ${product}`)}`
        return view(a, face.toLowerCase(), await editImage(prompt, [src], "3:4"))
      }))
    },
  },
  {
    id: "multi-angle", name: "Multi-Angle Generator", groups: ["E-commerce Visuals", "Image Editing"],
    description: "New camera angles of a garment or person. Angles are approximate, and hidden parts are a guess.",
    inputs: [SUBJECT], makes: "look", runLabel: "Make angles", price: "About $0.04 per image",
    choices: [{ id: "angles", label: "Where the camera goes", options: Object.keys(TURNS), menu: true }],
    count: ({ choice }) => turns(choice.angles).length,
    make: async ({ image: a }, { choice }) => {
      const src = await withinMegapixel(a.src)
      const additional_prompt = `Only the camera moves. Keep the subject's design, colours, fabric, print and proportions the same. ${dont("show more than one view", "mirror the front onto the back", "add or remove clothing or details", "change the pose")} ${isGarment(a) ? PRODUCT : GUARD}`
      return together(turns(choice.angles).map(([name, horizontal_angle, vertical_angle]) => async () =>
        view(a, name, await runImage(ANGLES, { image_urls: [src], horizontal_angle, vertical_angle, additional_prompt, enable_safety_checker: true, output_format: "png", sync_mode: true }))))
    },
  },
]
