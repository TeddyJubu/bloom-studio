import { useEffect, useState } from "react"
import { ImageUp, Plus, ShieldCheck } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { FileDrop } from "@/components/ui/file-drop"
import { Input } from "@/components/ui/input"
import { RadioDot, RadioGroup } from "@/components/ui/radio"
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
const LABEL = "mb-1.5 block text-xs font-medium"

export function AddAssetDialog({ kind, onAdd }: { kind: Kind; onAdd: (asset: Asset) => void }) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState("")
  const [basis, setBasis] = useState<Basis>("own")
  const [credit, setCredit] = useState("")
  const [license, setLicense] = useState("")
  const [sourceUrl, setSourceUrl] = useState("")
  const [confirmed, setConfirmed] = useState(false)
  const [consent, setConsent] = useState(false)
  const [preview, setPreview] = useState<string>()
  const copy = COPY[kind]
  const source = SOURCES.find((s) => s.value === basis)!
  const needsDetails = basis === "licensed" || basis === "web"
  const ready = file !== null && name.trim() !== "" && (!copy.consent || consent)

  useEffect(() => {
    if (!file) return setPreview(undefined)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const reset = () => {
    setFile(null)
    setName("")
    setBasis("own")
    setCredit("")
    setLicense("")
    setSourceUrl("")
    setConfirmed(false)
    setConsent(false)
  }
  const add = async () => {
    if (!ready) return
    // Stored as data: blob URLs stop working on reload, and the models need the bytes.
    const src = await dataUrl(file).catch(() => null)
    if (!src) return setFile(null)
    onAdd({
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
    setOpen(false)
    reset()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset() }}>
      <DialogTrigger aria-label={copy.title} className={cn(buttonVariants({ variant: "ghost", size: "icon-xs" }))}><Plus /></DialogTrigger>
      <DialogContent>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.hint}</DialogDescription>
        <form className="mt-4 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); add() }}>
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
          <label>
            <span className={LABEL}>Name</span>
            <Input value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder={`e.g. ${copy.example}`} />
          </label>
          <div>
            <span id="source-label" className={LABEL}>Where is it from?</span>
            <RadioGroup aria-labelledby="source-label" value={basis} onValueChange={(v) => { setBasis(v as Basis); setConfirmed(false) }} className="grid grid-cols-2 gap-2">
              {SOURCES.map((s) => (
                <label key={s.value} className="flex items-start gap-2 rounded-lg border p-2.5 text-xs has-data-checked:border-primary has-data-checked:bg-muted/60">
                  <RadioDot value={s.value} />
                  {s.label}
                </label>
              ))}
            </RadioGroup>
          </div>
          {needsDetails && (
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2">
                <span className={LABEL}>Source URL</span>
                <Input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.currentTarget.value)} placeholder="https://" />
              </label>
              <label>
                <span className={LABEL}>Credit</span>
                <Input value={credit} onChange={(e) => setCredit(e.currentTarget.value)} placeholder="Photographer or brand" />
              </label>
              <label>
                <span className={LABEL}>{basis === "web" ? "Permission" : "Licence"}</span>
                <Input value={license} onChange={(e) => setLicense(e.currentTarget.value)} placeholder={basis === "web" ? "e.g. Email from owner" : "e.g. Stock standard"} />
              </label>
            </div>
          )}
          <div className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3 text-xs">
            <label className="flex items-start gap-2.5">
              <Checkbox checked={confirmed} onCheckedChange={(c) => setConfirmed(c === true)} />
              <span>{source.confirm}</span>
            </label>
            {copy.consent && (
              <label className="flex items-start gap-2.5">
                <Checkbox checked={consent} onCheckedChange={(c) => setConsent(c === true)} />
                <span>
                  {copy.consent} <span className="text-muted-foreground">(Required)</span>
                </span>
              </label>
            )}
            <p className="flex items-start gap-2 text-muted-foreground">
              <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
              {basis === "web" && !confirmed
                ? "Without permission this image is saved as a reference only. You can look at it, but the tools won't make anything from it."
                : "Results made from this image are labelled AI-generated and keep its credit."}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <DialogClose className={cn(buttonVariants({ variant: "ghost" }))}>Cancel</DialogClose>
            <Button type="submit" disabled={!ready}>Add to library</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
