import { Drawer as BaseDrawer } from "@base-ui/react/drawer"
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

export const DrawerClose = BaseDrawer.Close

/**
 * Modal slide-over drawer from the left, built on Base UI Drawer: swipe it left (or tap outside, or press Escape) to close.
 * Keeps children mounted while closed when keepMounted is true.
 */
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
    <BaseDrawer.Root
      open={open}
      swipeDirection="left"
      onOpenChange={(next, details) => {
        // Keep the drawer open when a dialog over it (e.g. SettingsDialog or AddAssetDialog) handles Escape or pointer presses.
        // Arc's (Radix) dialogs set no aria-modal, so any other dialog counts, including one still animating out;
        // a kept-mounted one that is closed is [hidden] and doesn't.
        if (!next && (details.reason === "outside-press" || details.reason === "escape-key")) {
          if (document.querySelector('[role="dialog"]:not([data-drawer]):not([hidden])')) {
            details.cancel()
            return
          }
        }
        onOpenChange(next)
      }}
    >
      {children}
    </BaseDrawer.Root>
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
    <BaseDrawer.Portal keepMounted={keepMounted}>
      <BaseDrawer.Backdrop className="studio-drawer-backdrop" />
      {/* The viewport is where the swipe is read; the popup follows the finger through --drawer-swipe-movement-x (chat.css). */}
      <BaseDrawer.Viewport className="studio-drawer-viewport">
        <BaseDrawer.Popup data-drawer="" className={cn("studio-drawer", className)}>
          <BaseDrawer.Title className="sr-only">{title}</BaseDrawer.Title>
          {children}
        </BaseDrawer.Popup>
      </BaseDrawer.Viewport>
    </BaseDrawer.Portal>
  )
}
