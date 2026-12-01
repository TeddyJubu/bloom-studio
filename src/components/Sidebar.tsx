import type { ReactNode, RefObject } from "react"
import { Atom } from "lucide-react"
import { SearchField } from "@/components/arc/search-field/search-field"
import { Count } from "@/components/ui/count"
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
            Image project · <Count value={savedCount} /> saved {savedCount === 1 ? "image" : "images"}
          </p>
        </div>
      </div>
      <Separator />
      <Tabs value={mode} onValueChange={(v) => onModeChange(v as Mode)} className="flex min-h-0 flex-1 flex-col">
        <div className="p-3">
          <TabsList fill aria-label="Sidebar">
            <Tab value="agent">Agent</Tab>
            <Tab value="history">History</Tab>
            <Tab value="tools">Tools</Tab>
          </TabsList>
        </div>
        <Separator />
        <TabPanel value="history" className="gap-2 p-2">
          <div className="shrink-0 [&_label]:sr-only">
            <SearchField
              ref={historySearchRef}
              label="Search saved images and studio samples"
              placeholder="Search History (⌘K)"
              value={query}
              onValueChange={onQueryChange}
            />
          </div>
          <HistoryList entries={entries} selectedId={selectedId} onSelect={onSelect} />
        </TabPanel>
        <TabPanel value="tools" className="scroll-fade overflow-y-auto p-2">{tools}</TabPanel>
        <TabPanel value="agent" className="scroll-fade overflow-y-auto p-2">{agent}</TabPanel>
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
