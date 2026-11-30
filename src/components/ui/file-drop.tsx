import { useEffect, useRef, useState, type ReactNode } from "react"
import { pastedFile, pickFile } from "@/lib/accepts"

interface Props { accept: string[]; onFile: (f: File) => void; className?: string; children: (open: () => void) => ReactNode }
export function FileDrop({ accept, onFile, className, children }: Props) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  const take = (f?: File) => { if (f) onFile(f); return !!f }
  const onPaste = (e: ClipboardEvent) => {
    const inTextField = e.target instanceof Element && !!e.target.closest("input, textarea")
    const f = pastedFile(e.clipboardData?.files ?? [], accept, inTextField, !!e.clipboardData?.types.includes("text/plain"))
    if (take(f)) e.preventDefault()
  }
  const latest = useRef(onPaste); latest.current = onPaste
  useEffect(() => {
    const paste = (e: ClipboardEvent) => latest.current(e)
    // Without these, missing the target makes the browser navigate to the dropped file.
    const stop = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault() }
    document.addEventListener("paste", paste); window.addEventListener("dragover", stop); window.addEventListener("drop", stop)
    return () => { document.removeEventListener("paste", paste); window.removeEventListener("dragover", stop); window.removeEventListener("drop", stop) }
  }, [])
  return <div className={className} data-drag-over={over ? "" : undefined}
    onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
    onDrop={(e) => { e.preventDefault(); setOver(false); take(pickFile(e.dataTransfer.files, accept)) }}>
    <input ref={input} type="file" accept={accept.join(",")} hidden onChange={(e) => { take(pickFile(e.target.files ?? [], accept)); e.target.value = "" }} />
    {children(() => input.current?.click())}
  </div>
}
