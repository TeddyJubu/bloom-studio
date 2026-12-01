import { Check, LoaderCircle, TriangleAlert, X } from "lucide-react"
import { Alert } from "@/components/arc/alert/alert"
import { Badge } from "@/components/arc/badge/badge"
import StatusMark, { type StatusMarkStatus } from "@/components/reactbits/StatusMark"
import { cn } from "@/lib/utils"

const Busy = () => <LoaderCircle className="animate-spin motion-reduce:animate-none" />
const TONE = {
  ok: { tone: "success", icon: <Check /> },
  warn: { tone: "neutral", icon: <TriangleAlert /> },
  blocked: { tone: "danger", icon: <X /> },
  busy: { tone: "neutral", icon: <Busy /> },
  none: { tone: "neutral", icon: undefined },
} as const

/** A status pill. Told apart by glyph and value, not hue. */
export function Status({ tone = "none", className, children }: { tone?: keyof typeof TONE; className?: string; children: string }) {
  return <Badge tone={TONE[tone].tone} icon={TONE[tone].icon} pill outline className={cn("w-fit stamp tone", `tone-${tone}`, className)}>{children}</Badge>
}

/** Arc's badge keeps an icon of the same type mounted, so the ring draws itself into the arc, ✓ or ✕. */
const Mark = ({ status }: { status: StatusMarkStatus }) => (
  <span aria-hidden className="inline-flex"><StatusMark status={status} size={14} strokeWidth={2.5} doneColor="currentColor" errorColor="currentColor" /></span>
)
const STEP_TONE = { pending: "none", running: "busy", done: "ok", failed: "blocked", cancelled: "warn" } as const

/** The status of a step that runs. Show every state with this one, so it morphs instead of swapping. */
export function StepBadge({ status, children }: { status: StatusMarkStatus; children: string }) {
  const tone = STEP_TONE[status]
  return <Badge tone={TONE[tone].tone} icon={<Mark status={status} />} pill outline className={cn("w-fit stamp tone", `tone-${tone}`)}>{children}</Badge>
}

/** An error. Inverted, so it stands out without red. */
export function Notice({ title, children, className }: { title: string; children?: string; className?: string }) {
  return <Alert tone="danger" title={title} className={cn("notice", className)}>{children}</Alert>
}
