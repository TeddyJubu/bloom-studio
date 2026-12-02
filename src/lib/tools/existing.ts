import { DEFAULT_SHOT, FRAMINGS, POSES, SCENES } from "../data"
import { provider } from "../provider"
import type { Shot } from "../types"
import type { Brief, Choice, Picked, Slot, Tool } from "./contract"

type Named = { id: string; name: string }
const EDIT_PRICE = "About $0.04 to $0.10 per image"
const GARMENT: Slot = { key: "dress", label: "Garment", kinds: ["dress"] }
const AVATAR: Slot = { key: "model", label: "Avatar", kinds: ["model"] }

const choice = (id: keyof Shot, label: string, list: Named[]): Choice =>
  ({ id, label, options: list.map((o) => o.name), initial: list.find((o) => o.id === DEFAULT_SHOT[id])?.name })
const idOf = (list: Named[], name: string | undefined, fallback: string) => list.find((o) => o.name === name)?.id ?? fallback
/** Choices hold the names people see; the provider takes ids. */
export const shotFrom = ({ scene, pose, framing }: Brief["choice"]): Shot => ({
  scene: idOf(SCENES, scene, DEFAULT_SHOT.scene),
  pose: idOf(POSES, pose, DEFAULT_SHOT.pose),
  framing: idOf(FRAMINGS, framing, DEFAULT_SHOT.framing),
})
/** The provider picks the connected model or the demo itself. */
const both = (run: Tool["make"]) => ({ make: run, demo: run })

export const existing: Tool[] = [
  {
    id: "try-on", name: "Virtual Try-On", description: "See a garment worn by one of your avatars.",
    groups: ["Looks & Try-On", "E-commerce Visuals"], inputs: [GARMENT, AVATAR], makes: "look", runLabel: "Try it on", price: EDIT_PRICE,
    ...both(({ dress, model }: Picked) => provider.tryOn(dress, model)),
  },
  {
    id: "campaign", name: "Campaign", description: "Place a garment in a campaign scene.",
    groups: ["E-commerce Visuals", "Looks & Try-On"], inputs: [GARMENT], makes: "look", runLabel: "Make campaign image", price: EDIT_PRICE,
    choices: [choice("scene", "Scene", SCENES)],
    note: { label: "Art direction", placeholder: "e.g. warm light, wind in the hem" },
    ...both(({ dress }: Picked, brief) => provider.campaign(dress, shotFrom(brief.choice), brief.note)),
  },
  {
    id: "catalog", name: "Catalog", description: "An on-model shop photo with the pose and framing you choose.",
    groups: ["E-commerce Visuals", "Looks & Try-On"], inputs: [GARMENT, AVATAR], makes: "look", runLabel: "Make catalog shot", price: EDIT_PRICE,
    choices: [choice("pose", "Pose", POSES), choice("framing", "Framing", FRAMINGS)],
    ...both(({ dress, model }: Picked, brief) => provider.catalogShot(dress, model, shotFrom(brief.choice))),
  },
  {
    id: "dress-to-sketch", name: "Flat Sketch Generator", description: "A vector flat from a garment photo. A visual reference, not production CAD.",
    groups: ["Garment Design"], inputs: [GARMENT], makes: "sketch", runLabel: "Make flat sketch", price: `${EDIT_PRICE}, plus fal.ai's vectorizing fee`,
    ...both(({ dress }: Picked) => provider.dressToSketch(dress)),
  },
  {
    id: "sketch-clean", name: "Sketch Clean-up", description: "Redraws a rough or hand-drawn sketch as a clean flat. A visual reference, not production CAD.",
    groups: ["Garment Design"], inputs: [{ key: "sketch", label: "Sketch", kinds: ["sketch"] }], makes: "sketch", runLabel: "Clean up sketch", price: EDIT_PRICE,
    make: ({ sketch }) => provider.cleanSketch(sketch),
  },
  {
    id: "sketch-to-dress", name: "Sketch-to-Image", description: "A realistic picture of the garment in a sketch.",
    groups: ["Garment Design"], inputs: [{ key: "sketch", label: "Sketch", kinds: ["sketch"] }], makes: "dress", runLabel: "Render garment", price: EDIT_PRICE,
    note: { label: "Fabric and colour", placeholder: "e.g. lavender linen (no brand names or logos)" },
    ...both(({ sketch }: Picked, brief) => provider.sketchToDress(sketch, brief.note)),
  },
]
