import { Drawer } from "@base-ui/react/drawer"
import { X } from "lucide-react"
import { useRef, useSyncExternalStore, type ReactNode } from "react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import "@/styles/sheet.css"

/** Same switch as App's DESKTOP_MEDIA: below it the studio is laid out for phones. */
const PHONE_MEDIA = "(width < 768px), (height < 500px)"
function subscribePhone(onChange: () => void) {
  const query = window.matchMedia?.(PHONE_MEDIA)
  if (!query) return () => {}
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}
const getIsPhone = () => typeof window !== "undefined" && !!window.matchMedia?.(PHONE_MEDIA).matches
/** True on phone-width screens, where pickers open as a bottom sheet. */
export function useIsPhone() {
  return useSyncExternalStore(subscribePhone, getIsPhone, () => false)
}

/** A bottom sheet on Base UI Drawer: swipe down, Escape or the close button dismisses it, and focus stays inside while open. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  className,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  className?: string
  children: ReactNode
}) {
  const popup = useRef<HTMLDivElement>(null)
  return (
    <Drawer.Root
      open={open}
      swipeDirection="down"
      // A menu that opened the sheet hands focus back to its trigger as it fades out, after the sheet took it: take it back.
      onOpenChangeComplete={(isOpen) => {
        const el = popup.current
        if (isOpen && el && !el.contains(document.activeElement)) el.focus()
      }}
      onOpenChange={(next, details) => {
        // A dialog opened from the sheet (AddAssetDialog) handles its own Escape and presses: the sheet stays under it.
        if (!next && (details.reason === "outside-press" || details.reason === "escape-key")
          && document.querySelector('[role="dialog"]:not([data-sheet], [data-drawer])')) {
          details.cancel()
          return
        }
        onOpenChange(next)
      }}
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="sheet-backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup ref={popup} data-sheet="" className={cn("sheet", className)}>
            <span className="sheet-handle" aria-hidden />
            <div className="sheet-head">
              <div className="min-w-0 flex-1">
                <Drawer.Title className="text-base font-w450">{title}</Drawer.Title>
                {description && <Drawer.Description className="mt-0.5 text-xs text-muted-foreground">{description}</Drawer.Description>}
              </div>
              <Drawer.Close aria-label="Close" className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "sheet-close")}>
                <X />
              </Drawer.Close>
            </div>
            <Drawer.Content className="sheet-body">{children}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
