import type { ComponentProps } from "react"
import { Tabs as Arc, TabsContent, TabsList as ArcList, TabsTrigger } from "@/components/arc/tabs/tabs"
import { cn } from "@/lib/utils"

export const Tabs = Arc
/** `fill` shares the width between the tabs; without it they keep their size and scroll. */
export function TabsList({ fill, className, ...props }: ComponentProps<typeof ArcList> & { fill?: boolean }) {
  return <div className={cn("flex min-w-0", fill && "[&_button]:px-1 [&>div]:flex-1 [&>div>div]:flex-1")}>
    <ArcList className={cn(fill && "grid w-full auto-cols-fr grid-flow-col", className)} {...props} />
  </div>
}
/** Radix focuses a tab from script on a click, so browsers draw the keyboard outline. data-pointer tells refine.css not to. */
export function Tab({ className, ...props }: ComponentProps<typeof TabsTrigger>) {
  return <TabsTrigger className={cn("min-w-0", className)}
    onPointerDown={(e) => { e.currentTarget.dataset.pointer = "" }}
    onKeyDown={(e) => { delete e.currentTarget.dataset.pointer }}
    onBlur={(e) => { delete e.currentTarget.dataset.pointer }} {...props} />
}
/** Scrolls inside: Arc animates the panel itself, which leaves the scroll-linked fade stuck at its end. */
export function TabPanel({ className, children, ...props }: ComponentProps<typeof TabsContent>) {
  return <TabsContent className="mt-0 flex min-h-0 flex-1 flex-col text-foreground outline-none" {...props}>
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>{children}</div>
  </TabsContent>
}
