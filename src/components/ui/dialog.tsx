import { Dialog as Base } from "@base-ui/react/dialog"
import { cn, type PartProps } from "@/lib/utils"

export const Dialog = Base.Root
export const DialogTrigger = Base.Trigger
export const DialogClose = Base.Close
export function DialogContent({ className, ...props }: PartProps<typeof Base.Popup>) {
  return (
    <Base.Portal>
      <Base.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
      <Base.Popup className={cn("fixed inset-0 z-50 m-auto h-fit max-h-[90svh] w-[440px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl bg-popover p-5 text-popover-foreground ring-1 ring-foreground/10 outline-none transition-[opacity,scale] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none", className)} {...props} />
    </Base.Portal>
  )
}
export function DialogTitle({ className, ...props }: PartProps<typeof Base.Title>) {
  return <Base.Title className={cn("text-base font-w450", className)} {...props} />
}
export function DialogDescription({ className, ...props }: PartProps<typeof Base.Description>) {
  return <Base.Description className={cn("mt-1 text-sm text-muted-foreground", className)} {...props} />
}
