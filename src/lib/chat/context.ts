import { checkRights } from "@/lib/rights"
import type { Asset } from "@/lib/types"
import type { PlanRunState } from "./runner"

export const PLAN_RESULT_PREFIX = "[plan-result] "

export interface ClientContextAsset {
  id: string
  kind: Asset["kind"]
  name: string
  source: "library" | "chat"
  rights: {
    allowed: boolean
    tone: "ok" | "warn" | "blocked"
    label: string
    reason?: string
  }
  derivedFrom?: string[]
  /** The avatar's own clothes: try-on can leave old sleeves on bare arms. Never anything about the person. */
  wears?: string[]
}

export interface AgentClientContext {
  connected: boolean
  assets: ClientContextAsset[]
  recentPlans: {
    planId: string
    title: string
    status: PlanRunState["status"]
    createdAssetIds: string[]
    error?: string
  }[]
}

export function mergeAssets(library: readonly Asset[], chatAssets: readonly Asset[]): Asset[] {
  const map = new Map<string, Asset>()
  for (const a of chatAssets) map.set(a.id, a)
  for (const a of library) map.set(a.id, a)
  return [...map.values()]
}

/** Builds a JSON-safe context object for eve without pixels or API keys. */
export function buildAgentClientContext({
  connected,
  library,
  chatAssets,
  recentPlans,
}: {
  connected: boolean
  library: readonly Asset[]
  chatAssets: readonly Asset[]
  recentPlans: readonly PlanRunState[]
}): AgentClientContext {
  const libraryIds = new Set(library.map((a) => a.id))
  const allAssets = mergeAssets(library, chatAssets)

  return {
    connected,
    assets: allAssets.map((asset) => {
      const r = checkRights(asset)
      return {
        id: asset.id,
        kind: asset.kind,
        name: asset.name,
        source: libraryIds.has(asset.id) ? "library" : "chat",
        rights: {
          allowed: r.allowed,
          tone: r.tone,
          label: r.label,
          ...(r.reason ? { reason: r.reason } : {}),
        },
        ...(asset.derivedFrom?.length ? { derivedFrom: asset.derivedFrom } : {}),
        ...(asset.wears?.length ? { wears: asset.wears } : {}),
      }
    }),
    recentPlans: recentPlans
      .filter((r) =>
        r.status === "completed" || r.status === "failed" || r.status === "stopped" || r.status === "interrupted",
      )
      .slice(-5)
      .map((r) => ({
        planId: r.planId,
        title: r.title,
        status: r.status,
        createdAssetIds: r.createdAssetIds,
        ...(r.error ? { error: r.error } : {}),
      })),
  }
}

export function formatPlanResultMessage(run: PlanRunState, assetsById: ReadonlyMap<string, Asset>): string {
  const stepLines = run.steps.map((s) => {
    if (s.status === "completed") {
      const names = s.assetIds
        .map((id) => {
          const a = assetsById.get(id)
          return a ? `${a.name} (id: ${a.id}, kind: ${a.kind})` : id
        })
        .join(", ")
      return `${s.stepId} (${s.toolId}): ok${s.demo ? " [demo]" : ""} -> ${names}`
    }
    return `${s.stepId} (${s.toolId}): ${s.status}${s.message ? ` (${s.message})` : ""}`
  })

  return `${PLAN_RESULT_PREFIX}Plan "${run.title}" (${run.planId}) ${run.status}: ${stepLines.join(" | ")}`
}

export function isPlanResultMessage(text: string): boolean {
  return text.startsWith(PLAN_RESULT_PREFIX)
}

export function summarizePlanResultDisplay(text: string): string {
  if (!isPlanResultMessage(text)) return text
  return text.slice(PLAN_RESULT_PREFIX.length)
}
