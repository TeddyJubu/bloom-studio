import { Menu as Base } from "@base-ui/react/menu"
import { cn, type PartProps } from "@/lib/utils"

export const Menu = Base.Root
export const MenuTrigger = Base.Trigger
type Pos = Pick<PartProps<typeof Base.Positioner>, "side" | "align" | "sideOffset">
export function MenuContent({ className, side, align, sideOffset, ...props }: PartProps<typeof Base.Popup> & Pos) {
  return (
    <Base.Portal>
      <Base.Positioner side={side} align={align} sideOffset={sideOffset} className="z-50">
        <Base.Popup className={cn("z-50 min-w-56 rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none origin-(--transform-origin) transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none", className)} {...props} />
      </Base.Positioner>
    </Base.Portal>
  )
}
export function MenuItem({ className, ...props }: PartProps<typeof Base.Item>) {
  return <Base.Item className={cn("flex cursor-default items-center gap-2 rounded-lg px-2 py-2 text-sm outline-none data-highlighted:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground", className)} {...props} />
}
