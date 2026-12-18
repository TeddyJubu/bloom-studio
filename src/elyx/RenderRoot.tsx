// Elyx's root component: it wraps every render of the studio's components in Elyx,
// with what main.tsx and useTheme() set up for every screen of the app.
// Only Elyx loads this file; the app never imports it.
import type { ReactNode } from "react"
// The app's whole stylesheet as `npm run build` compiles it: theme.css with Tailwind, arc.css,
// refine.css, glass.css, gallery.css, chat.css, history.css and popups.css, the ones main.tsx imports.
// Elyx can't compile Tailwind itself, so it reads the build's output. Vite gives the file a new
// name each build: after `npm run build`, change this line to the index-*.css now in dist/assets/.
import "../../dist/assets/index-tIz9Whae.css"

export function RenderRoot({ colorScheme = "light", children }: { colorScheme?: "light" | "dark"; children?: ReactNode }) {
  // The app writes the chosen theme to <html data-theme> (ThemeToggle.tsx); theme.css and glass.css read it.
  if (typeof document !== "undefined") document.documentElement?.setAttribute?.("data-theme", colorScheme)
  return <>{children}</>
}
