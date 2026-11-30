import { Tabs as Base } from "@base-ui/react/tabs"
import { cn, type PartProps } from "@/lib/utils"

export const Tabs = Base.Root
export function TabsList({ className, ...props }: PartProps<typeof Base.List>) {
  return <Base.List activateOnFocus className={cn("grid auto-cols-fr grid-flow-col rounded-lg bg-muted p-[3px]", className)} {...props} />
}
export function Tab({ className, ...props }: PartProps<typeof Base.Tab>) {
  return <Base.Tab className={cn("h-7 rounded-md text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-active:bg-background data-active:text-foreground data-active:shadow-sm", className)} {...props} />
}
/** Hidden at once on close: Base UI waits for animations, and the polish layer's scroll-linked fade never ends. */
export function TabPanel({ className, ...props }: PartProps<typeof Base.Panel>) {
  return <Base.Panel className={cn("data-ending-style:hidden", className)} {...props} />
}
