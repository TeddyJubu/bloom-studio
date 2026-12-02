import { toJpeg, toPng } from "../compose"
import { clothe } from "../compose-fabric"
import { DEMO } from "../data"
import { editImage, runImage } from "../fal"
import type { Asset, Kind } from "../types"
import { dont, made, PRODUCT, sentence, SWATCH, type Outcome, type Slot, type Tool } from "./contract"

const EDIT = "fal-ai/nano-banana/edit"
const TILING = "fal-ai/z-image/turbo/tiling/lora"
const MOTIF_TILING = "ideogram/v4/tiling"

const slot = (key: string, label: string, kind: Kind): Slot => ({ key, label, kinds: [kind] })
const edit = async (prompt: string, from: Asset[], aspect_ratio: string) =>
  runImage(EDIT, { prompt: `${prompt} ${PRODUCT}`, image_urls: await Promise.all(from.map((a) => toJpeg(a.src))), aspect_ratio, output_format: "png", sync_mode: true })

/** Leads with the photo: told to follow a drawing, the model colours it in and keeps its outlines. */
const real = (cloth: string) => `A studio photograph of a real, sewn garment made of the ${cloth} in image 2, on an invisible mannequin. Image 1 is a line drawing that only shows its shape, seams and details: match those exactly, but erase every drawn line. Edges are where cloth ends, never an outline. Show real folds, shadows, thickness and stitching.`

/** Nano Banana keeps a drawing's outlines or leaves panels in the old fabric, whatever the wording. */
const mai = async (prompt: string, from: Asset[]) => editImage(`${prompt} ${PRODUCT}`, await Promise.all(from.map((a) => toJpeg(a.src))), "3:4")

const SCALE: Record<string, { prompt: string; tile: number }> = {
  Small: { prompt: "small, with many repeats across the garment", tile: 90 },
  Medium: { prompt: "medium, with several repeats across the garment", tile: 150 },
  Large: { prompt: "large, with only a few repeats across the garment", tile: 260 },
}
const POSITION: Record<string, string> = {
  "All over": "Cover the whole garment with the print",
  "Centre front": "Place the print only at the centre front and keep the rest plain in the print's background colour",
  "Hem border": "Place the print only as a border along the hem and keep the rest plain in the print's background colour",
}
const WEIGHT: Record<string, string> = {
  Light: "lightweight and fluid, with soft, fine folds",
  Medium: "mid-weight, with natural drape",
  Heavy: "heavy and structured, with few, deep folds",
}

/** Samples only: their finished garment is already in the studio. */
async function sketchDemo(tool: string, sketch: Asset, fabric: Asset, message: string, tile?: number): Promise<Outcome> {
  const base = sketch.demoKey ? DEMO.dress[sketch.demoKey] : undefined
  if (!base) return { asset: null, demo: true, message: `The demo only works with the sample sketches. Add your fal.ai API key in Settings to use ${tool} on yours.` }
  return { asset: made("dress", `${sketch.name} in ${fabric.name}`, toPng(await clothe(base, fabric.src, tile)), [sketch, fabric]), demo: true, message }
}

export const fabric: Tool[] = [
  {
    id: "sketch-print", name: "Flat Sketch × Print", groups: ["Garment Design", "Fabric & Pattern"],
    description: "See a flat sketch as a finished garment in your print. A visualisation, not repeat-accurate artwork.",
    inputs: [slot("sketch", "Sketch", "sketch"), slot("print", "Print", "fabric")], makes: "dress", runLabel: "Apply print",
    choices: [
      { id: "scale", label: "Print scale", options: Object.keys(SCALE), initial: "Medium" },
      { id: "position", label: "Position", options: Object.keys(POSITION) },
    ],
    price: "About $0.04 per image",
    async make({ sketch, print }, { choice }) {
      const scale = SCALE[choice.scale] ?? SCALE.Medium, position = POSITION[choice.position] ?? POSITION["All over"]
      const src = await edit(`${real("textile print")} ${position}. Keep the print's motifs and colours, and make their scale ${scale.prompt}. The print follows the folds and seams. ${dont("leave a drawn outline or an illustration look", "redraw, blur, stretch or recolour the motifs", "add motifs that aren't in the print", "change the garment's cut")}`, [sketch, print], "3:4")
      return { asset: made("dress", `${sketch.name} in ${print.name}`, src, [sketch, print]), demo: false }
    },
    demo: ({ sketch, print }, { choice }) => sketchDemo("Flat Sketch × Print", sketch, print,
      choice.position && choice.position !== "All over" ? `The demo tiles the print all over. A connected model places it at “${choice.position}”.` : "The demo tiles the print over the sample garment for this sketch.",
      (SCALE[choice.scale] ?? SCALE.Medium).tile),
  },
  {
    id: "sketch-fabric", name: "Flat Sketch × Fabric", groups: ["Garment Design", "Fabric & Pattern"],
    description: "See a flat sketch as a finished garment in your fabric. A visualisation, not a colour-accurate sample.",
    inputs: [slot("sketch", "Sketch", "sketch"), slot("fabric", "Fabric", "fabric")], makes: "dress", runLabel: "Apply fabric",
    choices: [{ id: "weight", label: "Fabric weight", options: Object.keys(WEIGHT), initial: "Medium" }],
    price: "About $0.04-0.07 per image",
    async make({ sketch, fabric }, { choice }) {
      const src = await mai(`${real("fabric")} Keep the fabric's colour, weave, texture and any pattern. The fabric is ${WEIGHT[choice.weight] ?? WEIGHT.Medium}. ${dont("leave a drawn outline or an illustration look", "leave any part in another fabric or uncoloured", "change the garment's cut", "show the swatch")}`, [sketch, fabric])
      return { asset: made("dress", `${sketch.name} in ${fabric.name}`, src, [sketch, fabric]), demo: false }
    },
    demo: ({ sketch, fabric }) => sketchDemo("Flat Sketch × Fabric", sketch, fabric, "The demo tiles the fabric over the sample garment for this sketch and ignores its weight."),
  },
  {
    id: "fabric-swap", name: "Garment Fabric Swap", groups: ["Garment Design", "Fabric & Pattern", "Image Editing"],
    description: "Remake a garment, shown by itself, in another fabric. A visualisation, not a colour-accurate sample.",
    inputs: [slot("garment", "Garment", "dress"), slot("fabric", "Fabric", "fabric")], makes: "dress", runLabel: "Swap fabric",
    price: "About $0.04-0.07 per image",
    async make({ garment, fabric }) {
      const src = await mai("Image 1 is a garment. Image 2 is a fabric. Remake the whole garment from image 1 in the fabric from image 2: every panel, both sleeves, collar, cuffs, pockets, belt and trims. No part keeps the old fabric, except buttons and lining. Keep the garment's cut, seams, details, folds and lighting exactly. Keep the fabric's colour, weave, texture and any pattern, following the folds. " + dont("leave any of the old fabric or colour showing", "lay the new fabric over the old one or let it show through", "change the cut, buttons, seams or length", "stretch or blur the pattern", "show the swatch"), [garment, fabric])
      return { asset: made("dress", `${garment.name} in ${fabric.name}`, src, [garment, fabric]), demo: false }
    },
    async demo({ garment, fabric }) {
      return { asset: made("dress", `${garment.name} in ${fabric.name}`, toPng(await clothe(garment.src, fabric.src)), [garment, fabric]), demo: true,
        message: "The demo tiles the swatch over the garment's own folds. It works best on a coloured garment with a plain backdrop." }
    },
  },
  {
    id: "pattern-maker", name: "Seamless Pattern Maker", groups: ["Fabric & Pattern"],
    description: "Make a repeating swatch from words or your motifs, ready for the other fabric tools. Check the seams before using it at full size.",
    inputs: [{ key: "motif", label: "Motifs", kinds: ["fabric", "look", "dress"], optional: true }],
    makes: "fabric", runLabel: "Make pattern",
    note: { label: "Pattern", placeholder: "e.g. small blue cornflowers on cream (no brand names or logos)", required: true },
    price: "About $0.03 from words, $0.04 from an image",
    async make({ motif }, { note }) {
      const clean = sentence(note)
      if (motif) {
        const src = await runImage(MOTIF_TILING, {
          prompt: `Seamless repeating textile pattern from the motifs in this image${clean ? `: ${clean}` : ""}. Arrange the motifs into an even all-over repeat while keeping their style and colours. ${dont("show a visible edge, seam or cut-off motif", "keep a garment, person, background or shadows from the image", "add shading, creases or a frame", "distort or blur the motifs")} ${SWATCH}`,
          image_url: await toJpeg(motif.src), strength: 0.85, tiling_mode: "both", image_size: "square_hd",
          expansion_model: "None", output_format: "png", sync_mode: true, enable_safety_checker: true,
        })
        return { asset: made("fabric", clean ? clean.slice(0, 32) : `${motif.name} · pattern`, src, [motif]), demo: false }
      }
      if (!clean) throw Error("Fill in “Pattern” first.")
      const src = await runImage(TILING, {
        prompt: `Seamless repeating textile pattern: ${clean}. Flat, evenly lit artwork filling the whole image edge to edge, no folds, no garment, no border. ${dont("show a visible edge, seam or cut-off motif", "add shading, perspective, creases or a frame", "show a mock-up or product", "add text, logos or brand names")}`,
        image_size: "square_hd", tiling_mode: "both", output_format: "png", sync_mode: true, enable_safety_checker: true,
      })
      return { asset: made("fabric", clean.slice(0, 32), src, []), demo: false }
    },
  },
]
