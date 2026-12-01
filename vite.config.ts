import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, type Plugin } from "vite"

/** Arc's CSS is unlayered, which would beat every Tailwind class. In a layer, the files stay as published and classes still win. */
const arcLayer: Plugin = {
  name: "arc-layer",
  enforce: "pre",
  transform: (code, id) => /\/components\/arc\/.*\.module\.css$/.test(id.split("?")[0]) ? { code: `@layer components {${code}}`, map: null } : undefined,
}
export default defineConfig({ base: "./", plugins: [arcLayer, react(), tailwindcss()], resolve: { alias: { "@hugeicons/react": "/src/lib/hugeicons.tsx", "@hugeicons/core-free-icons": "/src/lib/hugeicons.tsx", "@": "/src" } } })
