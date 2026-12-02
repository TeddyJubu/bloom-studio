import type { CSSProperties, ReactNode } from "react"
import "@/styles/pryzm.css"

// Animated grainy gradient. All drawing and motion is CSS (src/styles/pryzm.css), so it runs on the compositor.
export function PryzmBackground({ style, className = "", children }: { style?: CSSProperties; className?: string; children?: ReactNode }) {
  return (
    <div className={`pryzm ${className}`} style={style}>
      <i aria-hidden className="pryzm-swell" />
      <i aria-hidden className="pryzm-band" />
      <i aria-hidden className="pryzm-glow" />
      {children && <div className="pryzm-content">{children}</div>}
    </div>
  )
}
