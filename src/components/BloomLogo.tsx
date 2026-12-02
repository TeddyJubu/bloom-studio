// Bloom++ mark: four leaf petals around a plus-shaped gap. Keep in step with public/favicon.svg.
const PETAL = "M18 14C18 6 21 3 29 3C29 11 26 14 18 14Z"
const OPACITY = [1, 0.75, 0.55, 0.35]

export function BloomLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden>
      {OPACITY.map((o, i) => <path key={i} d={PETAL} opacity={o} transform={`rotate(${i * 90} 16 16)`} />)}
    </svg>
  )
}
