import type { ComponentProps } from "react"
import Arc from "@/components/arc/segmented-control/segmented-control"
import { cn } from "@/lib/utils"

/** Fills its column, so options share the width however long their labels are. */
export function Segmented({ className, ...props }: ComponentProps<typeof Arc>) {
  return <Arc fullWidth className={cn("[&_button]:px-2 [&_button]:font-mono", className)} {...props} />
}
