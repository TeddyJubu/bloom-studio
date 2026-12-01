import { readApiKeys } from "../api-keys"
import { combineCredits, firstBlocked } from "../rights"
import type { Asset, Kind } from "../types"

export type Group = "Garment Design" | "Looks & Try-On" | "E-commerce Visuals" | "Fabric & Pattern" | "Image Editing"
export const GROUPS: Group[] = ["Garment Design", "Looks & Try-On", "E-commerce Visuals", "Fabric & Pattern", "Image Editing"]
/** One image a tool takes. `key` is unique within the tool. */
export interface Slot { key: string; label: string; kinds: Kind[]; optional?: boolean }
export interface Choice { id: string; label: string; options: string[]; initial?: string }
export interface Brief { note: string; choice: Record<string, string> }
/** Images by slot key. Optional slots may be missing. */
export type Picked = Record<string, Asset>
/** `others` are the rest of a set, after `asset`. */
export interface Outcome { asset: Asset | null; others?: Asset[]; demo: boolean; message?: string }
export interface Tool {
  id: string; name: string; description: string; groups: Group[]
  inputs: Slot[]; makes: Kind; runLabel: string
  note?: { label: string; placeholder: string; required?: boolean }
  choices?: Choice[]
  /** Shown before running, e.g. "About $0.04 per image". */
  price: string
  /** How many paid images this brief makes. Defaults to 1; 0 means there is nothing to do yet. */
  count?: (brief: Brief) => number
  /** Runs the connected model. Only runTool calls it: rights and key are already checked. May throw; the message is shown. */
  make: (picked: Picked, brief: Brief) => Promise<Outcome>
  /** Without a key. Leave out when there is nothing honest to show. */
  demo?: (picked: Picked, brief: Brief) => Promise<Outcome>
}

/** Add to every prompt that can include a person or a brand. */
export const GUARD = "Anyone shown is an adult, stays fully clothed and keeps their face and body unchanged. Don't add text, logos or brand names that aren't in the images."
/** The only prompt ending for tools that show a garment by itself. */
export const PRODUCT = "Photorealistic product photo of the garment by itself, whole garment in frame, no person, no hanger, plain light backdrop. Don't add text, logos or brand names that aren't in the images."

export const defaultChoices = (tool: Pick<Tool, "choices">) =>
  Object.fromEntries((tool.choices ?? []).map((c) => [c.id, c.initial ?? c.options[0]]))

export const made = (kind: Kind, name: string, src: string, from: Asset[]): Asset => ({
  id: crypto.randomUUID(), kind, name, src, rights: { basis: "generated", confirmed: true, credit: combineCredits(from) },
  aiGenerated: true, derivedFrom: from.map((a) => a.id) })

const stop = (message: string, demo = false): Outcome => ({ asset: null, demo, message })
/** Every registered tool runs through here, so the rights check can't be skipped. */
export async function runTool(tool: Tool, picked: Picked, brief: Brief): Promise<Outcome> {
  const inputs = tool.inputs.map((s) => picked[s.key]).filter((a): a is Asset => !!a)
  const hit = firstBlocked(inputs)
  if (hit) return stop(`${hit.asset.name}: ${hit.check.reason}`)
  const empty = tool.inputs.find((s) => !s.optional && !picked[s.key])
  if (empty) return stop(`Pick an image for ${empty.label.toLowerCase()}.`)
  const b = { ...brief, note: brief.note.trim() }
  if (tool.note?.required && !b.note) return stop(`Fill in “${tool.note.label}” first.`)
  if (tool.count?.(b) === 0) return stop("Choose at least one change first.")
  const live = readApiKeys().fal !== ""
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
