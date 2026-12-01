import { checkRights } from "../lib/rights"
import type { Picked, Slot, Tool } from "../lib/tools/contract"
import type { Asset, Kind } from "../lib/types"

/** Asset ids by slot key, for one tool. */
export type Picks = Record<string, string | undefined>
type Inputs = Pick<Tool, "inputs">

/** The slot a library pick fills: the target if it takes this kind, else the first that does. */
export function slotFor(tool: Inputs, kind: Kind, target?: string): Slot | undefined {
  const takes = tool.inputs.filter((s) => s.kinds.includes(kind))
  return takes.find((s) => s.key === target) ?? takes[0]
}
/** Picked images, plus a usable library image for each required slot nobody has filled. */
export function resolvePicks(tool: Inputs, picks: Picks, library: Asset[]): Picked {
  const out: Picked = {}
  for (const slot of tool.inputs) {
    const asset = library.find((a) => a.id === picks[slot.key] && slot.kinds.includes(a.kind))
    if (asset) out[slot.key] = asset
  }
  const used = new Set(Object.values(out).map((a) => a.id))
  for (const slot of tool.inputs) {
    if (slot.optional || out[slot.key]) continue
    if (Object.prototype.hasOwnProperty.call(picks, slot.key) && picks[slot.key] === undefined) continue
    const asset = slot.kinds.flatMap((k) => library.filter((a) => a.kind === k)).find((a) => !used.has(a.id) && checkRights(a).allowed)
    if (!asset) continue
    out[slot.key] = asset
    used.add(asset.id)
  }
  return out
}
/** The chosen images in slot order, each once. */
export const inOrder = (tool: Inputs, picked: Picked) => [...new Set(tool.inputs.map((s) => picked[s.key]).filter((a): a is Asset => !!a))]
