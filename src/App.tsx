import { useEffect, useState } from "react"
import { Layers2, Scaling, WandSparkles } from "lucide-react"
import { CanvasToolbar } from "@/components/CanvasToolbar"
import { PromptBar } from "@/components/PromptBar"
import { RightsPanel } from "@/components/RightsPanel"
import { SettingsDialog } from "@/components/SettingsDialog"
import { SettingsPanel } from "@/components/SettingsPanel"
import { Sidebar, type Mode } from "@/components/Sidebar"
import { inOrder, resolvePicks, slotFor, type Picks } from "@/components/slots"
import { ToolGallery } from "@/components/ToolGallery"
import { ToolLibrary } from "@/components/ToolLibrary"
import { ToolWorkspace, type Result } from "@/components/ToolWorkspace"
import { Button } from "@/components/ui/button"
import { readApiKeys } from "@/lib/api-keys"
import { DEFAULT_SETTINGS, HISTORY, LIBRARY, RATIOS, STYLES } from "@/lib/data"
import { all, clear, put } from "@/lib/db"
import { textToImage } from "@/lib/fal"
import { loadPexels, PEXELS_STORE, readPexels } from "@/lib/pexels"
import { readPins, savePins, togglePin } from "@/lib/pins"
import { defaultChoices, GROUPS, runTool, toolById, type Tool } from "@/lib/tools"
import type { Asset, HistoryItem, Kind } from "@/lib/types"

const MAX_WIDTH = 560
const randomSeed = () => String(Math.floor(Math.random() * 1e5))
const historyItem = (prompt: string, src: string, ratio: string): HistoryItem => ({
  id: crypto.randomUUID(), prompt, src, ratio,
  createdAt: new Date().toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
})
const SHAPES: [string, number][] = [["9:16", 9 / 16], ["2:3", 2 / 3], ["3:4", 3 / 4], ["4:5", 4 / 5], ["1:1", 1], ["5:4", 5 / 4], ["4:3", 4 / 3], ["3:2", 3 / 2], ["16:9", 16 / 9], ["21:9", 21 / 9]]
/** The nearest common ratio, for the history label. */
function ratioOf(src: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const off = (r: number) => Math.abs(Math.log(img.naturalWidth / img.naturalHeight / r))
      resolve(SHAPES.reduce((best, s) => (off(s[1]) < off(best[1]) ? s : best))[0])
    }
    img.onerror = () => resolve("Image")
    img.src = src
  })
}
/** Saved rows go first in the list they join, without repeating any already there. */
const missing = <T extends { id: string }>(rows: T[], list: T[]) => rows.filter((r) => !list.some((x) => x.id === r.id))

export function App() {
  const [items, setItems] = useState(HISTORY)
  const [selectedId, setSelectedId] = useState(HISTORY[0].id)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [seedLocked, setSeedLocked] = useState(true)
  const selected = items.find((i) => i.id === selectedId) ?? items[0]
  const ratio = RATIOS.find((r) => r.value === settings.ratio)!
  const style = STYLES.find((s) => s.value === settings.style)!
  const [mode, setMode] = useState<Mode>("history")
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
  const [results, setResults] = useState<Record<string, Result>>({})
  const [running, setRunning] = useState<ReadonlySet<string>>(new Set())
  /** Highlighted in the library while the gallery shows. */
  const [browsed, setBrowsed] = useState<string>()
  const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(new Set())
  const [keys, setKeys] = useState(readApiKeys)
  const [storageError, setStorageError] = useState(false)
  useEffect(() => {
    let current = true
    Promise.all([all("library"), all("history")]).then(([assets, history]) => {
      if (!current) return
      setLibrary((l) => [...l, ...missing(assets, l)])
      setItems((l) => [...missing(history, l).reverse(), ...l])
    }).catch(() => current && setStorageError(true))
    return () => { current = false }
  }, [])
  const addAsset = (asset: Asset) => {
    setLibrary((l) => [...l, asset])
    put("library", asset).catch(() => setStorageError(true))
  }
  const addHistory = (item: HistoryItem) => {
    setItems((l) => [item, ...l])
    put("history", item).catch(() => setStorageError(true))
  }
  const deleteImages = async () => {
    await clear()
    localStorage.removeItem(PEXELS_STORE)
    setLibrary(LIBRARY)
    setItems(HISTORY)
    setSavedIds(new Set())
    setResults({})
    setPicks({})
  }
  const save = (asset: Asset) => {
    if (savedIds.has(asset.id)) return
    setSavedIds((s) => new Set(s).add(asset.id))
    addAsset(asset)
  }
  // Real results cost money, so keep them without being asked.
  const keep = async (asset: Asset) => {
    if (asset.kind !== "look") return save(asset)
    addHistory(historyItem(asset.rights.credit ? `${asset.name} · Credit: ${asset.rights.credit}` : asset.name, asset.src, await ratioOf(asset.src)))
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

  const tool = openId ? toolById(openId) : undefined
  const picked = tool ? resolvePicks(tool, picks[tool.id] ?? {}, library) : {}
  const target = tool && (targets[tool.id] ?? tool.inputs[0]?.key)
  const brief = { note: (tool && notes[tool.id]) ?? "", choice: tool ? { ...defaultChoices(tool), ...choices[tool.id] } : {} }
  const result = (tool && results[tool.id]) ?? null
  const ready = tool ? inOrder(tool, picked) : []
  const shortcuts = [...pins, ...(openId && !pins.includes(openId) ? [openId] : [])].map(toolById).filter((t): t is Tool => !!t)
  const gallery = mode === "tools" && !tool

  const fill = (id: string, key: string, assetId: string | undefined) => setPicks((p) => ({ ...p, [id]: { ...p[id], [key]: assetId } }))
  const pick = (kind: Kind, assetId: string) => {
    if (!tool) return setBrowsed(assetId)
    const slot = slotFor(tool, kind, target)
    if (slot) fill(tool.id, slot.key, assetId)
  }
  // `t` is the tool that was open when this run started.
  const run = async (t: Tool) => {
    if (running.has(t.id)) return
    setRunning((s) => new Set(s).add(t.id))
    try {
      const next = await runTool(t, picked, brief)
      setResults((r) => ({ ...r, [t.id]: { ...next, from: inOrder(t, picked) } }))
      // Last first, so the first image of a set ends up on top of the history.
      if (next.asset && !next.demo) for (const asset of [next.asset, ...(next.others ?? [])].reverse()) await keep(asset)
    } finally {
      setRunning((s) => { const rest = new Set(s); rest.delete(t.id); return rest })
    }
  }
  const tryOn = toolById("try-on")
  const tryOnSlot = tryOn && slotFor(tryOn, "dress")
  const useOnModel = tryOn && tryOnSlot && ((asset: Asset) => {
    save(asset)
    fill(tryOn.id, tryOnSlot.key, asset.id)
    open(tryOn.id)
  })

  return (
    <div className="grid h-svh min-h-[680px] min-w-[1100px] grid-cols-[230px_1fr_250px] gap-3 bg-muted/60 p-3">
      <Sidebar items={items} selectedId={selected.id} onSelect={setSelectedId} mode={mode} onModeChange={setMode}
        settings={<SettingsDialog onSave={setKeys} onDeleteImages={deleteImages} />}
        tools={
          <ToolLibrary
            tool={tool}
            shortcuts={shortcuts}
            onOpen={open}
            assets={library}
            selectedId={(kind) => { const slot = tool && slotFor(tool, kind, target); return tool ? slot && picked[slot.key]?.id : browsed }}
            onSelect={pick}
            onAdd={(asset) => { addAsset(asset); pick(asset.kind, asset.id) }}
            onLoadPexels={async () => {
              const models = await loadPexels()
              setLibrary((l) => [...l.filter((a) => a.collection !== "pexels"), ...models])
            }}
          />
        }
      />
      <main className="flex min-h-0 min-w-0 flex-col items-center">
        {mode === "history" && <CanvasToolbar />}
        {storageError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-900">This browser isn't saving images. Download anything you want to keep.</p>}
        {gallery ? (
          <ToolGallery group={group} onGroupChange={setGroup} pins={pins} onPin={pin} onOpen={open} returnTo={lastId} />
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
            result={result}
            running={running.has(tool.id)}
            isSaved={(asset) => savedIds.has(asset.id)}
            connected={keys.fal !== ""}
            pinned={pins.includes(tool.id)}
            onPin={() => pin(tool.id)}
            onBack={() => open(null)}
            onRun={() => run(tool)}
            onSave={save}
            onUseOnModel={useOnModel}
          />
        ) : (
          <>
            <div className="grid min-h-0 w-full flex-1 place-items-center py-4 [container-type:size]">
              <figure
                className="overflow-hidden rounded-2xl bg-muted shadow-[0_18px_40px_-18px_rgb(0_0_0/0.3)] ring-1 ring-foreground/5 transition-[width] duration-300 motion-reduce:transition-none"
                style={{ aspectRatio: ratio.aspect, width: `min(100cqw, ${ratio.aspect} * 100cqh, ${Math.round(MAX_WIDTH * ratio.aspect)}px)` }}
              >
                <img src={selected.src} alt={`Generated image: ${selected.prompt}`} className="size-full object-cover transition-[filter] duration-300" style={{ filter: style.filter }} />
              </figure>
            </div>
            <div className="flex gap-1.5">
              <Button variant="outline" size="lg"><Layers2 />Variations</Button>
              <Button variant="outline" size="lg"><Scaling />Upscale</Button>
              <Button variant="outline" size="lg"><WandSparkles />Remix</Button>
            </div>
            <div className="mt-4">
              <PromptBar
                onGenerate={async (prompt) => {
                  const { images, error } = await textToImage(prompt, settings)
                  const made = images.map((src) => historyItem(prompt, src, settings.ratio))
                  made.forEach(addHistory)
                  setSelectedId(made[made.length - 1].id)
                  if (!seedLocked) setSettings((s) => ({ ...s, seed: randomSeed() }))
                  if (error) throw Error(error)
                }}
              />
            </div>
          </>
        )}
      </main>
      {gallery ? null : mode === "tools" ? (
        <RightsPanel assets={result?.asset ? [...ready.filter((a) => a.id !== result.asset?.id), result.asset] : ready} />
      ) : (
        <SettingsPanel
          settings={settings}
          previewSrc={selected.src}
          seedLocked={seedLocked}
          onChange={(change) => setSettings((s) => ({ ...s, ...change }))}
          onToggleSeedLock={() => setSeedLocked((l) => !l)}
          onRandomizeSeed={() => setSettings((s) => ({ ...s, seed: randomSeed() }))}
        />
      )}
    </div>
  )
}
