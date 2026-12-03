import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, type Plugin } from "vite"

/** Arc's CSS is unlayered, which would beat every Tailwind class. In a layer, the files stay as published and classes still win. */
const arcLayer: Plugin = {
  name: "arc-layer",
  enforce: "pre",
  transform: (code, id) => /\/components\/arc\/.*\.module\.css$/.test(id.split("?")[0]) ? { code: `@layer components {${code}}`, map: null } : undefined,
}
export default defineConfig({
  base: "./",
  plugins: [arcLayer, react(), tailwindcss()],
  resolve: { alias: { "@hugeicons/react": "/src/lib/hugeicons.tsx", "@hugeicons/core-free-icons": "/src/lib/hugeicons.tsx", "@": "/src" } },
  // Libraries in their own files: a deploy that changes only our code leaves them cached in the browser.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
    { name: "agent", test: /node_modules[\\/](eve|@openuidev|@ui-sdk|zod)[\\/]/ },
    // Only the image-generation effect uses these, and it imports them on demand.
    { name: "three", test: /node_modules[\\/](three|img-fx)[\\/]/ },
    // The Agent's animated avatar, loaded after the first paint (LazyBotAvatar).
    { name: "bot", test: /node_modules[\\/]bot-avatars[\\/]/ },
    { name: "vendor", test: /node_modules[\\/]/ },
  ] } } } },
})
