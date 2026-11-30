import { useState } from "react"
import { Layers2, Scaling, WandSparkles } from "lucide-react"
import { CanvasToolbar } from "@/components/CanvasToolbar"
import { PromptBar } from "@/components/PromptBar"
import { SettingsPanel } from "@/components/SettingsPanel"
import { Sidebar, type Mode } from "@/components/Sidebar"
import { ToolLibrary } from "@/components/ToolLibrary"
import { Button } from "@/components/ui/button"
import { DEFAULT_SETTINGS, HISTORY, LIBRARY, RATIOS, STYLES } from "@/lib/data"
import { loadPexels, readPexels } from "@/lib/pexels"
import type { Asset, HistoryItem, Kind, ToolId } from "@/lib/types"

const MAX_WIDTH = 560
const randomSeed = () => String(Math.floor(Math.random() * 1e5))

/** Not connected yet: sub-project 2 generates an image here. */
const generate = (_prompt: string): HistoryItem | null => null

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

  return (
    <div className="grid h-svh min-h-[680px] min-w-[1100px] grid-cols-[230px_1fr_250px] gap-3 bg-muted/60 p-3">
      <Sidebar items={items} selectedId={selected.id} onSelect={setSelectedId} mode={mode} onModeChange={setMode} 
        tools={
          <ToolLibrary
            tool={tool}
            onToolChange={setTool}
            assets={library}
            selection={selection}
            onSelect={(kind, id) => setSelection((s) => ({ ...s, [kind]: id }))}
            onAdd={(asset) => {
              setLibrary((l) => [...l, asset])
              setSelection((s) => ({ ...s, [asset.kind]: asset.id }))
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
            onGenerate={(prompt) => {
              const item = generate(prompt)
              if (!item) return
              setItems((list) => [item, ...list])
              setSelectedId(item.id)
              if (!seedLocked) setSettings((s) => ({ ...s, seed: randomSeed() }))
            }}
          />
        </div>
      </main>
      <SettingsPanel
        settings={settings}
        previewSrc={selected.src}
        seedLocked={seedLocked}
        onChange={(change) => setSettings((s) => ({ ...s, ...change }))}
        onToggleSeedLock={() => setSeedLocked((l) => !l)}
        onRandomizeSeed={() => setSettings((s) => ({ ...s, seed: randomSeed() }))}
      />
    </div>
  )
}
