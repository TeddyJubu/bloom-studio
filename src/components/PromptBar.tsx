import { useState, type ReactNode } from "react"
import { ArrowUp, ChevronDown, ImagePlus, Mic, Palette, Plus, UserRound, X, Zap } from "lucide-react"
import { DropdownMenu } from "@/components/arc/dropdown-menu/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import { Notice } from "@/components/ui/status"
import { enhancePrompt } from "@/lib/claude"

type Reference = "image" | "style" | "character"
const REFERENCES: Record<Reference, { label: string; action: string; icon: ReactNode }> = {
  image: { label: "Reference image", action: "Upload reference image", icon: <ImagePlus /> },
  style: { label: "Style reference", action: "Use as style reference", icon: <Palette /> },
  character: { label: "Character reference", action: "Add character reference", icon: <UserRound /> },
}

export function PromptBar({ onGenerate }: { onGenerate: (prompt: string) => Promise<void> }) {
  const [prompt, setPrompt] = useState("")
  const [refs, setRefs] = useState<Reference[]>([])
  const [busy, setBusy] = useState<"generate" | "enhance" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const attempt = async (kind: "generate" | "enhance", work: (prompt: string) => Promise<string>) => {
    if (!prompt.trim() || busy) return
    setBusy(kind)
    setError(null)
    try {
      setPrompt(await work(prompt.trim()))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }
  const submit = () => attempt("generate", async (p) => { await onGenerate(p); return "" })
  return (
    <form className="prompt-bar flex w-full max-w-[560px] flex-col gap-1 rounded-[20px] p-2" onSubmit={(e) => { e.preventDefault(); submit() }}>
      {refs.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-1.5 pt-1">
          {refs.map((ref) => (
            <span key={ref} className="inline-flex items-center gap-1.5 rounded-full bg-muted py-1 pr-1.5 pl-2.5 text-xs text-foreground shadow-(--studio-ring) [&_svg]:size-3.5">
              {REFERENCES[ref].icon}
              {REFERENCES[ref].label}
              <button type="button" aria-label={`Remove ${REFERENCES[ref].label}`} className="grid size-5 place-items-center rounded-full hover:bg-background"
                onClick={() => setRefs((r) => r.filter((x) => x !== ref))}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <Textarea
        label="Prompt"
        hideLabel
        rows={2}
        readOnly={busy !== null}
        value={prompt}
        onChange={(e) => setPrompt(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Describe the image you want to create..."
        className="prompt-bar-input min-h-10 resize-none border-0 bg-transparent px-2.5 pt-2 pb-1 text-base text-foreground shadow-none outline-none placeholder:text-muted-foreground"
      />
      {error && <Notice title={error} className="mb-2" />}
      <div className="flex flex-wrap items-center gap-1.5">
        <DropdownMenu label="Reference" icon={<Plus className="size-4" />} items={(Object.keys(REFERENCES) as Reference[]).map((ref) => ({
          label: REFERENCES[ref].action,
          icon: REFERENCES[ref].icon,
          onSelect: () => setRefs((r) => (r.includes(ref) ? r : [...r, ref])),
        }))} />
        <Button type="button" variant="outline" size="sm" className="gap-1.5 rounded-full px-3" loading={busy === "enhance"} disabled={!prompt.trim() || busy !== null} onClick={() => attempt("enhance", enhancePrompt)}>
          <Zap />Enhance prompt
        </Button>
        <Button type="button" variant="ghost" size="sm" className="quiet ml-auto gap-1.5 rounded-full font-mono text-xs">
          GPT Image 2.6 Flare <ChevronDown className="text-muted-foreground" />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" className="quiet rounded-full" aria-label="Dictate prompt"><Mic className="text-muted-foreground" /></Button>
        <Button type="submit" size="icon" className="prompt-bar-submit rounded-full" aria-label="Generate" loading={busy === "generate"} disabled={!prompt.trim() || busy !== null}><ArrowUp /></Button>
      </div>
    </form>
  )
}
