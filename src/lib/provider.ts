import { readApiKeys } from "./api-keys"
import { composeCampaign, composeCatalog, PixelsBlocked, toJpeg } from "./compose"
import { DEMO, FRAMINGS, POSES, SCENES } from "./data"
import { editImage, runImage, vectorize } from "./fal"
import { combineCredits, firstBlocked } from "./rights"
import { dont, DRAWN, GUARD, PRODUCT, SWAP, WORN } from "./tools/contract"
import type { Asset, Kind, Shot, ToolResult } from "./types"

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const refuse = (inputs: Asset[]): ToolResult | null => {
  const hit = firstBlocked(inputs)
  return hit && { asset: null, demo: false, message: `${hit.asset.name}: ${hit.check.reason}` }
}
const needsModel = (what: string): ToolResult => ({ asset: null, demo: true,
  message: `Demo mode only has results for the built-in samples. Connect a ${what} to run this on your own images.` })
const made = (kind: Kind, name: string, src: string, from: Asset[], demoKey?: string): Asset => ({
  id: crypto.randomUUID(), kind, name, src, rights: { basis: "generated", confirmed: true, credit: combineCredits(from) },
  aiGenerated: true, derivedFrom: from.map((a) => a.id), demoKey })
async function drawn(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try { return await fn() } catch (e) {
    return { asset: null, demo: true, message: e instanceof PixelsBlocked ? e.message : `Couldn't compose the image: ${(e as Error).message}` }
  }
}

const TRY_ON = "bria/fibo-edit-1.5/virtual-try-on", COLOR_SKETCH = "bria/fibo-edit/sketch_to_colored_image"
const connected = () => readApiKeys().fal !== ""
/** Run an endpoint with its own fields instead of a prompt. Only call after `refuse`, like `live`. */
async function direct(inputs: Asset[], model: string, body: (urls: string[]) => object, make: (src: string) => Asset): Promise<ToolResult> {
  try {
    return { asset: make(await runImage(model, body(await Promise.all(inputs.map((a) => toJpeg(a.src)))))), demo: false }
  } catch (e) {
    return { asset: null, demo: false, message: (e as Error).message }
  }
}
/** Run a connected model. Only call after `refuse`: this sends the images to fal.ai. */
async function live(inputs: Asset[], prompt: string, make: (src: string) => Asset, opts: { ratio?: string; vector?: boolean } = {}): Promise<ToolResult> {
  try {
    const src = await editImage(prompt, await Promise.all(inputs.map((a) => toJpeg(a.src))), opts.ratio)
    // The vector model takes files under 5 MB.
    return { asset: make(opts.vector ? await vectorize(await toJpeg(src)) : src), demo: false }
  } catch (e) {
    return { asset: null, demo: false, message: (e as Error).message }
  }
}
const WEAR = "Image 1 is a garment or design. Image 2 is a person. Make a photorealistic studio photo of the person in image 2 wearing the design from image 1. Keep the person's face, body, skin tone and hair, and the design's exact colour, cut, fabric and details. Plain light backdrop. " + SWAP

// Rights are checked first in every method. Keep that when replacing a body.
export const provider = {
  async tryOn(dress: Asset, model: Asset): Promise<ToolResult> {
    const no = refuse([dress, model]); if (no) return no
    if (connected()) return direct([dress, model], TRY_ON, ([garment, person]) => ({ person_image_url: person, garment_image_urls: [garment], instruction: `${WORN} ${GUARD}`, sync_mode: true }),
      (src) => made("look", `${model.name} in ${dress.name}`, src, [dress, model]))
    await wait(900)
    const src = DEMO.tryOn[`${model.demoKey}+${dress.demoKey}`]
    return src ? { asset: made("look", `${model.name} in ${dress.name}`, src, [dress, model]), demo: true } : needsModel("try-on model")
  },
  async dressToSketch(dress: Asset): Promise<ToolResult> {
    const no = refuse([dress]); if (no) return no
    if (connected()) return live([dress], "Draw this garment as a technical fashion flat: front view, symmetrical, clean even black outlines with seams, darts and closures, on pure white. " + dont("add shading, colour, texture, print or a background", "show a person, mannequin or hanger", "add measurements, arrows, labels or text", "invent seams, pockets or closures the garment doesn't have", "draw more than one view", "crop the garment"),
      (src) => made("sketch", `${dress.name} flat`, src, [dress]), { vector: true })
    await wait(900)
    const src = dress.demoKey ? DEMO.sketch[dress.demoKey] : undefined
    return src ? { asset: made("sketch", `${dress.name} flat`, src, [dress], dress.demoKey), demo: true } : needsModel("vector model such as Arrow")
  },
  async cleanSketch(sketch: Asset): Promise<ToolResult> {
    const no = refuse([sketch]); if (no) return no
    if (!connected()) return needsModel("sketch model")
    return live([sketch], "Redraw this rough or hand-drawn design as a clean technical fashion flat of the garment alone: front view, even black outlines on white. Keep its silhouette, neckline, sleeves, length, seams, closures and proportions. Read loose or doubled strokes as one line. " + dont("add or drop a design detail", "keep smudges, paper, handwriting, colour or shading", "show a person, mannequin or hanger", "draw more than one garment or view", "crop the garment") + ` ${DRAWN}`,
      (src) => made("sketch", `${sketch.name} clean`, src, [sketch]))
  },
  async sketchToDress(sketch: Asset, note: string): Promise<ToolResult> {
    const no = refuse([sketch]); if (no) return no
    const label = note.trim() ? note.trim().slice(0, 32) : `${sketch.name} render`
    // Bria follows the drawing but takes no prompt, so a note needs the edit model.
    if (connected() && !note.trim()) return direct([sketch], COLOR_SKETCH, ([image_url]) => ({ image_url }), (src) => made("dress", label, src, [sketch]))
    if (connected()) return live([sketch], `Turn this sketch into a photorealistic product photo of the finished garment: front view, no person, plain light backdrop. Follow the sketch's shape and seams exactly. Fabric and colour: ${note.trim()}. ${dont("leave drawn lines, outlines or an illustration look", "leave any part uncoloured or unfinished", "add or remove seams, sleeves, pockets or trims")} ${PRODUCT}`,
      (src) => made("dress", label, src, [sketch]))
    await wait(900)
    const src = sketch.demoKey ? DEMO.dress[sketch.demoKey] : undefined
    return src ? { asset: made("dress", label, src, [sketch], sketch.demoKey), demo: true,
      message: note.trim() ? "The demo shows the sample garment and ignores colour and fabric." : undefined } : needsModel("render model")
  },
  async campaign(dress: Asset, shot: Shot, note: string): Promise<ToolResult> {
    const no = refuse([dress]); if (no) return no
    const scene = SCENES.find((s) => s.id === shot.scene)!
    if (connected()) return live([dress], `Make a photorealistic fashion campaign photo of this exact garment in this setting: ${scene.name}. Keep its colour, cut, fabric and details.${note.trim() ? ` Art direction: ${note.trim()}.` : ""} One adult model wears it. ${dont("change the garment's print, colour, cut, neckline, sleeves or length", "add sleeves, an undershirt, a jacket or any layer over or under it", "hide the garment behind props, hair or hands", "cut off the head, feet or hem", "leave the garment floating without a wearer")} ${GUARD}`,
      (src) => ({ ...made("look", `${dress.name} · ${scene.name}`, src, [dress]), note: note.trim() || undefined }), { ratio: "4:5" })
    return drawn(async () => {
      const asset = made("look", `${dress.name} · ${scene.name}`, await composeCampaign(dress.src, shot.scene), [dress])
      asset.note = note.trim() || undefined
      return { asset, demo: true, message: note.trim() ? "Demo scenes are drawn, so art direction notes need a connected scene model." : undefined }
    })
  },
  async catalogShot(dress: Asset, model: Asset, shot: Shot): Promise<ToolResult> {
    const no = refuse([dress, model]); if (no) return no
    const framing = FRAMINGS.find((f) => f.id === shot.framing)!, pose = POSES.find((p) => p.id === shot.pose)!
    if (connected()) return live([dress, model], `${WEAR} E-commerce catalog shot. Pose: ${pose.name}. Framing: ${framing.name}. ${dont("show another pose or framing", "add props, furniture or scenery")} ${GUARD}`,
      (src) => made("look", `${model.name} in ${dress.name} · ${framing.name}`, src, [dress, model]))
    const key = `${model.demoKey}+${dress.demoKey}`, src = DEMO.tryOn[key], subject = DEMO.subject[key]
    if (!src || !subject) return needsModel("try-on model")
    return drawn(async () => ({
      asset: made("look", `${model.name} in ${dress.name} · ${framing.name}`, await composeCatalog(src, subject, shot.framing), [dress, model]), demo: true,
      message: shot.pose === "front" ? undefined : `Demo keeps the original front pose. A connected try-on model renders “${pose.name}”.` }))
  },
}
