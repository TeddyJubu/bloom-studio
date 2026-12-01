import { ChipGroup } from "@/components/arc/chip-group/chip-group"
import { Select as ArcSelect } from "@/components/arc/select/select"
import type { Choice } from "@/lib/tools"

interface Props { choice: Choice; value: string; disabled?: boolean; onChange: (value: string) => void }

/** A tool's choice: a menu when it has many options, chips when it has few. */
export function ChoiceField({ choice, value, disabled, onChange }: Props) {
  const options = choice.options.map((o) => ({ value: o, label: o }))
  if (choice.menu) return (
    <div className="w-fit min-w-44 [&_label]:stamp [&_label]:text-muted-foreground">
      <ArcSelect label={choice.label} options={options} value={value} disabled={disabled} onValueChange={onChange} />
    </div>
  )
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-1 disabled:opacity-60">
      <legend className="mb-1 stamp text-muted-foreground">{choice.label}</legend>
      {/* Arc lets the chosen chip be cleared; a choice always has a value. */}
      <ChipGroup label={choice.label} multiple={false} options={options} value={[value]} onValueChange={([v]) => { if (v) onChange(v) }} />
    </fieldset>
  )
}
