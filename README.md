# Bloom++

    npm install
    npm run dev      # development
    npm test         # unit tests
    npm run build    # type check and production build, in dist/

- `src/lib/provider.ts` is the one place tools get their results. With a
  fal.ai key in Settings it runs real models (`src/lib/fal.ts`), without one it is
  a demo. Keep the rights check first in every method.
- `src/lib/claude.ts` rewrites prompts. `src/lib/pexels.ts` loads stock photos.
- The Claude key in browser Settings is only for prompt enhancement. The Agent uses
  `ANTHROPIC_API_KEY` from `studio/.env.local`.
- `src/lib/db.ts` keeps added and generated images in IndexedDB. Keys are in
  localStorage, so this is for one person on their own machine, not for hosting.
- `src/lib/rights.ts` decides which images may be used.
- Design system (`src/styles/`): `theme.css` sets the `--pal-*` palette tokens (`light-dark()` pairs: `--pal-background`, `--pal-card`, `--pal-card-secondary`, `--pal-solid-secondary`, `--pal-ink`, `--pal-ink-secondary`, `--pal-muted`, `--pal-line`, `--pal-line-secondary`, `--pal-accent`, `--pal-accent-hover`, `--pal-accent-text`, `--pal-accent-soft`, `--pal-good`, `--pal-bad`, `--pal-warn`, `--pal-info`, `--pal-dock`, `--pal-on-dock`, `--pal-pill`, `--pal-on-pill`, `--pal-glass-edge`, `--pal-glass-shade`) and the `stamp` utility; `refine.css` applies base polish; `glass.css` scopes the frosted-glass system to `.studio-shell` so **every page** (Agent, Tools, History) shares it over the full-page `.studio-backdrop` (`SkyDither` over `/backgrounds/agent-blend.jpg` in dark, `Grainient` in light). Every page uses the glass tokens (`--glass-blur`, `--background`, `--card`, `--muted`, `--border`, `--surface`, `--studio-card`, `--studio-ring`, `--studio-line`, `--studio-fill` remapped with `color-mix()`, `@supports not (backdrop-filter: ...)` fallbacks, and ≥4.5:1 body text contrast), `.studio-pane` for the main pane, and blurred `.studio-sidebar` / `.bg-card` surfaces.
  House rules: rings (`--studio-ring` / `--studio-card`) instead of heavy shadows, `2px solid var(--pal-accent)` (`--studio-accent`) focus rings, weight 500 at most, sentence case for copy and headings, Instrument Sans (`--font-sans`) for body, Funnel Sans (`--font-display`) for headings, and Geist Mono (`--font-geist-mono` / `stamp`) for uppercase labels. Status uses dots (`.agent-dot`: `--pal-good` online, `--pal-warn` checking, `--pal-accent` offline), split capsules (`.agent-capsule`), and glyph + value badges (`.tone`), never hue alone. Radius tokens: `--radius-sm` (6px tags), `--radius-md` (10px thumbnails), `--radius-lg` (14px controls, 32px or 40px tall), `--radius-xl` (20px panels and cards), `--radius-2xl` (24px dialogs, and light-theme cards and `.studio-pane`), `--radius-full` (pills).
- `src/components/arc/` is the free, MIT-licensed part of Arc (uiarc.dev), copied
  unchanged from `https://uiarc.dev/r/{name}.json`. Don't edit it: adapt it in
  `src/components/ui/`, and map its tokens in `src/styles/arc.css`. Its
  `foundation.css` is not loaded. `vite.config.ts` puts its CSS in a layer, so Tailwind
  classes win. Free items only: Pro source needs a licence.
- `src/components/reactbits/` is the part of React Bits (reactbits.dev) the studio uses,
  copied unchanged from `https://reactbits.dev/r/{name}-TS-TW.json`. Its licence allows use
  in an app, not reselling the components. Don't edit it: set its colours and shadows
  through props, `style` or the stylesheets. Motion marks a change or a reply to the
  pointer, never a loop for decoration, and must hold still under reduced motion.
  `StepBadge`, `Working`, `Count` and `RunToast` in `ui/` wrap four of them; the rest are
  used directly. The icons they import resolve to `src/lib/hugeicons.tsx`, not the 80 MB package.
- No free Arc match, so still the studio's own: Listbox, picture swatches (`RadioCard`),
  Toolbar, Separator, Card. FileDrop stays for paste, the chat box for auto-resize.

Endpoint schemas and prices are in `docs/tools-contract.md`.

Deploying: every push to `main` goes live at studio.teddyonfriday.com within a few minutes.
friday checks GitHub once a minute (`deploy/`), runs the tests and the build in its own clone,
and only then replaces the live app. Other branches never deploy. On friday,
`journalctl -u bloom-studio-deploy` shows each attempt; a failing commit is tried once.
