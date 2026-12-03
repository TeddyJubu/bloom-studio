import { useEffect, useRef, type CSSProperties } from "react"
import { EmptyState } from "@/components/arc/empty-state/empty-state"
import { PinButton } from "@/components/PinButton"
import { PryzmBackground } from "@/components/PryzmBackground"
import SpotlightCard from "@/components/reactbits/SpotlightCard"
import { ToolCover } from "@/components/ToolCover"
import { ToolIcon } from "@/components/ToolIcon"
import { Tab, TabPanel, Tabs, TabsList } from "@/components/ui/tabs"
import { GROUPS, TOOLBOX, type Group, type Tool } from "@/lib/tools"

/** The card's ring stays the studio's; the light only follows the pointer along it. */
const RING = { "--spotlight-card-shadow": "var(--studio-card)", "--spotlight-card-border": "transparent" } as CSSProperties

interface CardProps { tool: Tool; index: number; pinned: boolean; connected: boolean; onOpen: () => void; onPin: () => void }
function ToolCard({ tool, index, pinned, connected, onOpen, onPin }: CardProps) {
  return (
    <li className="flex" data-tool={tool.id} style={{ "--stagger-i": index } as CSSProperties}>
      <SpotlightCard theme="light" className="tool-card" style={RING} spotlightSize={200} proximity={60}>
      <ToolCover id={tool.id} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2">
          <span className="tool-badge"><ToolIcon id={tool.id} /></span>
          <h3 className="min-w-0 text-sm font-w450">
            {/* Its ::after covers the card, so the whole card opens the tool. */}
            <button type="button" className="tool-open" aria-describedby={`tool-${tool.id}`} onClick={onOpen}>{tool.name}</button>
          </h3>
        </div>
        <p id={`tool-${tool.id}`} className="line-clamp-3 text-xs text-muted-foreground" title={tool.description}>{tool.description}</p>
        <p className="mt-auto pt-1 stamp text-muted-foreground">
          {connected ? tool.price : tool.demo ? "Free demo available" : "Requires fal.ai key"}
        </p>
      </div>
      <span className="tool-pin"><PinButton name={tool.name} pinned={pinned} onToggle={onPin} /></span>
      </SpotlightCard>
    </li>
  )
}

interface Props {
  group: Group
  onGroupChange: (group: Group) => void
  pins: string[]
  connected: boolean
  onPin: (id: string) => void
  onOpen: (id: string) => void
  /** The tool the user came back from, so keyboard focus returns to its card. */
  returnTo: string | null
}
export function ToolGallery({ group, onGroupChange, pins, connected, onPin, onOpen, returnTo }: Props) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!returnTo || document.activeElement !== document.body) return
    root.current?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(returnTo)}"] .tool-open`)?.focus()
  }, [])
  return (
    <div ref={root} className="contents">
    <Tabs value={group} onValueChange={(v) => onGroupChange(v as Group)} className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 pt-1">
      <PryzmBackground className="gallery-hero">
        <header>
          <h2 className="text-heading font-w450">Tools</h2>
          <p className="mt-1 text-sm">Pick one to start. Pin the ones you use most.</p>
        </header>
      </PryzmBackground>
      <div className="gallery-tabs shrink-0 px-1">
        <TabsList aria-label="Tool categories">
        {GROUPS.map((g) => <Tab key={g} value={g}>{g}</Tab>)}
        </TabsList>
      </div>
      {GROUPS.map((g) => {
        const tools = TOOLBOX.filter((t) => t.groups.includes(g))
        return (
          <TabPanel key={g} value={g} className="gallery-panel scroll-fade overflow-y-auto">
            {tools.length > 0
              ? <ul className="tool-grid">{tools.map((t, i) => <ToolCard key={t.id} tool={t} index={i} pinned={pins.includes(t.id)} connected={connected} onOpen={() => onOpen(t.id)} onPin={() => onPin(t.id)} />)}</ul>
              : <EmptyState title="No tools here yet." description="Pick another category to find a tool." />}
          </TabPanel>
        )
      })}
    </Tabs>
    </div>
  )
}
