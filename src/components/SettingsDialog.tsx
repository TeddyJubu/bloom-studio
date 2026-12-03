import { useEffect, useRef, useState } from "react"
import { Settings } from "lucide-react"
import HoldButton from "@/components/reactbits/HoldButton"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTrigger, focusCancel } from "@/components/ui/dialog"
import { PasswordField } from "@/components/ui/input"
import { Notice } from "@/components/ui/status"
import { readApiKeys, saveApiKeys, type ApiKeys } from "@/lib/api-keys"
import type { Me } from "@/lib/history"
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
  me: Me | null
  onOpen: () => void
  /** Bumped to open the dialog with the fal.ai key field focused. */
  openFalRequest?: number
}

export function SettingsDialog({ onSave, onDeleteImages, canDelete, deleteDisabledReason, me, onOpen, openFalRequest = 0 }: Props) {
  const [open, setOpen] = useState(false)
  const focusFal = useRef(false)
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

  const changeOpen = (o: boolean) => {
    if (deleting) return
    setOpen(o)
    setConfirmDelete(false)
    if (o) { onOpen(); setKeys(readApiKeys()); setError(null); setDeleteError(null); setDeleteDone(false) }
  }
  const changeOpenRef = useRef(changeOpen)
  changeOpenRef.current = changeOpen
  useEffect(() => {
    if (!openFalRequest) return
    focusFal.current = true
    changeOpenRef.current(true)
  }, [openFalRequest])

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger aria-label="Settings" className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "ml-auto")}><Settings /></DialogTrigger>
      <DialogContent
        title="Settings"
        description="API keys for models and stock photos."
        onOpenAutoFocus={(e) => {
          if (!focusFal.current) return
          focusFal.current = false
          const field = (e.target as HTMLElement).querySelector<HTMLInputElement>('input[name="fal-api-key"]')
          if (field) { e.preventDefault(); field.focus() }
        }}
      >
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save() }}>
          {me && (
            <p role="status" className="text-sm">
              Signed in as <span className="font-medium">{me.name}</span>
              {me.budget !== null && <span className="text-muted-foreground"> · ${Math.max(me.budget - me.spent, 0).toFixed(2)} of ${me.budget.toFixed(2)} fal.ai credit left</span>}
              {me.fal && !keys.fal && <span className="block text-xs text-muted-foreground">Tools run on the studio's fal.ai key. A key of your own below is used instead.</span>}
            </p>
          )}
          {FIELDS.map(({ id, label, ...field }) => (
            <PasswordField
              key={id}
              {...field}
              label={label}
              description={id === "claude" ? "Agent uses ANTHROPIC_API_KEY in studio/.env.local, not this field." : undefined}
              name={`${id}-api-key`}
              autoComplete="off"
              spellCheck={false}
              value={keys[id]}
              disabled={deleting}
              onChange={(e) => { const value = e.currentTarget.value.trim(); setKeys((k) => ({ ...k, [id]: value })) }}
            />
          ))}
          <p className="text-xs text-muted-foreground">
            Keys and images are stored unencrypted in this browser only. Each key is sent only to its own service, and fal.ai bills roughly $0.04 to $0.07 per image. Clear a field and save to remove its key.
          </p>
          {error && <Notice title={error} />}
          {deleteDone && <p role="status" className="text-xs text-muted-foreground">Saved images and local chat were deleted. API keys were left unchanged.</p>}
          {deleteError && <Notice title={deleteError} />}
          {!canDelete && !deleteDone && <p className="text-xs text-muted-foreground">{deleteDisabledReason}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" className="basis-full justify-start px-0 text-xs" disabled={!canDelete || deleting || deleteDone} onClick={() => setConfirmDelete(true)}>
              Delete saved images and local chat…
            </Button>
            <DialogClose className={cn(buttonVariants({ variant: "ghost" }))} disabled={deleting}>Cancel</DialogClose>
            <Button type="submit" className="run-button" disabled={deleting}>Save</Button>
          </div>
        </form>
      </DialogContent>
      <Dialog open={confirmDelete} onOpenChange={(next) => { if (!deleting) setConfirmDelete(next) }}>
        <DialogContent
          onOpenAutoFocus={focusCancel}
          title="Delete saved images and local chat?"
          description="This removes saved images and uploads, local chat and results, and the saved Agent session. API keys are not removed. Provider-side history is not erased."
        >
          <div className="flex justify-end gap-2">
            <DialogClose data-cancel className={cn(buttonVariants({ variant: "ghost" }))} disabled={deleting}>
              Cancel
            </DialogClose>
            {/* Assistive tech that can only click sends clicks without a pointer; the dialog has already asked. */}
            <span className="inline-flex" onClick={(e) => { if (e.detail === 0) void remove() }}>
              <HoldButton
                className="h-10! px-4! text-sm!"
                backgroundColor="var(--color-hairline)" textColor="var(--color-obsidian)" fillColor="var(--color-obsidian)"
                holdTime={1200} glow={false} doneLabel="Deleting…" disabled={deleting || !canDelete}
                onHold={() => void remove()}
              >
                Hold to delete
              </HoldButton>
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
