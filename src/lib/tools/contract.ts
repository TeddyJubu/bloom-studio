import { hasFal } from "../api-keys"
import { combineCredits, firstBlocked } from "../rights"
import type { Asset, Basis, Kind } from "../types"

export type Group = "Garment Design" | "Looks & Try-On" | "E-commerce Visuals" | "Fabric & Pattern" | "Image Editing"
export const GROUPS: Group[] = ["Garment Design", "Looks & Try-On", "E-commerce Visuals", "Fabric & Pattern", "Image Editing"]
/** One image a tool takes. `key` is unique within the tool. */
export interface Slot { key: string; label: string; kinds: Kind[]; optional?: boolean }
/** `menu` shows it as a dropdown. `when` shows it only while another choice has that value. */
export interface Choice { id: string; label: string; options: string[]; initial?: string; menu?: boolean; when?: { id: string; is: string } }
/** Which picked image the user paints on. */
export interface Paint { slot: string; label: string }
/** `mask.src` is a transparent PNG of the strokes; `mask.for` is the id of the image they were painted on. */
export interface Brief { note: string; choice: Record<string, string>; mask?: { for: string; src: string } }
/** Images by slot key. Optional slots may be missing. */
export type Picked = Record<string, Asset>
/** `others` are the rest of a set, after `asset`. */
export interface Outcome { asset: Asset | null; others?: Asset[]; demo: boolean; message?: string }
export interface Tool {
  id: string; name: string; description: string; groups: Group[]
  inputs: Slot[]; makes: Kind; runLabel: string
  note?: { label: string; placeholder: string; required?: boolean }
  choices?: Choice[]
  /** The user brushes over this slot's image before running. Left out of the agent's catalog: it can't paint. */
  paint?: Paint
  /** runTool refuses any picked image whose rights basis isn't listed. */
  only?: Basis[]
  /** Shown before running, e.g. "About $0.04 per image". */
  price: string
  /** The price of this brief, for tools where a choice changes it. */
  priceFor?: (brief: Brief) => string
  /** How many paid images this brief makes. Defaults to 1; 0 means there is nothing to do yet. */
  count?: (brief: Brief) => number
  /** Runs the connected model. Only runTool calls it: rights and key are already checked. May throw; the message is shown. */
  make: (picked: Picked, brief: Brief) => Promise<Outcome>
  /** Without a key. Leave out when there is nothing honest to show. */
  demo?: (picked: Picked, brief: Brief) => Promise<Outcome>
}

/** What a tool is prone to get wrong, put just before GUARD or PRODUCT. Keep it to real faults: a long list drowns the request. */
export const dont = (...faults: string[]) => `Do not ${faults.join(". Do not ")}.`
/** Trims outer whitespace and trailing dots/spaces from a user note for embedding in a prompt. */
export const sentence = (note: string) => note.trim().replace(/[.\s]+$/, "")
/** Add to every prompt that can include a person or a brand. */
export const GUARD = "Anyone shown is an adult, stays fully clothed and keeps their face and body unchanged. Don't add text, logos or brand names that aren't in the images. Don't add watermarks, borders or extra people. Don't distort faces, hands or limbs, and keep clothing as covering as it is in the images."
/** GUARD for drawings: an unchanged face would have to stay a photo. Everything else in it still applies. */
export const DRAWN = GUARD.replace("keeps their face and body unchanged", "keeps their likeness, pose and body proportions")
/** The only prompt ending for tools that show a garment by itself. */
export const PRODUCT = "Photorealistic product photo of the garment by itself, whole garment in frame, no person, no hanger, plain light backdrop. Don't add text, logos or brand names that aren't in the images. Don't add watermarks, borders, props or anything that wasn't asked for. Don't show a mannequin, skin or body parts, and don't crop, stretch or blur the garment."
/** A garment put on a person. Says what happens to the old outfit, or the model layers the new one over it. */
export const SWAP = "The garment replaces the person's whole current outfit. " + dont(
  "layer it over the old clothes",
  "leave any part of the old outfit visible: no old sleeves, neckline, collar, bodysuit, straps, trousers or tights",
  "add sleeves, a lining, an undershirt or fabric the garment doesn't have",
  "change the garment's print, colour, cut, neckline, sleeves or length",
  "change the person's face, hair, skin tone, age or body shape",
) + " If it covers only the upper or lower body, dress the other half in plain neutral clothes. Keep the shoes the person is wearing."
/** For the try-on endpoint, which otherwise fills bare arms with the old sleeves. */
export const WORN = `${SWAP} Where the garment is cut to leave arms, shoulders or lower legs uncovered, show them naturally in the person's own skin tone. Never show underwear.`

/** The only prompt ending for flat textile art: a swatch, print or texture. */
export const SWATCH = "Flat, evenly lit textile artwork filling the whole image edge to edge. Don't add text, logos or brand names that aren't in the images. Don't add watermarks, borders, people, body parts, garments, mock-ups, folds or perspective."
/** The safety ending for what a tool makes. */
export const ending = (kind: Kind) => (kind === "fabric" ? SWATCH : kind === "dress" ? PRODUCT : GUARD)

const BASIS: Record<Basis, string> = { own: "your own image", generated: "made in the studio", licensed: "licensed", web: "from the web", "public-domain": "public domain" }

/** Returns the first input whose rights basis isn't allowed by `tool.only`, with a user-facing reason. */
export function firstDisallowed(tool: Pick<Tool, "name" | "only">, inputs: readonly Asset[]): { asset: Asset; reason: string } | null {
  const asset = tool.only && inputs.find((a) => !tool.only!.includes(a.rights.basis))
  if (!asset) return null
  return {
    asset,
    reason: `${tool.name} only works on ${tool.only!.map((x) => BASIS[x]).join(" and ")}. ${asset.name} is ${BASIS[asset.rights.basis]}.`,
  }
}

export const defaultChoices = (tool: Pick<Tool, "choices">) =>
  Object.fromEntries((tool.choices ?? []).map((c) => [c.id, c.initial ?? c.options[0]]))

export const shownChoices = (tool: Pick<Tool, "choices">, choice: Brief["choice"]) =>
  (tool.choices ?? []).filter((c) => !c.when || choice[c.when.id] === c.when.is)

export const made = (kind: Kind, name: string, src: string, from: Asset[]): Asset => ({
  id: crypto.randomUUID(), kind, name, src, rights: { basis: "generated", confirmed: true, credit: combineCredits(from) },
  aiGenerated: true, derivedFrom: from.map((a) => a.id) })

const stop = (message: string, demo = false): Outcome => ({ asset: null, demo, message })
/** Every registered tool runs through here, so the rights check can't be skipped. */
export async function runTool(tool: Tool, picked: Picked, brief: Brief, expectedConnected?: boolean): Promise<Outcome> {
  const inputs = tool.inputs.map((s) => picked[s.key]).filter((a): a is Asset => !!a)
  const hit = firstBlocked(inputs)
  if (hit) return stop(`${hit.asset.name}: ${hit.check.reason}`)
  const disallowed = firstDisallowed(tool, inputs)
  if (disallowed) return stop(disallowed.reason)
  const empty = tool.inputs.find((s) => !s.optional && !picked[s.key])
  if (empty) return stop(`Pick an image for ${empty.label.toLowerCase()}.`)
  if (tool.paint && (!brief.mask || brief.mask.for !== picked[tool.paint.slot]?.id)) return stop("Brush over what to remove first.")
  const b = { ...brief, note: brief.note.trim() }
  if (tool.note?.required && !b.note) return stop(`Fill in “${tool.note.label}” first.`)
  if (tool.count?.(b) === 0) return stop("Choose at least one change first.")
  const live = hasFal()
  if (expectedConnected !== undefined && live !== expectedConnected)
    return stop("The fal.ai connection changed. Review the new estimate before running again.", !live)
  const run = live ? tool.make : tool.demo
  if (!run) return stop(`Add your fal.ai API key in Settings to use ${tool.name}.`, true)
  try { return await run(picked, b) } catch (e) { return stop((e as Error).message, !live) }
}

/** fal.ai refuses more than this many requests at once, and a refused image is lost. */
const LANES = 2
/** Runs paid jobs two at a time and keeps what worked if some fail. */
export async function together(jobs: (() => Promise<Asset>)[]): Promise<Outcome> {
  const runs: PromiseSettledResult<Asset>[] = []
  let next = 0
  const lane = async () => {
    while (next < jobs.length) { const i = next++; [runs[i]] = await Promise.allSettled([jobs[i]()]) }
  }
  await Promise.all(Array.from({ length: LANES }, lane))
  const [asset = null, ...others] = runs.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
  const failed = runs.find((r) => r.status === "rejected")?.reason as Error | undefined
  if (!failed) return { asset, others, demo: false }
  return { asset, others, demo: false, message: asset ? `Made ${others.length + 1} of ${jobs.length} images. ${failed.message}` : failed.message }
}
