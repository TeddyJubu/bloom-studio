import { History, LayoutGrid, MessageCircle } from "lucide-react"
import type { Mode } from "@/components/Sidebar"

const TABS = [
  { mode: "agent", label: "Agent", Icon: MessageCircle },
  { mode: "tools", label: "Tools", Icon: LayoutGrid },
  { mode: "history", label: "History", Icon: History },
] as const satisfies readonly { mode: Mode; label: string; Icon: unknown }[]

/** Phones only: the three studio pages along the bottom edge. The menu drawer keeps the library and settings. */
export function TabBar({ mode, onModeChange }: { mode: Mode; onModeChange: (mode: Mode) => void }) {
  return (
    <nav aria-label="Studio" className="studio-tabbar">
      {TABS.map(({ mode: value, label, Icon }) => (
        <button
          key={value}
          type="button"
          className="studio-tab"
          aria-current={mode === value ? "page" : undefined}
          onClick={() => onModeChange(value)}
        >
          <Icon aria-hidden />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
}
