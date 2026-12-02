import { useEffect, useState } from "react"
import { ThinkingOrb } from "thinking-orbs"

const clock = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`)

/** The studio's one "thinking" indicator: a dotted orb, a label and a stopwatch. Silent: each place already announces its own status, and a ticking clock must not. */
export function Working({ label, state = "working" }: { label: string; state?: "working" | "solving" }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <span aria-hidden className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      {/* light: the studio has no dark theme, and "auto" would follow the OS into one */}
      <ThinkingOrb state={state} size={20} theme="light" />
      {label}
      <span className="tabular-nums">{clock(seconds)}</span>
    </span>
  )
}
