import { useLayoutEffect, useRef } from "react"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup as Base } from "@base-ui/react/radio-group"
import { cn, type PartProps } from "@/lib/utils"

const indicator = cn("absolute -z-10 rounded-md bg-background shadow-sm transition-all duration-200", "motion-reduce:transition-none")

type Props = Omit<PartProps<typeof Base>, "onValueChange" | "value"> & { value: string; onValueChange: (v: string) => void }
export function Segmented({ className, children, value, onValueChange, ...props }: Props) {
  const root = useRef<HTMLDivElement>(null), bar = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const place = () => {
      const on = root.current?.querySelector<HTMLElement>('[role="radio"][data-checked]'), b = bar.current
      if (!on || !b) return
      // Rects keep fractions of a pixel; offsetLeft/Width would round them away.
      const r = on.getBoundingClientRect(), o = root.current!.getBoundingClientRect()
      Object.assign(b.style, { left: `${r.left - o.left}px`, top: `${r.top - o.top}px`, width: `${r.width}px`, height: `${r.height}px` })
    }
    place()
    const ro = new ResizeObserver(place)
    if (root.current) ro.observe(root.current)
    return () => ro.disconnect()
  }, [value])
  return (
    <Base ref={root} value={value} onValueChange={(v) => onValueChange(String(v))}
      className={cn("relative isolate grid auto-cols-fr grid-flow-col rounded-lg bg-muted p-[3px]", className)} {...props}>
      <span ref={bar} aria-hidden className={indicator} />
      {children}
    </Base>
  )
}
export function SegmentedItem({ className, ...props }: PartProps<typeof Radio.Root>) {
  return <Radio.Root nativeButton render={<button type="button" />} className={cn(
    "h-7 rounded-md text-xs font-medium text-muted-foreground outline-none transition-colors",
    "hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:text-foreground", className)} {...props} />
}
