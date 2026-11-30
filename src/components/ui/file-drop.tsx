import { useEffect, useRef, useState, type ReactNode } from "react"
import { accepts } from "@/lib/accepts"

interface Props { accept: string[]; onFile: (f: File) => void; className?: string; children: (open: () => void) => ReactNode }
export function FileDrop({ accept, onFile, className, children }: Props) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  const take = (files?: FileList | null) => { const f = files?.[0]; if (f && accepts(f, accept)) onFile(f); return !!f }
  const latest = useRef(take); latest.current = take
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { if (latest.current(e.clipboardData?.files)) e.preventDefault() }
    // Without these, missing the target makes the browser navigate to the dropped file.
    const stop = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault() }
    document.addEventListener("paste", paste); window.addEventListener("dragover", stop); window.addEventListener("drop", stop)
    return () => { document.removeEventListener("paste", paste); window.removeEventListener("dragover", stop); window.removeEventListener("drop", stop) }
  }, [])
  return <div className={className} data-drag-over={over ? "" : undefined}
    onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
    onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files) }}>
    <input ref={input} type="file" accept={accept.join(",")} hidden onChange={(e) => { take(e.target.files); e.target.value = "" }} />
    {children(() => input.current?.click())}
  </div>
}
