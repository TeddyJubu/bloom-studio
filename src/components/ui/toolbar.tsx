import type { ReactNode } from "react"
import { Toolbar as Base } from "@base-ui/react/toolbar"
import { Tooltip } from "@base-ui/react/tooltip"
import { cn, type PartProps } from "@/lib/utils"
import { buttonVariants } from "./button"

export const Toolbar = Base.Root
export const ToolbarButton = Base.Button
export const ToolbarSeparator = Base.Separator

export function ToolButton({ label, children, ...props }: PartProps<typeof Base.Button> & { label: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={<Base.Button aria-label={label} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "aria-pressed:bg-muted aria-pressed:ring-1 aria-pressed:ring-border data-disabled:pointer-events-none data-disabled:opacity-40")} {...props} />}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup className="z-50 rounded-md bg-foreground px-2 py-1 text-xs text-background transition-opacity duration-100 data-starting-style:opacity-0 data-ending-style:opacity-0">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
