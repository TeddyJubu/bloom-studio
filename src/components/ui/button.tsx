import type { ComponentProps } from "react"
import { Button as Arc } from "@/components/arc/button/button"
import arc from "@/components/arc/button/button.module.css"
import { cn } from "@/lib/utils"

const VARIANT = {
  default: "primary",
  outline: "secondary",
  secondary: "secondary",
  ghost: "ghost",
  destructive: "danger",
} as const
const ICON = "shrink-0 px-0 aspect-square"
// On touch screens (pointer: coarse) icon buttons grow to the 44px tap target; with a mouse they keep their size.
// Labelled buttons get there through --control-height-sm / -md (glass.css). icon-xs stays small: it sits on pictures.
const TAP = "pointer-coarse:size-11"
const SIZE = {
  default: ["md", ""],
  sm: ["sm", ""],
  lg: ["md", "px-5"],
  icon: ["md", `${ICON} w-10 ${TAP}`],
  "icon-xs": ["sm", `${ICON} size-7 min-h-0 rounded-md`],
  "icon-sm": ["sm", `${ICON} w-8 ${TAP}`],
  "icon-lg": ["md", `${ICON} w-10 ${TAP}`],
} as const
interface Look { variant?: keyof typeof VARIANT; size?: keyof typeof SIZE }

function look({ variant = "default", size = "default" }: Look) {
  const [step, extra] = SIZE[size]
  return { variant: VARIANT[variant], size: step, className: cn("shrink-0 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4", variant === "destructive" && "border-foreground", extra) }
}

/** The button's look, for links and for the triggers of dialogs. */
export function buttonVariants(props: Look) {
  const { variant, size, className } = look(props)
  return cn(arc.button, arc[variant], arc[size], className)
}

export function Button({ className, variant, size, ...props }: Omit<ComponentProps<typeof Arc>, "variant" | "size"> & Look) {
  const l = look({ variant, size })
  return <Arc type="button" data-slot="button" variant={l.variant} size={l.size} className={cn(l.className, className)} {...props} />
}
