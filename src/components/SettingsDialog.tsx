import { useRef, useState } from "react"
import { Settings } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { readApiKeys, saveApiKeys, type ApiKeys } from "@/lib/api-keys"
import { cn } from "@/lib/utils"

const FIELDS: { id: keyof ApiKeys; label: string; placeholder: string; pattern?: string; title?: string }[] = [
  { id: "fal", label: "fal.ai API key", placeholder: "key-id:key-secret" },
  { id: "claude", label: "Claude API key (prompt enhancement)", placeholder: "sk-ant-...", pattern: "sk-ant-.+", title: "Claude API keys start with sk-ant-" },
  { id: "pexels", label: "Pexels API key", placeholder: "Paste your key" },
]

interface Props {
  onSave: (keys: ApiKeys) => void
  onDeleteImages: () => Promise<void>
  canDelete: boolean
  deleteDisabledReason: string
}

export function SettingsDialog({ onSave, onDeleteImages, canDelete, deleteDisabledReason }: Props) {
  const [open, setOpen] = useState(false)
  const [keys, setKeys] = useState(readApiKeys)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteDone, setDeleteDone] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const removing = useRef(false)

  const save = () => {
    const ok = saveApiKeys(keys)
    if (!ok) return setError("This browser blocked saving. Allow site storage and try again.")
    onSave(keys)
    setOpen(false)
  }
  const remove = async () => {
    if (removing.current || !canDelete) return
    removing.current = true
    setDeleting(true)
    setDeleteError(null)
    try {
      await onDeleteImages()
      setDeleteDone(true)
      setConfirmDelete(false)
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Couldn't delete all local images and chat. Try again.")
      setConfirmDelete(false)
    } finally {
      removing.current = false
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => {
      if (deleting) return
      setOpen(o)
      setConfirmDelete(false)
      if (o) { setKeys(readApiKeys()); setError(null); setDeleteError(null); setDeleteDone(false) }
    }}>
      <DialogTrigger aria-label="Settings" className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "ml-auto")}><Settings /></DialogTrigger>
      <DialogContent>
        <DialogTitle>Settings</DialogTitle>
        <DialogDescription>API keys for models and stock photos.</DialogDescription>
        <form className="mt-4 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save() }}>
          {FIELDS.map(({ id, label, ...field }) => (
            <label key={id}>
              <span className="mb-1.5 block stamp">{label}</span>
              <Input
                {...field}
                name={`${id}-api-key`}
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={keys[id]}
                disabled={deleting}
                onChange={(e) => { const value = e.currentTarget.value.trim(); setKeys((k) => ({ ...k, [id]: value })) }}
              />
              {id === "claude" && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  Agent uses ANTHROPIC_API_KEY in studio/.env.local, not this field.
                </span>
              )}
            </label>
          ))}
          <p className="text-xs text-muted-foreground">
            Keys and images are stored unencrypted in this browser only. Each key is sent only to its own service, and fal.ai bills roughly $0.04 to $0.07 per image. Clear a field and save to remove its key.
          </p>
          {error && <p role="alert" className="notice text-xs">{error}</p>}
          {deleteDone && <p role="status" className="text-xs text-muted-foreground">Saved images and local chat were deleted. API keys were left unchanged.</p>}
          {deleteError && <p role="alert" className="notice text-xs">{deleteError}</p>}
          {!canDelete && !deleteDone && <p className="text-xs text-muted-foreground">{deleteDisabledReason}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" className="mr-auto" disabled={!canDelete || deleting || deleteDone} onClick={() => setConfirmDelete(true)}>
              Delete saved images and local chat…
            </Button>
            <DialogClose className={cn(buttonVariants({ variant: "ghost" }))} disabled={deleting}>Cancel</DialogClose>
            <Button type="submit" disabled={deleting}>Save</Button>
          </div>
        </form>
      </DialogContent>
      <Dialog open={confirmDelete} onOpenChange={(next) => { if (!deleting) setConfirmDelete(next) }}>
        <DialogContent>
          <DialogTitle>Delete saved images and local chat?</DialogTitle>
          <DialogDescription>
            This removes saved images and uploads, local chat and results, and the saved Agent session. API keys are not removed. Provider-side history is not erased.
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose autoFocus className={cn(buttonVariants({ variant: "ghost" }))} disabled={deleting}>
              Cancel
            </DialogClose>
            <Button type="button" variant="destructive" disabled={deleting || !canDelete} onClick={() => void remove()}>
              {deleting ? "Deleting…" : "Delete saved images"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
