export { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/arc/dialog/dialog"

/** For dialogs that delete something: opens on Cancel (marked data-cancel), not on the close button in the corner. */
export function focusCancel(e: Event) {
  const cancel = (e.target as HTMLElement).querySelector<HTMLElement>("[data-cancel]")
  if (!cancel) return
  e.preventDefault()
  cancel.focus()
}
