import { History as HistoryIcon } from "lucide-react"
import type { ReactNode, RefObject } from "react"
import { BloomLogo } from "@/components/BloomLogo"
import { SearchField } from "@/components/arc/search-field/search-field"
import { Count } from "@/components/ui/count"
import { Card } from "@/components/ui/card"
import { Listbox, ListboxItem } from "@/components/ui/listbox"
import { Separator } from "@/components/ui/separator"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import type { ArchiveEntry } from "@/lib/archive"
import { GROUPS, type Group } from "@/lib/tools"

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
  /** Opens the tool gallery on one group. */
  onToolGroup: (group: Group) => void
  tools: ReactNode
  agent?: ReactNode
  settings: ReactNode
  close?: ReactNode
  /** The Agent / Tools / History switch. Off in the phone drawer, where the tab bar does it. */
  nav?: boolean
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
  onToolGroup,
  tools,
  agent,
  settings,
  close,
  nav = true,
}: Props) {
  // With an icon, the tab shows only the icon; the label stays its accessible name and its tooltip.
  const modeLink = (value: Mode, label: string, icon?: ReactNode) => (
    <NavigationMenuItem>
      <NavigationMenuLink render={<button type="button" />} active={mode === value} closeOnClick
        aria-label={icon ? label : undefined} title={icon ? label : undefined}
        className={icon ? "size-9 justify-center px-0 pointer-coarse:size-11" : "h-9 px-3 font-medium pointer-coarse:h-11"} onClick={() => onModeChange(value)}>
        {icon ?? label}
      </NavigationMenuLink>
    </NavigationMenuItem>
  )
  return (
    <Card className="studio-sidebar gap-0 py-0">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <BloomLogo className="size-6 text-carbon" />
          {settings}
          {close}
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-medium">Bloom++</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Image project · <Count value={savedCount} /> saved {savedCount === 1 ? "image" : "images"}
          </p>
        </div>
      </div>
      <Separator />
      {nav && <>
      <NavigationMenu aria-label="Sidebar" align="center" className="w-full max-w-none flex-none p-3">
        <NavigationMenuList className="justify-between">
          {modeLink("agent", "Agent")}
          <NavigationMenuItem>
            <NavigationMenuTrigger data-active={mode === "tools" ? "" : undefined} aria-current={mode === "tools" ? "page" : undefined}
              className="data-active:bg-muted/50 pointer-coarse:h-11" onClick={() => onModeChange("tools")}>
              Tools
            </NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="flex w-52 flex-col">
                {GROUPS.map((g) => (
                  <li key={g}>
                    <NavigationMenuLink render={<button type="button" />} closeOnClick className="w-full px-3 text-start" onClick={() => onToolGroup(g)}>
                      {g}
                    </NavigationMenuLink>
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
          {modeLink("history", "History", <HistoryIcon aria-hidden />)}
        </NavigationMenuList>
      </NavigationMenu>
      <Separator />
      </>}
      <div className="flex min-h-0 flex-1 flex-col">
        {mode === "history" && <div className="flex min-h-0 flex-1 flex-col gap-2 p-2">
          <div className="shrink-0 [&_label]:sr-only">
            <SearchField
              ref={historySearchRef}
              label="Search saved images and studio samples"
              placeholder="Search History (⌘K)"
              value={query}
              onValueChange={onQueryChange}
            />
          </div>
          <HistoryList entries={entries} selectedId={selectedId} onSelect={onSelect} searching={query.trim() !== ""} />
        </div>}
        {mode === "tools" && <div className="scroll-fade flex min-h-0 flex-1 flex-col overflow-y-auto p-2">{tools}</div>}
        {mode === "agent" && <div className="scroll-fade flex min-h-0 flex-1 flex-col overflow-y-auto p-2">{agent}</div>}
      </div>
    </Card>
  )
}

function HistoryList({ entries, selectedId, onSelect, searching }: Pick<Props, "entries" | "selectedId" | "onSelect"> & { searching: boolean }) {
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
          {searching ? "No images match this search." : "No saved images yet."}
        </p>
      )}
    </div>
  )
}
