import { Radio } from "@base-ui/react/radio"
import { RadioGroup as Base } from "@base-ui/react/radio-group"
import type { PartProps } from "@/lib/utils"

type GroupProps = Omit<PartProps<typeof Base>, "value" | "onValueChange"> & { value: string; onValueChange: (v: string) => void }
export function RadioGroup({ onValueChange, ...props }: GroupProps) {
  return <Base onValueChange={(v) => onValueChange(String(v))} {...props} />
}
/** An unstyled radio that is a real button, so its content lays out like one. For swatches and pictures; text choices use Arc's. */
export function RadioCard(props: PartProps<typeof Radio.Root>) {
  return <Radio.Root nativeButton render={<button type="button" />} {...props} />
}
