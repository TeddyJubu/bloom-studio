import { Dialog as BaseDialog } from "@base-ui/react/dialog"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/arc/dialog/dialog"

/** For dialogs that delete something: opens on Cancel (marked data-cancel), not on the close button in the corner. */
export function focusCancel(e: Event) {
  const cancel = (e.target as HTMLElement).querySelector<HTMLElement>("[data-cancel]")
  if (!cancel) return
  e.preventDefault()
  cancel.focus()
}

export const DrawerClose = BaseDialog.Close

/** Modal slide-over drawer built on Base UI Dialog; keeps children mounted while closed when keepMounted is true. */
export function Drawer({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next, details) => {
        // Keep the drawer open when a dialog over it (e.g. SettingsDialog or AddAssetDialog) handles Escape or pointer presses.
        // Arc's (Radix) dialogs set no aria-modal, so any other dialog counts, including one still animating out.
        if (!next && (details.reason === "outside-press" || details.reason === "escape-key")) {
          if (document.querySelector('[role="dialog"]:not([data-drawer])')) {
            details.cancel()
            return
          }
        }
        onOpenChange(next)
      }}
    >
      {children}
    </BaseDialog.Root>
  )
}

export function DrawerContent({
  title,
  keepMounted = true,
  className,
  children,
}: {
  title: string
  keepMounted?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <BaseDialog.Portal keepMounted={keepMounted}>
      <BaseDialog.Backdrop className="studio-drawer-backdrop" />
      <BaseDialog.Popup data-drawer="" className={cn("studio-drawer", className)}>
        <BaseDialog.Title className="sr-only">{title}</BaseDialog.Title>
        {children}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  )
}
