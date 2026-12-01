import type { ReactNode } from "react"
import { Atom, ChevronDown, PanelLeft, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Listbox, ListboxItem } from "@/components/ui/listbox"
import { Separator } from "@/components/ui/separator"
import { Tab, TabPanel, Tabs, TabsList } from "@/components/ui/tabs"
import type { HistoryItem } from "@/lib/types"

export type Mode = "history" | "tools"

interface Props {
  items: HistoryItem[]
  selectedId: string
  onSelect: (id: string) => void
  mode: Mode
  onModeChange: (mode: Mode) => void
  tools: ReactNode
  settings: ReactNode
}

export function Sidebar({ items, selectedId, onSelect, mode, onModeChange, tools, settings }: Props) {
  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <Atom className="size-6" strokeWidth={2} aria-hidden />
          {settings}
          <Button variant="ghost" size="icon-sm" aria-label="Toggle sidebar"><PanelLeft /></Button>
        </div>
        <div>
          <h1 className="flex items-center gap-1.5 text-sm font-semibold">
            Lavender Morning <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">Image project · {items.length} images</p>
        </div>
      </div>
      <Separator />
      <Tabs value={mode} onValueChange={(v) => onModeChange(v as Mode)} className="flex min-h-0 flex-1 flex-col">
        <div className="p-3">
          <TabsList aria-label="Sidebar">
            <Tab value="history">History</Tab>
            <Tab value="tools">Tools</Tab>
          </TabsList>
        </div>
        <Separator />
        <TabPanel value="history" className="flex-1 overflow-y-auto p-2 outline-none">
          <HistoryList items={items} selectedId={selectedId} onSelect={onSelect} />
        </TabPanel>
        <TabPanel value="tools" className="flex-1 overflow-y-auto p-2 outline-none">{tools}</TabPanel>
      </Tabs>
      <Separator />
      <label className="flex items-center gap-2.5 px-4 py-3 text-xs text-muted-foreground">
        <Search className="size-3.5" aria-hidden />
        <input placeholder="Search prompts..." className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
        <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[11px]">⌘ K</kbd>
      </label>
    </Card>
  )
}

function HistoryList({ items, selectedId, onSelect }: Pick<Props, "items" | "selectedId" | "onSelect">) {
  return (
    <Listbox aria-label="Generation history" value={selectedId} onValueChange={onSelect}>
      {items.map((item) => (
        <ListboxItem key={item.id} value={item.id}>
          <img src={item.src} alt="" className="size-10 shrink-0 rounded-md object-cover" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-xs font-medium">{item.prompt}</span>
            <span className="text-[11px] text-muted-foreground">{item.ratio} · {item.createdAt}</span>
          </span>
        </ListboxItem>
      ))}
    </Listbox>
  )
}
