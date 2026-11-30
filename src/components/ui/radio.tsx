import { Radio } from "@base-ui/react/radio"
import { RadioGroup as Base } from "@base-ui/react/radio-group"
import { cn, type PartProps } from "@/lib/utils"

type GroupProps = Omit<PartProps<typeof Base>, "value" | "onValueChange"> & { value: string; onValueChange: (v: string) => void }
export function RadioGroup({ onValueChange, ...props }: GroupProps) {
  return <Base onValueChange={(v) => onValueChange(String(v))} {...props} />
}
/** An unstyled radio that is a real button, so its content lays out like one. */
export function RadioCard(props: PartProps<typeof Radio.Root>) {
  return <Radio.Root nativeButton render={<button type="button" />} {...props} />
}
export function RadioDot({ className, ...props }: PartProps<typeof Radio.Root>) {
  return (
    <RadioCard className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-input bg-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:border-primary", className)} {...props}>
      <Radio.Indicator className="size-2 rounded-full bg-primary" />
    </RadioCard>
  )
}
