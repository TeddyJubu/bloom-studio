import { Slider as Base } from "@base-ui/react/slider"
import { cn, type PartProps } from "@/lib/utils"

type Props = Omit<PartProps<typeof Base.Root>, "value" | "onValueChange"> & { value: number; onValueChange: (v: number) => void; thumbLabel: string }
export function Slider({ className, thumbLabel, onValueChange, ...props }: Props) {
  return (
    <Base.Root className={cn("w-full", className)} onValueChange={(v) => onValueChange(v as number)} {...props}>
      <Base.Control className="flex h-8 items-center">
        <Base.Track className="relative h-1.5 w-full rounded-full bg-muted">
          <Base.Indicator className="absolute h-full rounded-full bg-primary" />
          <Base.Thumb getAriaLabel={() => thumbLabel} className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/30 bg-background shadow-sm transition-shadow has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-dragging:ring-3 data-dragging:ring-ring/30" />
        </Base.Track>
      </Base.Control>
    </Base.Root>
  )
}
