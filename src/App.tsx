import { Library, X } from "lucide-react"
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { AgentChat } from "@/components/chat/AgentChat"
import { AgentSidebar } from "@/components/chat/AgentSidebar"
import { MobileMenuContext } from "@/components/chat/context"
import { AddAssetDialog } from "@/components/AddAssetDialog"
import { canEditAssetRights, canRemoveAsset } from "@/components/AssetActions"
import { HistoryArchive } from "@/components/HistoryArchive"
import { RightsPanel } from "@/components/RightsPanel"
import { ThemeToggle, useTheme } from "@/components/ThemeToggle"
import { SettingsDialog } from "@/components/SettingsDialog"
import { Sidebar, type Mode } from "@/components/Sidebar"
import { TabBar } from "@/components/TabBar"
import { inOrder, resolvePicks, slotFor, type Picks } from "@/components/slots"
import { ToolGallery } from "@/components/ToolGallery"
import { ToolLibrary } from "@/components/ToolLibrary"
import { ToolWorkspace, type Result } from "@/components/ToolWorkspace"
import { Button, buttonVariants } from "@/components/ui/button"
import { Drawer, DrawerClose, DrawerContent } from "@/components/ui/dialog"
import { dismissToast, toast, Toasts } from "@/components/ui/toast"
import { Notice } from "@/components/ui/status"
import { readApiKeys, setStudioFal } from "@/lib/api-keys"
import { archiveEntries, type ArchiveEntry } from "@/lib/archive"
import { mergeAssets } from "@/lib/chat/context"
import { planNews } from "@/lib/chat/news"
import type { PlanRunState } from "@/lib/chat/runner"
import { clearChatStore, clearSavedEveSession, deleteChatAsset, loadChatStore, putChatAsset, readAgentUrl, updateChatAssetIfExists } from "@/lib/chat/store"
import { LIBRARY } from "@/lib/data"
import { all, clear, deleteItem, put } from "@/lib/db"
import { addHistory, inlined, listHistory, loadMe, type Me, type Saved } from "@/lib/history"
import { loadPexels, PEXELS_STORE, readPexels } from "@/lib/pexels"
import { readPins, savePins, togglePin } from "@/lib/pins"
import { defaultChoices, GROUPS, runTool, toolById, type Brief, type Tool } from "@/lib/tools"
import { checkRights } from "@/lib/rights"
import { liteBackdrop } from "@/lib/lite"
import type { Asset, Kind } from "@/lib/types"

// The WebGL backdrops load after the first paint; the shell's CSS photo (dark) or page colour (light) shows until then.
const SkyDither = lazy(() => import("@/components/SkyDither").then((m) => ({ default: m.SkyDither })))
const Grainient = lazy(() => import("@/components/reactbits/Grainient"))

/** Saved rows go first in the list they join, without repeating any already there. */
const missing = <T extends { id: string }>(rows: T[], list: T[]) => rows.filter((r) => !list.some((x) => x.id === r.id))

const DESKTOP_MEDIA = "(min-width: 768px) and (min-height: 500px)"
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia?.(DESKTOP_MEDIA)
  if (!query) return () => {}
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}
const getIsDesktop = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia(DESKTOP_MEDIA).matches
const getServerDesktop = () => true

export function App() {
  const isDesktop = useSyncExternalStore(subscribeDesktop, getIsDesktop, getServerDesktop)
  const [drawerOpen, setDrawerOpen] = useState(false)
  useEffect(() => { if (isDesktop) setDrawerOpen(false) }, [isDesktop])
  const mobileMenu = useMemo(
    () => (isDesktop ? null : { open: drawerOpen, onOpen: () => setDrawerOpen(true) }),
    [drawerOpen, isDesktop],
  )
  const [saved, setSaved] = useState<Saved[]>([])
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [selectedId, setSelectedId] = useState<string>()
  const [historyQuery, setHistoryQuery] = useState("")
  const [focusHistorySearch, setFocusHistorySearch] = useState(false)
  const historySearchRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<Mode>("agent")
  // Any change of page closes the phone drawer.
  useEffect(() => { setDrawerOpen(false) }, [mode])
  const [lite] = useState(liteBackdrop)
  const [theme, setTheme] = useTheme()
  const [openId, setOpenId] = useState<string | null>(null)
  const [lastId, setLastId] = useState<string | null>(null)
  const [group, setGroup] = useState(GROUPS[0])
  const [pins, setPins] = useState(readPins)
  const [library, setLibrary] = useState<Asset[]>(() => [...LIBRARY, ...readPexels()])
  // Kept per tool, so switching tools loses nothing.
  const [picks, setPicks] = useState<Record<string, Picks>>({})
  const [targets, setTargets] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [choices, setChoices] = useState<Record<string, Record<string, string>>>({})
  const [mask, setMask] = useState<{ toolId: string; for: string; src: string } | undefined>(undefined)
  const [results, setResults] = useState<Record<string, Result>>({})
  const [running, setRunning] = useState<ReadonlySet<string>>(new Set())
  const runningRef = useRef(new Set<string>())
  const activityRef = useRef({ plans: 0, sending: false, mutating: false, deleting: false })
  const hydrationRef = useRef(0)
  const [storesLoaded, setStoresLoaded] = useState(false)
  const [runErrors, setRunErrors] = useState<Record<string, string>>({})
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null)
  const [assetMutationBusy, setAssetMutationBusy] = useState(false)
  const [, setActivityRevision] = useState(0)
  const notifyActivity = useCallback(() => setActivityRevision((revision) => revision + 1), [])
  /** Highlighted in the library while the gallery shows. */
  const [browsed, setBrowsed] = useState<string>()
  const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(new Set())
  const [keys, setKeys] = useState(readApiKeys)
  const [storageError, setStorageError] = useState(false)
  const [chatAssets, setChatAssets] = useState<Asset[]>([])
  const [planRuns, setPlanRuns] = useState<Record<string, PlanRunState>>({})
  const [runsLoaded, setRunsLoaded] = useState(false)
  const [draftAddition, setDraftAddition] = useState<Asset | null>(null)
  const [chatResetNonce, setChatResetNonce] = useState(0)
  const [falKeyRequest, setFalKeyRequest] = useState(0)
  const [serverStatus, setServerStatus] = useState<"checking" | "online" | "offline">("checking")
  const here = mode === "agent" ? "agent" : mode === "tools" ? openId : null
  const hereRef = useRef(here)
  hereRef.current = here
  // Read at click time, so "View" uses the current openId rather than the one when the toast appeared.
  const viewRef = useRef((place: string) => { void place })
  // One toast per place ("agent" or a tool id): a newer run there replaces it, different places stack.
  const announce = useCallback((news: { title: string; detail?: string; ok: boolean; place: string }) => {
    if (hereRef.current === news.place) return
    toast({
      id: `run-${news.place}`,
      message: news.title,
      description: news.detail,
      state: news.ok ? "success" : "error",
      action: { label: "View", run: () => viewRef.current(news.place) },
    })
  }, [])
  // Going there yourself closes it.
  useEffect(() => { if (here) dismissToast(`run-${here}`) }, [here])
  // The agent view is always dark glass over its gradient. Set on <html> so menus and dialogs, which render outside the shell, match.
  const seenRunsRef = useRef(planRuns)
  useEffect(() => {
    const news = planNews(seenRunsRef.current, planRuns)
    seenRunsRef.current = planRuns
    if (news) announce({ ...news, ok: news.title === "Plan finished", place: "agent" })
  }, [planRuns, announce])
  const latestAssetsRef = useRef({ library, chatAssets })
  latestAssetsRef.current = { library, chatAssets }
  const allAgentAssets = useMemo(() => mergeAssets(library, chatAssets), [library, chatAssets])
  const entries = useMemo(() => archiveEntries(saved), [saved])
  const visibleEntries = useMemo(() => {
    const query = historyQuery.trim().toLocaleLowerCase()
    return query
      ? entries.filter((entry) => entry.title.toLocaleLowerCase().includes(query))
      : entries
  }, [entries, historyQuery])
  const selectedEntry = visibleEntries.find((entry) => entry.id === selectedId) ?? visibleEntries[0]
  const savedCount = entries.length

  const checkServer = useCallback(() => {
    setServerStatus("checking")
    fetch(`${readAgentUrl()}/eve/v1/health`, { cache: "no-store" })
      .then((res) => setServerStatus(res.ok ? "online" : "offline"))
      .catch(() => setServerStatus("offline"))
  }, [])

  useEffect(() => {
    checkServer()
  }, [checkServer])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.shiftKey ||
        document.querySelector('[role="dialog"][aria-modal="true"]') ||
        (event.target instanceof Element && event.target.closest('[role="dialog"]'))
      ) return
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return
      event.preventDefault()
      setMode("history")
      setFocusHistorySearch(true)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  useEffect(() => {
    if (mode !== "history" || !focusHistorySearch) return
    historySearchRef.current?.focus()
    setFocusHistorySearch(false)
  }, [focusHistorySearch, mode])

  useEffect(() => {
    const generation = ++hydrationRef.current
    let active = true
    let pending = 2
    const settled = () => {
      pending -= 1
      if (pending === 0 && active && hydrationRef.current === generation) setStoresLoaded(true)
    }
    all("library").then((assets) => {
      if (!active || hydrationRef.current !== generation) return
      setLibrary((l) => [...l, ...missing(assets, l)])
      void moveOldHistory(assets)
    }).catch(() => {
      if (active && hydrationRef.current === generation) setStorageError(true)
    }).finally(settled)
    loadChatStore().then((chat) => {
      if (!active || hydrationRef.current !== generation) return
      if (chat.assets.length > 0) setChatAssets((c) => [...c, ...missing(chat.assets, c)])
      if (chat.runs.length > 0) {
        setPlanRuns((r) => ({
          ...Object.fromEntries(chat.runs.map((run) => [run.key, run])),
          ...r,
        }))
      }
      setRunsLoaded(true)
    }).catch(() => {
      if (active && hydrationRef.current === generation) setStorageError(true)
    }).finally(settled)
    return () => { active = false }
  }, [])
  const loadHistory = useCallback(() => {
    listHistory().then((rows) => {
      setSaved((s) => [...s.filter((r) => !rows.some((x) => x.asset.id === r.asset.id)), ...rows])
      setHistoryError(null)
    }).catch(() => setHistoryError("History can't be reached."))
  }, [])
  useEffect(loadHistory, [loadHistory])
  const refreshMe = useCallback(() => {
    loadMe().then((next) => { setStudioFal(next.fal); setMe(next) }).catch(() => {})
  }, [])
  useEffect(refreshMe, [refreshMe])
  const falOn = keys.fal !== "" || !!me?.fal
  /**
   * Before History had a server, each browser kept results itself: library assets with `archivedAt`.
   * Copy those up so nothing made earlier is lost. Runs on every load, so it must be cheap once done.
   * Tools: `addHistory(asset)` (the server ignores an id it already has), `setSaved`, `localStorage`.
   */
  async function moveOldHistory(assets: Asset[]) {
    // TODO(human)
  }
  const addAsset = (asset: Asset) => {
    setLibrary((l) => [...l, asset])
    put("library", asset).catch(() => setStorageError(true))
  }
  const deleteImages = async () => {
    const activeRun = runningRef.current.size > 0 || activityRef.current.plans > 0 ||
      Object.values(planRuns).some((run) => run.status === "running")
    if (!storesLoaded) throw Error("Wait for saved records to finish loading before deleting.")
    if (activeRun || activityRef.current.sending || activityRef.current.mutating || activityRef.current.deleting)
      throw Error("Finish running image work and Agent sends before deleting.")
    activityRef.current.deleting = true
    hydrationRef.current += 1
    try {
      await Promise.all([clear(), clearChatStore()])
      localStorage.removeItem(PEXELS_STORE)
      clearSavedEveSession()
      setLibrary(LIBRARY)
      setSelectedId(undefined)
      setBrowsed(undefined)
      setChatAssets([])
      setPlanRuns({})
      setRunsLoaded(true)
      setStoresLoaded(true)
      setStorageError(false)
      setChatResetNonce((n) => n + 1)
      setSavedIds(new Set())
      setResults({})
      setPicks({})
      setMask(undefined)
      setDraftAddition(null)
      setEditingAsset(null)
      setRunErrors({})
    } catch {
      setStorageError(true)
      throw Error("Couldn't delete all saved images and local chat. No in-memory data was cleared; try again.")
    } finally {
      activityRef.current.deleting = false
    }
  }
  const registerChatAssets = useCallback((assets: Asset[]) => {
    setChatAssets((prev) => [...prev, ...missing(assets, prev)])
    for (const a of assets) void putChatAsset(a)
  }, [])
  const save = (asset: Asset) => {
    if (savedIds.has(asset.id) || library.some((a) => a.id === asset.id)) return
    setSavedIds((s) => new Set(s).add(asset.id))
    addAsset(asset)
  }
  const keep = async (asset: Asset) => {
    save({ ...asset, archivedAt: new Date().toISOString() })
    try {
      const row = await addHistory(asset)
      setSaved((s) => [row, ...s.filter((r) => r.asset.id !== asset.id)])
    } catch (e) {
      setHistoryError(`Couldn't add ${asset.name} to History (${(e as Error).message}). It's still in this browser.`)
    }
  }
  const hasActiveWork = () =>
    runningRef.current.size > 0 ||
    activityRef.current.plans > 0 ||
    Object.values(planRuns).some((run) => run.status === "running")
  const canChangeAssets = () =>
    !hasActiveWork() && !activityRef.current.sending && !activityRef.current.mutating && !activityRef.current.deleting
  const invalidateAssetSelections = (id: string) => {
    setPicks((current) => Object.fromEntries(Object.entries(current).map(([toolId, picks]) => [
      toolId,
      Object.fromEntries(Object.entries(picks).map(([key, pickId]) => [key, pickId === id ? undefined : pickId])),
    ])))
    setBrowsed((current) => current === id ? undefined : current)
    setDraftAddition((current) => current?.id === id ? null : current)
  }
  const updateAssetRights = async (updated: Asset) => {
    const current = latestAssetsRef.current.library.find((asset) => asset.id === updated.id) ??
      latestAssetsRef.current.chatAssets.find((asset) => asset.id === updated.id)
    if (!current || !canEditAssetRights(current) || !canChangeAssets()) throw Error("Finish running work before changing image rights.")
    const next = { ...current, rights: updated.rights }
    activityRef.current.mutating = true
    setAssetMutationBusy(true)
    try {
      await updateChatAssetIfExists(next)
      await put("library", next)
      const library = latestAssetsRef.current.library.some((asset) => asset.id === next.id)
        ? latestAssetsRef.current.library.map((asset) => asset.id === next.id ? next : asset)
        : [...latestAssetsRef.current.library, next]
      const chatAssets = latestAssetsRef.current.chatAssets.map((asset) => asset.id === next.id ? next : asset)
      latestAssetsRef.current = { library, chatAssets }
      setLibrary(library)
      setChatAssets(chatAssets)
      invalidateAssetSelections(next.id)
    } catch {
      setStorageError(true)
      throw Error("Couldn't save the rights changes. Try again.")
    } finally {
      activityRef.current.mutating = false
      setAssetMutationBusy(false)
    }
  }
  const removeAsset = async (asset: Asset) => {
    const current = latestAssetsRef.current.library.find((item) => item.id === asset.id) ??
      latestAssetsRef.current.chatAssets.find((item) => item.id === asset.id)
    if (!current || !canRemoveAsset(current) || !canChangeAssets()) throw Error("Finish running work before removing an image.")
    activityRef.current.mutating = true
    setAssetMutationBusy(true)
    try {
      await deleteChatAsset(current.id)
      await deleteItem("library", current.id)
      const library = latestAssetsRef.current.library.filter((item) => item.id !== current.id)
      const chatAssets = latestAssetsRef.current.chatAssets.filter((item) => item.id !== current.id)
      latestAssetsRef.current = { library, chatAssets }
      setLibrary(library)
      setChatAssets(chatAssets)
      invalidateAssetSelections(current.id)
      setSavedIds((saved) => { const next = new Set(saved); next.delete(current.id); return next })
      setResults((results) => Object.fromEntries(Object.entries(results).map(([toolId, result]) => {
        const remaining = [result.asset, ...(result.others ?? [])].filter((item): item is Asset => !!item && item.id !== current.id)
        return [toolId, { ...result, asset: remaining[0] ?? null, others: remaining.slice(1) }]
      })))
    } catch {
      setStorageError(true)
      throw Error("Couldn't remove the image from all local stores. Try again.")
    } finally {
      activityRef.current.mutating = false
      setAssetMutationBusy(false)
    }
  }
  const pin = (id: string) => {
    const next = togglePin(pins, id)
    setPins(next)
    savePins(next)
  }
  const open = (id: string | null) => {
    setLastId(openId)
    setOpenId(id)
  }
  viewRef.current = (place) => {
    if (place === "agent") return setMode("agent")
    if (openId !== place) open(place)
    setMode("tools")
  }
  const useArchived = async (entry: ArchiveEntry, archivedTool: Tool) => {
    const asset = entry.asset
    const slot = slotFor(archivedTool, asset.kind)
    if (!slot || !checkRights(asset).allowed) return
    if (!library.some((item) => item.id === asset.id)) {
      try { save(await inlined(asset)) } catch { return setHistoryError(`Couldn't load ${asset.name} from History. Try again.`) }
    }
    fill(archivedTool.id, slot.key, asset.id)
    open(archivedTool.id)
    setMode("tools")
  }

  const tool = openId ? toolById(openId) : undefined
  const picked = tool ? resolvePicks(tool, picks[tool.id] ?? {}, allAgentAssets) : {}
  const target = tool && (targets[tool.id] ?? tool.inputs[0]?.key)
  const paintedId = tool?.paint ? picked[tool.paint.slot]?.id : undefined
  // Keep mask state in lockstep with MaskPainter's mount lifecycle: leaving "tools" unmounts the canvas.
  useEffect(() => {
    setMask(undefined)
  }, [tool?.id, paintedId, mode])
  const activeMask = mode === "tools" && mask && tool && paintedId && mask.toolId === tool.id && mask.for === paintedId
    ? { for: mask.for, src: mask.src }
    : undefined
  const brief: Brief = {
    note: (tool && notes[tool.id]) ?? "",
    choice: tool ? { ...defaultChoices(tool), ...choices[tool.id] } : {},
    ...(activeMask ? { mask: activeMask } : {}),
  }
  const result = (tool && results[tool.id]) ?? null
  const ready = tool ? inOrder(tool, picked) : []
  const shortcuts = [...pins, ...(openId && !pins.includes(openId) ? [openId] : [])].map(toolById).filter((t): t is Tool => !!t)
  const gallery = mode === "tools" && !tool
  const assetActionsDisabled = assetMutationBusy || !canChangeAssets()

  const fill = (id: string, key: string, assetId: string | undefined) => setPicks((p) => ({ ...p, [id]: { ...p[id], [key]: assetId } }))
  const pick = (kind: Kind, assetId: string) => {
    if (!tool) return setBrowsed(assetId)
    const slot = slotFor(tool, kind, target)
    if (slot) fill(tool.id, slot.key, assetId)
  }
  // `t` is the tool that was open when this run started.
  const run = async (t: Tool) => {
    if (runningRef.current.has(t.id) || activityRef.current.deleting || activityRef.current.mutating) return
    runningRef.current.add(t.id)
    setRunning((s) => new Set(s).add(t.id))
    setRunErrors((current) => { const next = { ...current }; delete next[t.id]; return next })
    try {
      const next = await runTool(t, picked, brief, falOn)
      if (!next.asset) {
        setRunErrors((current) => ({ ...current, [t.id]: next.message ?? "No image came back. Try again when ready." }))
        announce({ title: `${t.name} didn't finish`, ok: false, place: t.id })
        return
      }
      setResults((r) => ({ ...r, [t.id]: { ...next, from: inOrder(t, picked) } }))
      announce({ title: `${t.name} is ready`, ok: true, place: t.id })
      // Last first, so the first image of a set ends up on top of the history.
      if (!next.demo) for (const asset of [next.asset, ...(next.others ?? [])].reverse()) await keep(asset)
    } catch (error) {
      setRunErrors((current) => ({ ...current, [t.id]: error instanceof Error ? error.message : "The tool could not run." }))
      announce({ title: `${t.name} didn't finish`, ok: false, place: t.id })
    } finally {
      runningRef.current.delete(t.id)
      refreshMe()
      setRunning((s) => { const rest = new Set(s); rest.delete(t.id); return rest })
    }
  }
  const tryOn = toolById("try-on")
  const tryOnSlot = tryOn && slotFor(tryOn, "dress")
  const useOnModel = tryOn && tryOnSlot && ((asset: Asset) => {
    save(asset)
    fill(tryOn.id, tryOnSlot.key, asset.id)
    open(tryOn.id)
    setMode("tools")
  })
  const loadPexelsModels = async () => {
    const models = await loadPexels()
    setLibrary((l) => [...l.filter((a) => a.collection !== "pexels"), ...models])
  }

  const sidebar = (
    <Sidebar
      entries={visibleEntries}
      selectedId={selectedEntry?.id}
      savedCount={savedCount}
      query={historyQuery}
      onQueryChange={setHistoryQuery}
      historySearchRef={historySearchRef}
      onSelect={(id) => { setSelectedId(id); if (!isDesktop) setDrawerOpen(false) }}
      mode={mode}
      onModeChange={setMode}
      nav={isDesktop}
      onToolGroup={(g) => { setGroup(g); open(null); setMode("tools"); if (!isDesktop) setDrawerOpen(false) }}
      settings={<div className="ml-auto flex items-center gap-1 pointer-coarse:gap-2">
        <ThemeToggle theme={theme} onChange={setTheme} />
        <SettingsDialog
          onSave={setKeys}
          onDeleteImages={deleteImages}
          me={me}
          onOpen={refreshMe}
          openFalRequest={falKeyRequest}
          canDelete={storesLoaded && canChangeAssets()}
          deleteDisabledReason={!storesLoaded ? "Saved records are still loading." : "Finish running image work and Agent sends first."}
        />
      </div>}
      close={!isDesktop ? (
        <DrawerClose aria-label="Close library" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
          <X />
        </DrawerClose>
      ) : undefined}
      tools={
        <ToolLibrary
          tool={tool}
          shortcuts={shortcuts}
          onOpen={(id) => { open(id); if (!isDesktop && id) setDrawerOpen(false) }}
          assets={allAgentAssets}
          selectedId={(kind) => { const slot = tool && slotFor(tool, kind, target); return tool ? slot && picked[slot.key]?.id : browsed }}
          onSelect={pick}
          onAdd={(asset) => { addAsset(asset); pick(asset.kind, asset.id) }}
          onLoadPexels={loadPexelsModels}
          manageSelectedId={(kind) => {
            const slot = tool && slotFor(tool, kind, target)
            return tool ? slot && picks[tool.id]?.[slot.key] : browsed
          }}
          actionsDisabled={assetActionsDisabled}
          onEditRights={(asset) => {
            if (canEditAssetRights(asset) && canChangeAssets()) setEditingAsset(asset)
          }}
          onRemoveAsset={removeAsset}
        />
      }
      agent={
        <AgentSidebar
          assets={allAgentAssets}
          onPickAsset={(asset) => { setDraftAddition(asset); if (!isDesktop) setDrawerOpen(false) }}
          onAddAsset={(asset) => {
            addAsset(asset)
            setDraftAddition(asset)
            if (!isDesktop) setDrawerOpen(false)
          }}
        />
      }
    />
  )

  return (
    <div data-mode={mode} className="studio-shell grid h-svh min-h-[680px] min-w-0 grid-cols-[230px_minmax(0,1fr)_250px] gap-3 bg-muted/60 p-3">
      {mode === "agent" && (
        <a
          href="#agent-message"
          className="agent-skip-link sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
        >
          Skip to message
        </a>
      )}
      <Suspense fallback={null}>
        {theme === "dark" && <SkyDither />}
        {theme === "light" && (
          // On touch screens and with reduced data: a still picture at 1x, no stirring under the finger.
          <Grainient className="studio-backdrop" colors={["#120f17", "#2a0f0a", "#9a3412", "#f97316", "#fed7aa"]}
            angle={55} flow={0} silk={0.21} grainAmount={0.04} lightMode
            {...(lite ? { speed: 0, grainAnimated: false, dpr: 1, interactive: false, clickSwirl: false, intro: false } : {})} />
        )}
      </Suspense>
      {isDesktop ? sidebar : (
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerContent title="Library" keepMounted>
            {sidebar}
          </DrawerContent>
        </Drawer>
      )}
      <main id="studio-main" className="flex min-h-0 min-w-0 flex-col items-center">
        {!isDesktop && mode !== "agent" && (
          <div className="flex w-full shrink-0 items-center gap-2 pb-2">
            <Button type="button" variant="outline" size="sm" aria-label="Open library" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
              <Library className="size-4" aria-hidden />
              Library
            </Button>
          </div>
        )}
        {storageError && <Notice className="mt-3" title="This browser's storage is unavailable. Plan runs are disabled until chat records load; download any images you want to keep." />}
        <div className={mode === "agent" ? "flex min-h-0 w-full flex-1 flex-col" : "hidden"}>
          <MobileMenuContext.Provider value={mobileMenu}>
            <AgentChat
            library={library}
            chatAssets={chatAssets}
            planRuns={planRuns}
            setPlanRuns={setPlanRuns}
            runsLoaded={runsLoaded}
            activityRef={activityRef}
            connected={falOn}
            isSaved={(asset) => savedIds.has(asset.id) || library.some((a) => a.id === asset.id)}
            onSaveAsset={save}
            onKeepResult={keep}
            onRegisterChatAssets={registerChatAssets}
            onAddAsset={addAsset}
            onUseOnModel={useOnModel}
            onOpenTool={(toolId, draft, resolvedInputs) => {
              const targetTool = toolById(toolId)
              if (!targetTool) return
              if (draft) {
                const byId = new Map(allAgentAssets.map((asset) => [asset.id, asset]))
                const seeded = Object.fromEntries(targetTool.inputs.map((slot) => {
                  const id = resolvedInputs?.[slot.key]
                  const asset = id ? byId.get(id) : undefined
                  return [slot.key, asset && slot.kinds.includes(asset.kind) && checkRights(asset).allowed ? id : undefined]
                }))
                setPicks((current) => ({ ...current, [toolId]: seeded }))
                setNotes((current) => ({ ...current, [toolId]: draft.note }))
                setChoices((current) => ({ ...current, [toolId]: draft.choices }))
              }
              open(toolId)
              setMode("tools")
            }}
            onLoadPexels={loadPexelsModels}
            onEditRights={(asset) => {
              if (canEditAssetRights(asset) && canChangeAssets()) setEditingAsset(asset)
            }}
            onRemoveAsset={removeAsset}
            assetActionsDisabled={assetActionsDisabled}
            onActivityChange={notifyActivity}
            draftAddition={draftAddition}
            onConsumeDraftAddition={() => setDraftAddition(null)}
            serverStatus={serverStatus}
            onCheckServer={checkServer}
            onOpenSettings={() => setFalKeyRequest((n) => n + 1)}
            resetNonce={chatResetNonce}
          />
          </MobileMenuContext.Provider>
        </div>
        {(gallery || (mode === "tools" && tool) || mode === "history") && (
          <div className="studio-pane flex min-h-0 w-full flex-1 flex-col items-center">
            <div
              key={gallery ? "gallery" : mode === "tools" && tool ? `tool-${tool.id}` : "history"}
              className="studio-view-enter flex min-h-0 w-full flex-1 flex-col items-center"
            >
              {gallery ? (
                <ToolGallery group={group} onGroupChange={setGroup} pins={pins} connected={falOn} onPin={pin} onOpen={open} returnTo={lastId} />
              ) : mode === "tools" && tool ? (
                <ToolWorkspace
                  key={tool.id}
                  tool={tool}
                  picked={picked}
                  target={target}
                  onTarget={(key) => setTargets((t) => ({ ...t, [tool.id]: key }))}
                  onClear={(key) => fill(tool.id, key, undefined)}
                  brief={brief}
                  onNote={(note) => setNotes((n) => ({ ...n, [tool.id]: note }))}
                  onChoice={(id, value) => setChoices((c) => ({ ...c, [tool.id]: { ...c[tool.id], [id]: value } }))}
                  onMask={(src) => setMask(tool && paintedId && src ? { toolId: tool.id, for: paintedId, src } : undefined)}
                  result={result}
                  runError={runErrors[tool.id]}
                  running={running.has(tool.id)}
                  isSaved={(asset) => savedIds.has(asset.id)}
                  connected={falOn}
                  pinned={pins.includes(tool.id)}
                  onPin={() => pin(tool.id)}
                  onBack={() => open(null)}
                  onRun={() => run(tool)}
                  onSave={save}
                  onUseOnModel={useOnModel}
                  assets={allAgentAssets}
                  onFill={(key, asset) => fill(tool.id, key, asset.id)}
                  onAddAsset={addAsset}
                />
              ) : (
                <HistoryArchive
                  entry={selectedEntry}
                  onUse={useArchived}
                  error={historyError}
                  onRetry={loadHistory}
                  onOpenTools={() => setMode("tools")}
                  query={historyQuery}
                  savedCount={savedCount}
                />
              )}
            </div>
          </div>
        )}
      </main>
      {gallery || mode === "agent" || mode === "history" ? null : mode === "tools" ? (
        <RightsPanel assets={result?.asset ? [...ready.filter((a) => a.id !== result.asset?.id), result.asset] : ready} />
      ) : null}
      {!isDesktop && (
        <TabBar mode={mode} onModeChange={(next) => {
          // Tools again, from inside a tool, goes back to the gallery.
          if (next === "tools" && mode === "tools" && openId) open(null)
          setMode(next)
        }} />
      )}
      {/* In a portal: the shell is its own stacking context, which would keep toasts under the phone drawer. */}
      {createPortal(<Toasts />, document.body)}
      {editingAsset && (
        <AddAssetDialog
          key={editingAsset.id}
          kind={editingAsset.kind}
          editing={editingAsset}
          open
          hideTrigger
          onOpenChange={(open) => { if (!open) setEditingAsset(null) }}
          onAdd={updateAssetRights}
        />
      )}
    </div>
  )
}
