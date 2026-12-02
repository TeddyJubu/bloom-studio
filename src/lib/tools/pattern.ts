import { toJpeg } from "../compose"
import { pad } from "../compose-image"
import { runImage } from "../fal"
import type { Asset } from "../types"
import { dont, made, SWATCH, type Outcome, type Slot, type Tool } from "./contract"

const NANO = "fal-ai/nano-banana/edit"
const PRICE = "About $0.04 per image"
const SWATCH_IN: Slot = { key: "pattern", label: "Pattern", kinds: ["fabric"] }
const base = { groups: ["Fabric & Pattern"], makes: "fabric", price: PRICE } satisfies Partial<Tool>
const sentence = (note: string) => note.trim().replace(/[.\s]+$/, "")

/** Runs Nano Banana with SWATCH appended so every fabric tool outputs flat textile artwork. */
async function edit(name: string, from: Asset[], prompt: string, image_urls: string[], aspect_ratio = "1:1"): Promise<Outcome> {
  const src = await runImage(NANO, { prompt: `${prompt} ${SWATCH}`, image_urls, aspect_ratio, output_format: "png", sync_mode: true })
  return { asset: made("fabric", name, src, from), demo: false }
}

const SHAPE: Record<string, { aspect: string; ratio: number }> = {
  Wider: { aspect: "16:9", ratio: 16 / 9 },
  Taller: { aspect: "9:16", ratio: 9 / 16 },
}

const LEAD: Record<string, string> = {
  Even: "Draw from each equally.",
  "Pattern 1 leads": "Keep image 1's layout and use the others for motifs and colour.",
}

const MATERIAL: Record<string, string> = {
  Embroidery: "satin-stitch embroidery on cotton, raised thread and visible stitch direction",
  Knit: "fine-gauge knitted yarn fabric, interlocking knit loops and soft fibre texture",
  "Woven jacquard": "woven jacquard cloth, interlaced warp and weft threads with subtle lustre and weave depth",
  "Printed cotton": "matte plain-weave cotton poplin, fine criss-cross threads with dye absorbed into the weave",
  Denim: "medium-weight cotton twill denim, diagonal twill ribs and subtle slub yarn texture",
  Velvet: "plush cut-pile velvet, dense upright fibres with soft directional sheen",
  Lace: "delicate openwork textile lace, fine corded threads over a sheer hexagonal net",
  "Leather emboss": "smooth full-grain leather, crisp debossed relief with subtle natural hide grain",
}

export const pattern: Tool[] = [
  {
    ...base, id: "pattern-extractor", name: "Pattern Extractor",
    description: "Pulls a print from a photo and redraws it as a flat swatch. A visualisation, not repeat-accurate artwork.",
    inputs: [{ key: "image", label: "Photo", kinds: ["look", "dress"] }], runLabel: "Extract pattern",
    note: { label: "Which print", placeholder: "e.g. the roses on the back" },
    make: async ({ image }, { note }) => {
      const clean = sentence(note)
      return edit(`${image.name} · print`, [image],
        `Take ${clean || "the main print, motif or graphic"} from this photo and redraw it as flat textile artwork, as if scanned from the fabric, laid out as an even all-over repeat. Keep its motifs, colours, line quality and proportions. ${dont("keep the garment, person, folds, shadows or background", "add motifs or colours that aren't in the print", "crop motifs at the edge of the photo", "leave fabric texture or wrinkles in the artwork")}`,
        [await toJpeg(image.src)])
    },
  },
  {
    ...base, id: "pattern-extension", name: "Pattern Extension",
    description: "Extends a pattern to a wider or taller swatch. A visualisation, not repeat-accurate artwork.",
    inputs: [SWATCH_IN], runLabel: "Extend pattern",
    choices: [{ id: "shape", label: "New shape", options: Object.keys(SHAPE) }],
    note: { label: "Add these elements", placeholder: "e.g. small birds among the flowers" },
    make: async ({ pattern: p }, { note, choice }) => {
      const clean = sentence(note)
      const { aspect, ratio } = SHAPE[choice.shape] ?? SHAPE.Wider
      return edit(`${p.name} · ${aspect}`, [p],
        `The middle of this image is a pattern. The smeared bands at its edges are placeholders. Continue the pattern across them in the same style, palette, scale and spacing${clean ? `, adding ${clean}` : ""}. ${dont("leave smears, seams or bands", "change the original middle", "change the motif scale or palette", "repeat one motif in a visible grid")}`,
        [await pad(p.src, ratio)], aspect)
    },
  },
  {
    ...base, id: "pattern-fusion", name: "Pattern Fusion",
    description: "Combines two or three patterns or images into one new swatch. A visualisation, not repeat-accurate artwork.",
    inputs: [
      { ...SWATCH_IN, label: "Pattern 1" },
      { key: "pattern2", label: "Pattern 2", kinds: ["fabric", "look", "dress"] },
      { key: "pattern3", label: "Pattern 3", kinds: ["fabric", "look", "dress"], optional: true },
    ],
    runLabel: "Fuse patterns",
    choices: [{ id: "lead", label: "Blend", options: Object.keys(LEAD) }],
    note: { label: "Direction", placeholder: "e.g. botanical motifs in a geometric grid" },
    make: async ({ pattern: p1, pattern2, pattern3 }, { note, choice }) => {
      const clean = sentence(note)
      const from = pattern3 ? [p1, pattern2, pattern3] : [p1, pattern2]
      return edit(from.map((a) => a.name).join(" × "), from,
        `Design one new textile pattern that combines the motifs, colours and techniques of these images. ${LEAD[choice.lead] ?? LEAD.Even}${clean ? ` Direction: ${clean}.` : ""} ${dont("place the images side by side or in panels", "copy a whole image unchanged", "include people, garments or backgrounds from the images", "use letters or symbols from the images")}`,
        await Promise.all(from.map((a) => toJpeg(a.src))))
    },
  },
  {
    ...base, id: "pattern-modification", name: "Pattern Modification",
    description: "Changes what you describe in a pattern and keeps the rest. A visualisation, not repeat-accurate artwork.",
    inputs: [SWATCH_IN], runLabel: "Edit pattern",
    note: { label: "What to change", placeholder: "e.g. swap red for sage green, make the flowers smaller", required: true },
    make: async ({ pattern: p }, { note }) => {
      const clean = sentence(note)
      if (!clean) throw Error("Fill in “What to change” first.")
      return edit(`${p.name} · edited`, [p],
        `Edit this textile pattern. Make only this change: ${clean}. Keep everything else the same: motifs, line quality, layout and any colours not mentioned. ${dont("change anything that wasn't asked for", "leave any of the old version showing", "blur or redraw the untouched motifs", "crop or zoom")}`,
        [await toJpeg(p.src)], "auto")
    },
  },
  {
    ...base, id: "pattern-texture", name: "Pattern-to-Texture",
    description: "Shows a print as a real material close-up. A visualisation, not a production stitch or weave file.",
    inputs: [SWATCH_IN], runLabel: "Apply texture",
    choices: [{ id: "material", label: "Material", options: Object.keys(MATERIAL), menu: true }],
    make: async ({ pattern: p }, { choice }) => {
      const label = MATERIAL[choice.material] ? choice.material : "Embroidery"
      return edit(`${p.name} · ${label}`, [p],
        `Show this flat pattern as a close-up photograph of real ${MATERIAL[label]}, the design worked into the material, filling the frame, soft raking light that shows the surface. ${dont("change the design's motifs or colours", "show a garment, hoop, frame or hands", "add a border or background around the material", "make it look like a print on top of the material")}`,
        [await toJpeg(p.src)])
    },
  },
]
