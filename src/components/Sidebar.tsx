import type { ReactNode, RefObject } from "react"
import { Atom, Search } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Listbox, ListboxItem } from "@/components/ui/listbox"
import { Separator } from "@/components/ui/separator"
import { Tab, TabPanel, Tabs, TabsList } from "@/components/ui/tabs"
import type { ArchiveEntry } from "@/lib/archive"

export type Mode = "history" | "tools" | "agent"

interface Props {
  entries: readonly ArchiveEntry[]
  selectedId: string | undefined
  savedCount: number
  query: string
  onQueryChange: (value: string) => void
  historySearchRef: RefObject<HTMLInputElement | null>
  onSelect: (id: string) => void
  mode: Mode
  onModeChange: (mode: Mode) => void
  tools: ReactNode
  agent?: ReactNode
  settings: ReactNode
}

export function Sidebar({
  entries,
  selectedId,
  savedCount,
  query,
  onQueryChange,
  historySearchRef,
  onSelect,
  mode,
  onModeChange,
  tools,
  agent,
  settings,
}: Props) {
  return (
    <Card className="studio-sidebar gap-0 py-0">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <Atom className="size-6 text-carbon" strokeWidth={2} aria-hidden />
          {settings}
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-medium">Lavender Morning</h1>
          <p className="mt-0.5 stamp text-muted-foreground">
            Image project · {savedCount} saved {savedCount === 1 ? "image" : "images"}
          </p>
        </div>
      </div>
      <Separator />
      <Tabs value={mode} onValueChange={(v) => onModeChange(v as Mode)} className="flex min-h-0 flex-1 flex-col">
        <div className="p-3">
          <TabsList aria-label="Sidebar">
            <Tab value="history">History</Tab>
            <Tab value="tools">Tools</Tab>
            <Tab value="agent">Agent</Tab>
          </TabsList>
        </div>
        <Separator />
        <TabPanel value="history" className="flex min-h-0 flex-1 flex-col gap-2 p-2 outline-none">
          <label className="flex shrink-0 items-center gap-2.5 rounded-md bg-muted/50 px-2.5 py-2 text-xs text-muted-foreground">
            <Search className="size-3.5" aria-hidden />
            <input
              ref={historySearchRef}
              type="search"
              aria-label="Search saved images and studio samples"
              placeholder="Search History..."
              value={query}
              onChange={(event) => onQueryChange(event.currentTarget.value)}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
            />
            <kbd aria-hidden className="rounded border bg-background px-1.5 py-0.5 stamp">⌘ K</kbd>
          </label>
          <HistoryList entries={entries} selectedId={selectedId} onSelect={onSelect} />
        </TabPanel>
        <TabPanel value="tools" className="flex-1 overflow-y-auto p-2 outline-none">{tools}</TabPanel>
        <TabPanel value="agent" className="flex-1 overflow-y-auto p-2 outline-none">{agent}</TabPanel>
      </Tabs>
    </Card>
  )
}

function HistoryList({ entries, selectedId, onSelect }: Pick<Props, "entries" | "selectedId" | "onSelect">) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {entries.length > 0 ? (
        <Listbox aria-label="History entries" value={selectedId} onValueChange={onSelect}>
          {entries.map((entry) => (
            <ListboxItem key={entry.id} value={entry.id}>
              <img src={entry.src} alt="" className="size-10 shrink-0 rounded-md object-cover" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-xs">{entry.title}</span>
                <span className="stamp text-muted-foreground">{entry.detail}</span>
              </span>
            </ListboxItem>
          ))}
        </Listbox>
      ) : (
        <p role="status" className="p-2 text-xs text-muted-foreground">
          No saved images or studio samples match this search.
        </p>
      )}
    </div>
  )
}
