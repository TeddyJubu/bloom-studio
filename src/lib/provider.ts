import { composeCampaign, composeCatalog, PixelsBlocked } from "./compose"
import { DEMO, FRAMINGS, POSES, SCENES } from "./data"
import { combineCredits, firstBlocked } from "./rights"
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

// Rights are checked first in every method. Keep that when replacing a body.
export const provider = {
  async tryOn(dress: Asset, model: Asset): Promise<ToolResult> {
    const no = refuse([dress, model]); if (no) return no
    await wait(900)
    const src = DEMO.tryOn[`${model.demoKey}+${dress.demoKey}`]
    return src ? { asset: made("look", `${model.name} in ${dress.name}`, src, [dress, model]), demo: true } : needsModel("try-on model")
  },
  async dressToSketch(dress: Asset): Promise<ToolResult> {
    const no = refuse([dress]); if (no) return no
    await wait(900)
    const src = dress.demoKey ? DEMO.sketch[dress.demoKey] : undefined
    return src ? { asset: made("sketch", `${dress.name} flat`, src, [dress], dress.demoKey), demo: true } : needsModel("vector model such as Arrow")
  },
  async sketchToDress(sketch: Asset, note: string): Promise<ToolResult> {
    const no = refuse([sketch]); if (no) return no
    await wait(900)
    const src = sketch.demoKey ? DEMO.dress[sketch.demoKey] : undefined
    return src ? { asset: made("dress", note.trim() ? note.trim().slice(0, 32) : `${sketch.name} render`, src, [sketch], sketch.demoKey), demo: true } : needsModel("render model")
  },
  async campaign(dress: Asset, shot: Shot, note: string): Promise<ToolResult> {
    const no = refuse([dress]); if (no) return no
    const scene = SCENES.find((s) => s.id === shot.scene)!
    return drawn(async () => {
      const asset = made("look", `${dress.name} · ${scene.name}`, await composeCampaign(dress.src, shot.scene), [dress])
      asset.note = note.trim() || undefined
      return { asset, demo: true, message: note.trim() ? "Demo scenes are drawn, so art direction notes need a connected scene model." : undefined }
    })
  },
  async catalogShot(dress: Asset, model: Asset, shot: Shot): Promise<ToolResult> {
    const no = refuse([dress, model]); if (no) return no
    const key = `${model.demoKey}+${dress.demoKey}`, src = DEMO.tryOn[key], subject = DEMO.subject[key]
    if (!src || !subject) return needsModel("try-on model")
    const framing = FRAMINGS.find((f) => f.id === shot.framing)!, pose = POSES.find((p) => p.id === shot.pose)!
    return drawn(async () => ({
      asset: made("look", `${model.name} in ${dress.name} · ${framing.name}`, await composeCatalog(src, subject, shot.framing), [dress, model]), demo: true,
      message: shot.pose === "front" ? undefined : `Demo keeps the original front pose. A connected try-on model renders “${pose.name}”.` }))
  },
}
