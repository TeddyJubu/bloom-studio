import { Separator as Base } from "@base-ui/react/separator"
import { cn, type PartProps } from "@/lib/utils"

export function Separator({ className, ...props }: PartProps<typeof Base>) {
  return <Base data-slot="separator" className={cn("shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch", className)} {...props} />
}
