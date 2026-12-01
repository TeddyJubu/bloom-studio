import { Check, TriangleAlert } from "lucide-react"
import { createPortal } from "react-dom"
import SwipeToast from "@/components/reactbits/SwipeToast"

export interface Finished {
  id: number
  title: string
  detail?: string
  ok: boolean
  /** The tool it ran in, or "agent". */
  place: string
}

interface Props { finished: Finished; here: string | null; onView: () => void; onClose: () => void }
/** Work that ended while the user was somewhere else. Going there yourself closes it. */
export function RunToast({ finished, here, onView, onClose }: Props) {
  // Outside the shell, whose layout depends on which child comes last.
  return createPortal(
    <SwipeToast
      className="run-toast"
      open={finished.place !== here}
      title={finished.title}
      description={finished.detail}
      icon={finished.ok ? <Check /> : <TriangleAlert />}
      actionLabel="View"
      onAction={onView}
      onClose={onClose}
      closeButton
      duration={8000}
      radius={20}
      background="var(--color-obsidian)"
      color="var(--color-pure-white)"
      fuseColor="var(--color-graphite)"
    />,
    document.body,
  )
}
