import type { ComponentProps } from "react"
import { Input as Arc } from "@/components/arc/input/input"
import { PasswordField as ArcPassword } from "@/components/arc/password-field/password-field"
import { Textarea as ArcTextarea } from "@/components/arc/textarea/textarea"
import { cn } from "@/lib/utils"

const label = (hidden?: boolean) => hidden ? "[&_label]:sr-only" : "[&_label]:stamp"
type Extra = { hideLabel?: boolean; wrapperClassName?: string }

export function Input({ hideLabel, wrapperClassName, ...props }: ComponentProps<typeof Arc> & Extra) {
  return <div className={cn("min-w-0", label(hideLabel), wrapperClassName)}><Arc {...props} /></div>
}
export function PasswordField(props: ComponentProps<typeof ArcPassword>) {
  return <div className={label()}><ArcPassword {...props} /></div>
}
export function Textarea({ hideLabel, wrapperClassName, ...props }: ComponentProps<typeof ArcTextarea> & Extra) {
  return <div className={cn("min-w-0", label(hideLabel), wrapperClassName)}><ArcTextarea {...props} /></div>
}
