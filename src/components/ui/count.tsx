import Counter from "@/components/reactbits/Counter"

/** Without will-change, the digits share the line's pixel grid; with it they sit a pixel high in some places. */
const ON_THE_LINE = "[&_[data-numeral]]:will-change-auto"

/** A number that rolls to its new value, in the type around it. Still until the number changes. */
export function Count({ value, decimals }: { value: number; decimals?: number }) {
  return <Counter value={value} decimals={decimals} locale="en-US" fontSize="inherit" fontWeight="inherit" textColor="inherit" gap={0} padding={0} intro={false} motionBlur={false} className={ON_THE_LINE} />
}

/** A price label whose amounts roll: "~$0.04–$0.07". */
export function Price({ label }: { label: string }) {
  return label.split(/(\d+\.\d{2})/).map((part, i) => (i % 2 ? <Count key={i} value={Number(part)} decimals={2} /> : part))
}
