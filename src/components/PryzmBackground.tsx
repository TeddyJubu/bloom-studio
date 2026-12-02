import type { CSSProperties, ReactNode } from "react"

// Film grain: SVG turbulence as a tiling image, so it costs no canvas or JS.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='linear' slope='3' intercept='-1'/><feFuncG type='linear' slope='3' intercept='-1'/><feFuncB type='linear' slope='3' intercept='-1'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`,
)}")`

// Pale pink-white sky, lavender, a wide indigo band, then a dark swell rising from the lower left.
const GLOW = [
  "radial-gradient(90% 34% at 25% 102%, #0a0920 0%, #110f30 55%, transparent 100%)",
  "radial-gradient(75% 32% at 12% 54%, #4036c6 0%, transparent 100%)",
  "radial-gradient(50% 28% at 65% 10%, #f6e6f0 0%, transparent 100%)",
  "linear-gradient(180deg, #eedaea 0%, #e0ccee 18%, #bfaeee 32%, #8e80e4 44%, #5a4ed6 56%, #4136c4 68%, #2c2698 80%, #1a1760 100%)",
].join(", ")

export function PryzmBackground({ style, className, children }: { style?: CSSProperties; className?: string; children?: ReactNode }) {
  return (
    <div className={className} style={{ position: "relative", overflow: "hidden", background: GLOW, ...style }}>
      <div aria-hidden style={{ position: "absolute", inset: 0, backgroundImage: GRAIN, opacity: 0.85, mixBlendMode: "overlay", pointerEvents: "none" }} />
      {children && <div style={{ position: "relative" }}>{children}</div>}
    </div>
  )
}
