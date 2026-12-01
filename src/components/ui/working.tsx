import LatticeLoader from "@/components/reactbits/LatticeLoader"

/** Work in progress, with a stopwatch. Silent: each place already announces its own status, and a ticking clock must not. */
// text-xs is fontSize: Tailwind can't see the loader's own size class, which touches a template `${`.
export function Working({ label }: { label: string }) {
  return <span aria-hidden className="inline-flex text-xs text-muted-foreground"><LatticeLoader label={label} cellSize={4} fontSize={13} /></span>
}
