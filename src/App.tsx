import { useEffect, useState } from "react"
import { Layers2, Scaling, WandSparkles } from "lucide-react"
import { CanvasToolbar } from "@/components/CanvasToolbar"
import { PromptBar } from "@/components/PromptBar"
import { RightsPanel } from "@/components/RightsPanel"
import { SettingsDialog } from "@/components/SettingsDialog"
import { SettingsPanel } from "@/components/SettingsPanel"
import { Sidebar, type Mode } from "@/components/Sidebar"
import { ToolLibrary } from "@/components/ToolLibrary"
import { ToolWorkspace } from "@/components/ToolWorkspace"
import { Button } from "@/components/ui/button"
import { readApiKeys } from "@/lib/api-keys"
import { DEFAULT_SETTINGS, DEFAULT_SHOT, HISTORY, LIBRARY, RATIOS, STYLES, TOOL_INPUTS } from "@/lib/data"
import { all, clear, put } from "@/lib/db"
import { textToImage } from "@/lib/fal"
import { loadPexels, PEXELS_STORE, readPexels } from "@/lib/pexels"
import { provider } from "@/lib/provider"
import type { Asset, HistoryItem, Kind, ToolId, ToolResult } from "@/lib/types"

const MAX_WIDTH = 560
const randomSeed = () => String(Math.floor(Math.random() * 1e5))
const historyItem = (prompt: string, src: string, ratio: string): HistoryItem => ({
  id: crypto.randomUUID(), prompt, src, ratio,
  createdAt: new Date().toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
})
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
  const [tool, setTool] = useState<ToolId>("try-on")
  const [library, setLibrary] = useState<Asset[]>(() => [...LIBRARY, ...readPexels()])
  const [selection, setSelection] = useState<Partial<Record<Kind, string>>>({ dress: "dress-slip", model: "model-ava", sketch: "sketch-wrap" })
  const [shot, setShot] = useState(DEFAULT_SHOT)
  const [results, setResults] = useState<Partial<Record<ToolId, ToolResult>>>({})
  const [running, setRunning] = useState(false)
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
  }
  const inputs = TOOL_INPUTS[tool].map((slot) => library.find((a) => a.id === selection[slot.kind]))
  const ready = inputs.filter((a): a is Asset => !!a)
  const result = results[tool] ?? null

  const run = async (note: string) => {
    const [a, b] = ready
    setRunning(true)
    const next =
      tool === "try-on" ? await provider.tryOn(a, b)
      : tool === "campaign" ? await provider.campaign(a, shot, note)
      : tool === "catalog" ? await provider.catalogShot(a, b, shot)
      : tool === "dress-to-sketch" ? await provider.dressToSketch(a)
      : await provider.sketchToDress(a, note)
    // `tool` is the one that was open when this run started.
    setResults((r) => ({ ...r, [tool]: next }))
    // Real results cost money, so keep them without being asked.
    const made = next.demo ? null : next.asset
    if (made?.kind === "look") addHistory(historyItem(made.rights.credit ? `${made.name} · Credit: ${made.rights.credit}` : made.name, made.src, tool === "campaign" ? "4:5" : "3:4"))
    else if (made) { addAsset(made); setSavedIds((s) => new Set(s).add(made.id)) }
    setRunning(false)
  }
  const save = () => {
    const asset = result?.asset
    if (!asset || savedIds.has(asset.id)) return
    addAsset(asset)
    setSavedIds((s) => new Set(s).add(asset.id))
  }

  return (
    <div className="grid h-svh min-h-[680px] min-w-[1100px] grid-cols-[230px_1fr_250px] gap-3 bg-muted/60 p-3">
      <Sidebar items={items} selectedId={selected.id} onSelect={setSelectedId} mode={mode} onModeChange={setMode}
        settings={<SettingsDialog onSave={setKeys} onDeleteImages={deleteImages} />}
        tools={
          <ToolLibrary
            tool={tool}
            onToolChange={setTool}
            assets={library}
            selection={selection}
            onSelect={(kind, id) => setSelection((s) => ({ ...s, [kind]: id }))}
            onAdd={(asset) => {
              addAsset(asset)
              if (asset.kind !== "look") setSelection((s) => ({ ...s, [asset.kind]: asset.id }))
            }}
            onLoadPexels={async () => {
              const models = await loadPexels()
              setLibrary((l) => [...l.filter((a) => a.collection !== "pexels"), ...models])
            }}
          />
        }
      />
      <main className="flex min-h-0 flex-col items-center">
        <CanvasToolbar />
        {storageError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-900">This browser isn't saving images. Download anything you want to keep.</p>}
        {mode === "tools" ? (
          <ToolWorkspace
            key={tool}
            tool={tool}
            inputs={inputs}
            shot={shot}
            onShotChange={(change) => setShot((s) => ({ ...s, ...change }))}
            result={result}
            running={running}
            saved={!!result?.asset && savedIds.has(result.asset.id)}
            connected={keys.fal !== ""}
            onRun={run}
            onSave={save}
            onUseOnModel={() => {
              const asset = result?.asset
              if (!asset) return
              save()
              setSelection((s) => ({ ...s, dress: asset.id }))
              setTool("try-on")
            }}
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
      {mode === "tools" ? (
        <RightsPanel assets={result?.asset ? [...ready, result.asset] : ready} />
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
