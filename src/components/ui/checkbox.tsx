import type { ComponentProps } from "react"
import { Checkbox as Arc } from "@/components/arc/checkbox/checkbox"

export function Checkbox(props: ComponentProps<typeof Arc>) {
  return <div className="[&_label]:font-normal"><Arc {...props} /></div>
}
