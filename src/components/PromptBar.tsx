import { useState, type ReactNode } from "react"
import { ArrowUp, ChevronDown, ImagePlus, Mic, Palette, Plus, UserRound, X, Zap } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu"
import { cn } from "@/lib/utils"

type Reference = "image" | "style" | "character"
const REFERENCES: Record<Reference, { label: string; action: string; icon: ReactNode }> = {
  image: { label: "Reference image", action: "Upload reference image", icon: <ImagePlus /> },
  style: { label: "Style reference", action: "Use as style reference", icon: <Palette /> },
  character: { label: "Character reference", action: "Add character reference", icon: <UserRound /> },
}

export function PromptBar({ onGenerate }: { onGenerate: (prompt: string) => void }) {
  const [prompt, setPrompt] = useState("")
  const [refs, setRefs] = useState<Reference[]>([])
  const submit = () => {
    if (!prompt.trim()) return
    onGenerate(prompt.trim())
    setPrompt("")
  }
  return (
    <form className="w-[485px] rounded-2xl bg-card p-2.5 shadow-md ring-1 ring-foreground/10" onSubmit={(e) => { e.preventDefault(); submit() }}>
      {refs.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-1.5 pt-1">
          {refs.map((ref) => (
            <span key={ref} className="flex items-center gap-1.5 rounded-md bg-muted py-1 pr-1 pl-2 text-xs [&_svg]:size-3.5">
              {REFERENCES[ref].icon}
              {REFERENCES[ref].label}
              <button type="button" aria-label={`Remove ${REFERENCES[ref].label}`} className="rounded p-0.5 hover:bg-background"
                onClick={() => setRefs((r) => r.filter((x) => x !== ref))}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <textarea
        aria-label="Prompt"
        rows={2}
        value={prompt}
        onChange={(e) => setPrompt(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Describe the image you want to create..."
        className="w-full resize-none bg-transparent px-1.5 pt-1.5 pb-2 text-sm outline-none placeholder:text-muted-foreground"
      />
      <div className="flex items-center gap-2">
        <Menu>
          <MenuTrigger aria-label="Add reference" className={cn(buttonVariants({ variant: "outline", size: "icon-lg" }), "rounded-lg")}><Plus /></MenuTrigger>
          <MenuContent side="top" align="start" sideOffset={8}>
            {(Object.keys(REFERENCES) as Reference[]).map((ref) => (
              <MenuItem key={ref} onClick={() => setRefs((r) => (r.includes(ref) ? r : [...r, ref]))}>
                <span>{REFERENCES[ref].icon}</span>
                {REFERENCES[ref].action}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
        <Button type="button" variant="outline" size="lg" className="gap-2 px-3">
          <Zap className="text-emerald-600" />Enhance prompt<ChevronDown className="text-muted-foreground" />
        </Button>
        <Button type="button" variant="ghost" size="lg" className="ml-auto gap-2">
          Brainwave 2.5 <ChevronDown className="text-muted-foreground" />
        </Button>
        <Button type="button" variant="ghost" size="icon-lg" aria-label="Dictate prompt"><Mic className="text-muted-foreground" /></Button>
        <Button type="submit" size="icon-lg" aria-label="Generate" disabled={!prompt.trim()}><ArrowUp /></Button>
      </div>
    </form>
  )
}
