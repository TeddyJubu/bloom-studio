import { createContext, useContext, useEffect, useRef, type ComponentProps, type KeyboardEvent } from "react"
import { nextIndex } from "@/lib/keys"
import { cn } from "@/lib/utils"

const Ctx = createContext<{ value?: string; choose: (v: string) => void }>({ choose: () => {} })
type Props = Omit<ComponentProps<"div">, "onChange"> & { value?: string; onValueChange: (v: string) => void; orientation?: "vertical" | "horizontal" }

export function Listbox({ value, onValueChange, orientation = "vertical", className, ...props }: Props) {
  const root = useRef<HTMLDivElement>(null)
  // One tab stop: the selected option, or the first when nothing here is selected.
  useEffect(() => {
    const items = [...root.current!.querySelectorAll<HTMLElement>('[role="option"]')]
    const stop = items.find((el) => el.hasAttribute("data-selected")) ?? items[0]
    for (const el of items) el.tabIndex = el === stop ? 0 : -1
  })
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')]
    const next = nextIndex(e.key, items.indexOf(document.activeElement as HTMLElement), items.length, orientation)
    if (next === null) return
    e.preventDefault()
    items[next].focus()
    onValueChange(items[next].dataset.value!)
  }
  return <Ctx.Provider value={{ value, choose: onValueChange }}>
    <div ref={root} role="listbox" aria-orientation={orientation} onKeyDown={onKeyDown} className={cn("flex flex-col gap-0.5 outline-none", className)} {...props} />
  </Ctx.Provider>
}
export function ListboxItem({ value, className, ...props }: ComponentProps<"div"> & { value: string }) {
  const { value: selected, choose } = useContext(Ctx), on = selected === value
  return <div role="option" aria-selected={on} data-value={value} data-selected={on ? "" : undefined} tabIndex={-1}
    onClick={() => choose(value)}
    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(value) } }}
    className={cn("flex cursor-default items-center gap-2.5 rounded-lg p-1.5 outline-none transition-colors",
      "hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
      "data-selected:bg-muted data-selected:ring-1 data-selected:ring-border", className)} {...props} />
}
