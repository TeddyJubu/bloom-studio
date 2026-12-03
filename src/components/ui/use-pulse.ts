import { useEffect, useRef, useState } from "react"

/** Toggles an animation token when `value` changes to a new non-empty id after mount. */
export function usePickPulse(value: string | undefined): "a" | "b" | undefined {
  const prev = useRef(value)
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (value && value !== prev.current) setCount((n) => n + 1)
    prev.current = value
  }, [value])
  return count === 0 ? undefined : count % 2 === 1 ? "a" : "b"
}
