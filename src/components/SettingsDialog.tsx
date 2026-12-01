import { useState } from "react"
import { Settings } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { readApiKeys, saveApiKeys, type ApiKeys } from "@/lib/api-keys"
import { cn } from "@/lib/utils"

const FIELDS: { id: keyof ApiKeys; label: string; placeholder: string; pattern?: string; title?: string }[] = [
  { id: "fal", label: "fal.ai API key", placeholder: "key-id:key-secret" },
  { id: "claude", label: "Claude API key", placeholder: "sk-ant-...", pattern: "sk-ant-.+", title: "Claude API keys start with sk-ant-" },
  { id: "pexels", label: "Pexels API key", placeholder: "Paste your key" },
]

interface Props { onSave: (keys: ApiKeys) => void; onDeleteImages: () => Promise<void> }

export function SettingsDialog({ onSave, onDeleteImages }: Props) {
  const [open, setOpen] = useState(false)
  const [keys, setKeys] = useState(readApiKeys)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<"no" | "confirm" | "done">("no")

  const save = () => {
    const ok = saveApiKeys(keys)
    if (!ok) return setError("This browser blocked saving. Allow site storage and try again.")
    onSave(keys)
    setOpen(false)
  }
  const remove = async () => {
    if (deleting !== "confirm") return setDeleting("confirm")
    try {
      await onDeleteImages()
      setDeleting("done")
    } catch {
      setDeleting("no")
      setError("Couldn't delete the saved images. Try again.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setKeys(readApiKeys()); setError(null); setDeleting("no") } }}>
      <DialogTrigger aria-label="Settings" className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "ml-auto")}><Settings /></DialogTrigger>
      <DialogContent>
        <DialogTitle>Settings</DialogTitle>
        <DialogDescription>API keys for models and stock photos.</DialogDescription>
        <form className="mt-4 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save() }}>
          {FIELDS.map(({ id, label, ...field }) => (
            <label key={id}>
              <span className="mb-1.5 block text-xs font-medium">{label}</span>
              <Input
                {...field}
                name={`${id}-api-key`}
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={keys[id]}
                onChange={(e) => { const value = e.currentTarget.value.trim(); setKeys((k) => ({ ...k, [id]: value })) }}
              />
            </label>
          ))}
          <p className="text-xs text-muted-foreground">
            Keys and images are stored unencrypted in this browser only. Each key is sent only to its own service, and fal.ai bills roughly $0.04 to $0.07 per image. Clear a field and save to remove its key.
          </p>
          {error && <p role="alert" className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-900">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" className="mr-auto" disabled={deleting === "done"} onClick={remove}>
              {deleting === "done" ? "Images deleted" : deleting === "confirm" ? "Delete them all?" : "Delete saved images"}
            </Button>
            <DialogClose className={cn(buttonVariants({ variant: "ghost" }))}>Cancel</DialogClose>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
