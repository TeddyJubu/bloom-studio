import { Select as Base } from "@base-ui/react/select"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface Props { value: string; onValueChange: (v: string) => void; options: string[]; "aria-labelledby"?: string; className?: string }
export function Select({ value, onValueChange, options, className, ...props }: Props) {
  return (
    <Base.Root value={value} onValueChange={(v) => { if (v) onValueChange(v) }}>
      <Base.Trigger data-slot="input" className={cn("flex h-9 items-center justify-between gap-3 rounded-lg border border-input px-2.5 text-sm outline-none", className)} {...props}>
        <Base.Value />
        <Base.Icon><ChevronDown className="size-4 text-muted-foreground" /></Base.Icon>
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={4} alignItemWithTrigger={false} className="z-50">
          <Base.Popup className="select-popup min-w-(--anchor-width) rounded-xl bg-popover p-1 text-popover-foreground outline-none origin-(--transform-origin) transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none">
            <Base.List>
              {options.map((o) => (
                <Base.Item key={o} value={o} className="select-item cursor-default rounded-lg px-2 py-2 text-sm outline-none">
                  <Base.ItemText>{o}</Base.ItemText>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
