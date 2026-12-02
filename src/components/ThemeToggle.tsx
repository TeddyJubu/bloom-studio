import { Moon, Sun } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

export type Theme = "light" | "dark"
const KEY = "bloom-theme"

/** Light or dark, kept in this browser; the first visit follows the system. Written to <html data-theme>. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(KEY)
      if (saved === "light" || saved === "dark") return saved
    } catch { /* storage blocked: fall back to the system */ }
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem(KEY, theme) } catch { /* not remembered, still applied */ }
  }, [theme])
  return [theme, setTheme] as const
}

export function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (theme: Theme) => void }) {
  const next = theme === "dark" ? "light" : "dark"
  return (
    <Button variant="ghost" size="icon-sm" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={() => onChange(next)}>
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  )
}
