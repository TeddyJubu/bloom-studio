import { X, type LucideIcon } from "lucide-react"

/** Stands in for @hugeicons/react and @hugeicons/core-free-icons (80 MB), which React Bits imports. Add an icon here when a component needs one. */
export const Cancel01Icon = X
export function HugeiconsIcon({ icon: Icon, ...props }: { icon: LucideIcon; size?: number | string; strokeWidth?: number }) {
  return <Icon {...props} />
}
