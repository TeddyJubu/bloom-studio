import { Check, LoaderCircle, TriangleAlert, X } from "lucide-react"
import { Alert } from "@/components/arc/alert/alert"
import { Badge } from "@/components/arc/badge/badge"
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

/** An error. Inverted, so it stands out without red. */
export function Notice({ title, children, className }: { title: string; children?: string; className?: string }) {
  return <Alert tone="danger" title={title} className={cn("notice", className)}>{children}</Alert>
}
