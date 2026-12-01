import type { ReactNode } from "react"
import { Toolbar as Base } from "@base-ui/react/toolbar"
import { Tooltip } from "@/components/arc/tooltip/tooltip"
import { cn, type PartProps } from "@/lib/utils"
import { buttonVariants } from "./button"

export const Toolbar = Base.Root
export const ToolbarButton = Base.Button
export const ToolbarSeparator = Base.Separator

export function ToolButton({ label, children, ...props }: PartProps<typeof Base.Button> & { label: string; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <Base.Button aria-label={label} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "data-disabled:pointer-events-none data-disabled:opacity-40")} {...props}>{children}</Base.Button>
    </Tooltip>
  )
}
