import { Checkbox as Base } from "@base-ui/react/checkbox"
import { Check } from "lucide-react"
import { cn, type PartProps } from "@/lib/utils"

export function Checkbox({ className, ...props }: PartProps<typeof Base.Root>) {
  return (
    <Base.Root nativeButton render={<button type="button" />} className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-[4px] border border-input bg-background outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground", className)} {...props}>
      <Base.Indicator aria-hidden><Check className="size-3" strokeWidth={3} /></Base.Indicator>
    </Base.Root>
  )
}
