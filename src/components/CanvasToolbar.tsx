import { useState } from "react"
import { ArrowLeft, ArrowRight, Brush, ChevronDown, Eraser, Expand, Hand, MousePointer2 } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Toolbar, ToolbarButton, ToolbarSeparator, ToolButton } from "@/components/ui/toolbar"
import { cn } from "@/lib/utils"

const TOOLS_BAR = [
  { id: "select", label: "Select", icon: <MousePointer2 /> },
  { id: "pan", label: "Pan", icon: <Hand /> },
  { id: "inpaint", label: "Inpaint brush", icon: <Brush /> },
  { id: "erase", label: "Erase object", icon: <Eraser /> },
  { id: "expand", label: "Expand canvas", icon: <Expand /> },
]

export function CanvasToolbar() {
  const [active, setActive] = useState("select")
  return (
    <Toolbar aria-label="Canvas tools" className="canvas-toolbar flex items-center gap-0.5 rounded-full bg-card p-1 shadow-(--studio-card)">
      {TOOLS_BAR.map((t) => (
        <ToolButton key={t.id} label={t.label} aria-pressed={active === t.id} onClick={() => setActive(t.id)}>{t.icon}</ToolButton>
      ))}
      <ToolbarButton className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "mx-1 gap-2 rounded-full px-3 font-mono text-xs")}>
        100% <ChevronDown className="size-3.5" aria-hidden />
      </ToolbarButton>
      <ToolButton label="Undo" disabled><ArrowLeft /></ToolButton>
      <ToolButton label="Redo"><ArrowRight /></ToolButton>
      <ToolbarSeparator className="mx-1 h-5 w-px bg-border" />
      <ToolbarButton className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full px-3 text-xs")}>Download</ToolbarButton>
    </Toolbar>
  )
}
