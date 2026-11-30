import type { ComponentProps } from "react"
import { Avatar as Base } from "@base-ui/react/avatar"
import { cn, type PartProps } from "@/lib/utils"

export function Avatar({ className, size = "default", ...props }: PartProps<typeof Base.Root> & { size?: "default" | "sm" | "lg" }) {
  return <Base.Root data-slot="avatar" data-size={size} className={cn("group/avatar relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 dark:after:mix-blend-lighten", className)} {...props} />
}
export function AvatarFallback({ className, ...props }: PartProps<typeof Base.Fallback>) {
  return <Base.Fallback data-slot="avatar-fallback" className={cn("flex size-full items-center justify-center rounded-full bg-muted text-sm text-muted-foreground group-data-[size=sm]/avatar:text-xs", className)} {...props} />
}
export function AvatarGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="avatar-group" className={cn("group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background", className)} {...props} />
}
