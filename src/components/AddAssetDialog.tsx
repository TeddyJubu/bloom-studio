import { useEffect, useState } from "react"
import { ImageUp, Plus, ShieldCheck } from "lucide-react"
import { RadioGroup } from "@/components/arc/radio-group/radio-group"
import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { FileDrop } from "@/components/ui/file-drop"
import { Input } from "@/components/ui/input"
import { Notice } from "@/components/ui/status"
import { dataUrl } from "@/lib/fal"
import type { Asset, Basis, Kind } from "@/lib/types"
import { cn } from "@/lib/utils"

interface Copy { title: string; hint: string; example: string; accept: string[]; consent?: string }
const COPY: Record<Kind, Copy> = {
  dress: { title: "Add a design", hint: "A clear front view on a plain background works best.", example: "Pleated midi", accept: ["image/*"] },
  model: { title: "Add an avatar", hint: "A full-body photo, standing, facing the camera.", example: "Priya", accept: ["image/*"], consent: "The person shown is an adult who agreed to be used for virtual try-on." },
  sketch: { title: "Add a sketch", hint: "A flat or hand drawing of the front view.", example: "Wrap dress flat", accept: ["image/*", ".svg"] },
  look: { title: "Add a photo", hint: "A clear, evenly lit photo of an outfit, garment or scene.", example: "Studio shot", accept: ["image/*"], consent: "No one is shown, or everyone shown is an adult who agreed to this use." },
  fabric: { title: "Add a fabric or print", hint: "A flat, evenly lit swatch, or a print or pattern.", example: "Blue gingham", accept: ["image/*", ".svg"] },
}
const SOURCES: { value: Basis; label: string; confirm: string }[] = [
  { value: "own", label: "I made it or own it", confirm: "I own this image." },
  { value: "licensed", label: "Licensed or permitted", confirm: "My licence or permission lets me make new work from it." },
  { value: "public-domain", label: "Public domain / CC0", confirm: "This image is public domain or CC0." },
  { value: "web", label: "Found online", confirm: "I have the owner's permission to use it this way." },
]
const LABEL = "mb-1.5 block stamp"

export function AddAssetDialog({
  kind,
  onAdd,
  editing,
  label,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger,
}: {
  kind: Kind
  onAdd: (asset: Asset) => void | Promise<void>
  editing?: Asset
  label?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  hideTrigger?: boolean
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = (next: boolean) => {
    setUncontrolledOpen(next)
    controlledOnOpenChange?.(next)
  }
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState(editing?.name ?? "")
  const [basis, setBasis] = useState<Basis>(editing?.rights.basis ?? "own")
  const [credit, setCredit] = useState(editing?.rights.credit ?? "")
  const [license, setLicense] = useState(editing?.rights.license ?? "")
  const [sourceUrl, setSourceUrl] = useState(editing?.rights.sourceUrl ?? "")
  const [confirmed, setConfirmed] = useState(editing?.rights.confirmed ?? false)
  const [consent, setConsent] = useState(editing?.rights.personConsent ?? false)
  const [preview, setPreview] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const copy = COPY[kind]
  const source = SOURCES.find((s) => s.value === basis) ?? SOURCES[0]
  const needsDetails = basis === "licensed" || basis === "web"
  const ready = editing
    ? name.trim() !== "" && (!confirmed || !needsDetails || !!license.trim())
    : file !== null && name.trim() !== "" && confirmed && (!needsDetails || !!license.trim()) && (!copy.consent || consent)
  const missingRequirements = [
    !file && "choose an image",
    !name.trim() && "enter a name",
    !confirmed && source.confirm,
    needsDetails && !license.trim() && "add licence or permission details",
    copy.consent && !consent && "confirm that the required consent is in place",
  ].filter((item): item is string => typeof item === "string")

  useEffect(() => {
    if (!file) return setPreview(undefined)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const reset = () => {
    setFile(null)
    setSaveError(null)
    setName("")
    setBasis("own")
    setCredit("")
    setLicense("")
    setSourceUrl("")
    setConfirmed(false)
    setConsent(false)
  }
  const add = async () => {
    if (!ready || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      if (editing) {
        await onAdd({
          ...editing,
          rights: {
            ...editing.rights,
            confirmed,
            ...(needsDetails ? {
              credit: credit.trim() || undefined,
              license: license.trim() || undefined,
              sourceUrl: sourceUrl.trim() || undefined,
            } : {}),
            personConsent: copy.consent ? consent : editing.rights.personConsent,
          },
        })
      } else {
        if (!file) return
        // Stored as data: blob URLs stop working on reload, and the models need the bytes.
        const src = await dataUrl(file)
        await onAdd({
          id: crypto.randomUUID(),
          kind,
          name: name.trim(),
          src,
          aiGenerated: false,
          rights: {
            basis,
            confirmed,
            credit: credit.trim() || undefined,
            license: license.trim() || undefined,
            sourceUrl: sourceUrl.trim() || undefined,
            personConsent: copy.consent ? consent : undefined,
          },
        })
      }
      setOpen(false)
      reset()
    } catch {
      setSaveError(editing ? "Couldn't save the rights changes. Try again." : "Couldn't add the image. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => {
      if (saving) return
      setOpen(o)
      if (o) setSaveError(null)
      else reset()
    }}>
      {!hideTrigger && (
        <DialogTrigger
          aria-label={label ?? copy.title}
          className={cn(
            buttonVariants(label ? { variant: "outline", size: "sm" } : { variant: "ghost", size: "icon-xs" }),
          )}
        >
          <Plus />
          {label}
        </DialogTrigger>
      )}
      <DialogContent title={editing ? "Edit rights" : copy.title} description={editing ? "Update source details, or revoke confirmation or consent. The image itself cannot be changed here." : copy.hint}>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); add() }}>
          {editing ? (
            <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-2.5">
              <img src={editing.src} alt="" className="size-16 rounded-lg object-contain" />
              <span className="text-xs text-muted-foreground">Image source is unchanged.</span>
            </div>
          ) : (
            <FileDrop accept={copy.accept} onFile={setFile} className="flex items-center gap-3 rounded-xl border border-dashed p-3 data-drag-over:border-primary data-drag-over:bg-muted">
              {(choose) => (
                <>
                  {preview
                    ? <img src={preview} alt="" className="size-16 rounded-lg bg-muted object-contain" />
                    : <span className="grid size-16 place-items-center rounded-lg bg-muted text-muted-foreground"><ImageUp /></span>}
                  <span className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
                    <span className="truncate text-sm text-foreground">{file?.name ?? "Drop an image here"}</span>
                    or paste it, or
                    <button type="button" onClick={choose} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}>Choose file</button>
                  </span>
                </>
              )}
            </FileDrop>
          )}
          <Input label="Name" value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder={`e.g. ${copy.example}`} disabled={!!editing} />
          {editing ? (
            <div>
              <span className={LABEL}>Where is it from?</span>
              <p className="rounded-lg bg-muted/50 px-2.5 py-2 text-xs">{source.label}</p>
            </div>
          ) : (
            <div className="source-radios [&_legend]:stamp">
              <RadioGroup label="Where is it from?" options={SOURCES} value={basis} onValueChange={(v) => { setBasis(v as Basis); setConfirmed(false) }} />
            </div>
          )}
          {needsDetails && (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Source URL" wrapperClassName="col-span-2" type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.currentTarget.value)} placeholder="https://" />
              <Input label="Credit" value={credit} onChange={(e) => setCredit(e.currentTarget.value)} placeholder="Photographer or brand" />
              <Input label={basis === "web" ? "Permission" : "Licence"} value={license} onChange={(e) => setLicense(e.currentTarget.value)} placeholder={basis === "web" ? "e.g. Email from owner" : "e.g. Stock standard"} />
            </div>
          )}
          <div className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3 text-xs">
            <Checkbox label={source.confirm} checked={confirmed} onCheckedChange={(c) => setConfirmed(c === true)} />
            {copy.consent && (
              <Checkbox label={`${copy.consent} (Required)`} checked={consent} onCheckedChange={(c) => setConsent(c === true)} />
            )}
            <p className="flex items-start gap-2 text-muted-foreground">
              <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
              {basis === "web" && !confirmed
                ? "Without permission this image is saved as a reference only. You can look at it, but the tools won't make anything from it."
              : "Results made from this image are labelled AI-generated and keep its credit."}
            </p>
          </div>
          {saveError && <Notice title={saveError} />}
          {!editing && !ready && (
            <p role="status" className="text-xs text-muted-foreground">
              Required to add: {missingRequirements.map((item) => item.replace(/\.$/, "")).join("; ")}.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <DialogClose className={cn(buttonVariants({ variant: "ghost" }))} disabled={saving}>Cancel</DialogClose>
            <Button type="submit" className="run-button" disabled={!ready || saving}>{saving ? "Saving…" : editing ? "Save rights" : "Add to library"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
