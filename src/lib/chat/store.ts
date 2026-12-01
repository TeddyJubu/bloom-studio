import type { ClientSessionState, SessionStreamEvent } from "eve/client"
import type { Asset } from "@/lib/types"
import { restorePlanRun, type PlanRunState } from "./runner"

const SESSION_KEY = "image-studio:eve-session:v1"
const AGENT_URL_KEY = "image-studio:eve-url:v1"
export const DEFAULT_AGENT_URL = "http://127.0.0.1:2000"

export interface SavedEveSession {
  session?: ClientSessionState
  events: SessionStreamEvent[]
}

export function readAgentUrl(): string {
  const envUrl = import.meta.env.VITE_AGENT_URL
  if (typeof envUrl === "string" && envUrl.trim()) return envUrl.trim().replace(/\/+$/, "")
  try {
    const stored = localStorage.getItem(AGENT_URL_KEY)
    if (stored && stored.trim()) return stored.trim().replace(/\/+$/, "")
  } catch {
    // Ignore storage access errors.
  }
  return DEFAULT_AGENT_URL
}

export function readSavedSession(): SavedEveSession {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return { events: [] }
    const parsed = JSON.parse(raw) as Partial<SavedEveSession>
    if (!parsed || typeof parsed !== "object") return { events: [] }
    return {
      session: parsed.session,
      events: Array.isArray(parsed.events) ? parsed.events : [],
    }
  } catch {
    return { events: [] }
  }
}

export function saveEveSession(session: ClientSessionState | undefined, events: readonly SessionStreamEvent[]): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY)
      return
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify({ session, events }))
  } catch {
    // Ignore quota or storage restrictions.
  }
}

export function clearSavedEveSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // Ignore.
  }
}

interface ChatStores {
  assets: Asset
  runs: PlanRunState
}

let opening: Promise<IDBDatabase> | undefined
function openChatDb() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB unavailable"))
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("image-studio-chat", 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore("assets", { keyPath: "item.id" })
      req.result.createObjectStore("runs", { keyPath: "item.key" })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((e) => {
    opening = undefined
    throw e
  })
  return opening
}

async function runChatDb<T>(
  stores: (keyof ChatStores)[],
  mode: IDBTransactionMode,
  fn: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const tx = (await openChatDb()).transaction(stores, mode)
  const req = fn(tx)
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req?.result)
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

export async function putChatAsset(asset: Asset): Promise<void> {
  try {
    await runChatDb(["assets"], "readwrite", (tx) => {
      tx.objectStore("assets").put({ item: asset, savedAt: Date.now() })
    })
  } catch {
    // Fallback gracefully if IndexedDB is unavailable.
  }
}

export async function updateChatAssetIfExists(asset: Asset): Promise<boolean> {
  const existing = await runChatDb<{ item: Asset; savedAt: number } | undefined>(["assets"], "readonly", (tx) =>
    tx.objectStore("assets").get(asset.id),
  )
  if (!existing) return false
  await runChatDb(["assets"], "readwrite", (tx) => {
    tx.objectStore("assets").put({ item: asset, savedAt: Date.now() })
  })
  return true
}

export async function deleteChatAsset(id: string): Promise<void> {
  await runChatDb(["assets"], "readwrite", (tx) => {
    tx.objectStore("assets").delete(id)
  })
}

export async function putPlanRun(run: PlanRunState): Promise<void> {
  await runChatDb(["runs"], "readwrite", (tx) => {
    tx.objectStore("runs").put({ item: run, savedAt: Date.now() })
  })
}

/** Moves a saved run on from `waiting` in one transaction, so two tabs can't both act on one approval. */
export async function claimWaitingRun(next: PlanRunState): Promise<boolean> {
  let claimed = false
  await runChatDb(["runs"], "readwrite", (tx) => {
    const runs = tx.objectStore("runs")
    const saved = runs.get(next.key)
    saved.onsuccess = () => {
      if ((saved.result as { item: PlanRunState } | undefined)?.item.status !== "waiting") return
      runs.put({ item: next, savedAt: Date.now() })
      claimed = true
    }
  })
  return claimed
}

export async function loadChatStore(): Promise<{ assets: Asset[]; runs: PlanRunState[] }> {
  const [assetRows, runRows] = await Promise.all([
    runChatDb<{ item: Asset; savedAt: number }[]>(["assets"], "readonly", (tx) =>
      tx.objectStore("assets").getAll(),
    ),
    runChatDb<{ item: PlanRunState; savedAt: number }[]>(["runs"], "readonly", (tx) =>
      tx.objectStore("runs").getAll(),
    ),
  ])
  const assets = (assetRows ?? []).sort((a, b) => a.savedAt - b.savedAt).map((r) => r.item)
  const runs = (runRows ?? []).sort((a, b) => a.savedAt - b.savedAt).map((r) => restorePlanRun(r.item))
  return { assets, runs }
}

export async function clearChatStore(): Promise<void> {
  await runChatDb(["assets", "runs"], "readwrite", (tx) => {
    tx.objectStore("assets").clear()
    tx.objectStore("runs").clear()
  })
}
