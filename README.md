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
- Design system (`src/styles/`): `theme.css` sets the `--pal-*` palette tokens (`light-dark()` pairs: `--pal-background`, `--pal-card`, `--pal-card-secondary`, `--pal-solid-secondary`, `--pal-ink`, `--pal-ink-secondary`, `--pal-muted`, `--pal-line`, `--pal-line-secondary`, `--pal-accent`, `--pal-accent-hover`, `--pal-accent-text`, `--pal-accent-soft`, `--pal-good`, `--pal-bad`, `--pal-warn`, `--pal-info`, `--pal-dock`, `--pal-on-dock`, `--pal-pill`, `--pal-on-pill`, `--pal-glass-edge`, `--pal-glass-shade`, and `--pal-paper` / `--pal-on-paper` / `--pal-paper-check` for the tool-card pictures, which stay light in either theme) and the `stamp` utility; `refine.css` applies base polish; `glass.css` scopes the frosted-glass system to `.studio-shell` (and the phone drawer, `.studio-drawer`) so **every page** (Agent, Tools, History) shares it over a full-page backdrop: `SkyDither` (`.sky-dither`, a WebGL redraw of `/backgrounds/agent-blend.jpg` with a dither lens under the cursor) in dark, `Grainient` (`.studio-backdrop`) in light. Every page uses the glass tokens (`--glass-blur`, `--background`, `--card`, `--muted`, `--border`, `--surface`, `--studio-card`, `--studio-ring`, `--studio-line`, `--studio-fill` remapped with `color-mix()`), `.studio-pane` for the main pane, and blurred `.studio-sidebar` / `.bg-card` surfaces. Dark panes are the card colour at 70% and cards at 76% (light: 78%), so body text keeps ≥4.5:1 over the coral half of the sky and the dither lens, measured at 1440, 1024 and 390 wide in both themes; labels that sit low on a pane (slot captions, the rights panel's) use `--color-charcoal`. Without `backdrop-filter` (`@supports not`), or with `prefers-reduced-transparency: reduce`, the panes turn near-solid or solid. `popups.css` styles what is portaled outside the shell (dialogs, menus, the drawer's sidebar, toasts) with its own tokens: `--popup-glass`, `--popup-shade`, `--popup-blur`, `--drawer-glass`, solid under reduced transparency; the Agent's skip link borrows them. Phones (under 768px): a bottom tab bar (`TabBar.tsx`, `.studio-tabbar` in `glass.css`: Agent / Tools / History, 56px plus the home-indicator inset, popup glass, the current page a `--pal-pill` pill with `aria-current="page"`) switches pages and hides while the Agent's message box has focus, when the status capsule and offline notice step aside too; the shell keeps its bottom clear of it. The phone drawer (`Drawer` in `ui/dialog.tsx`, Base UI Drawer) holds the library, the History search and list, and settings, opens from the Library button, closes on any page change, and can be swiped left to close (it follows `--drawer-swipe-movement-x`). On touch screens (`pointer: coarse`) every control is at least 44px: icon buttons grow in `ui/button.tsx`, the rest through `--control-height-sm` / `-md` and the coarse-pointer block in `glass.css`. On touch screens, with reduced data or data saver (`src/lib/lite.ts`), Grainient holds still and SkyDither draws at 1x and ignores fingers; both, and the Agent's avatar, load after the first paint.
  House rules: rings (`--studio-ring` / `--studio-card`) instead of heavy shadows, a `2px solid var(--pal-accent)` (`--studio-accent`) focus outline on every control, `<summary>`, focusable `[tabindex]` and text field (on the field, on the shell around a search or key field, or on the whole message box), weight 500 at most, sentence case for copy and headings, Instrument Sans (`--font-sans`) for body, Funnel Sans (`--font-display`) for headings, and Geist Mono (`--font-geist-mono` / `stamp`) for uppercase labels. What is active or selected uses the pill colour (`--pal-pill`): the active nav item and tab are a pill, a selected picture gets a pill-coloured ring (`--studio-selected-image`), and a selected library thumbnail a check too, so neither looks like focus. Status uses dots (`.agent-dot`: `--pal-good` online, `--pal-warn` checking, `--pal-accent` offline), split capsules (`.agent-capsule`), notices with their action inside (`.agent-notice`), and glyph + value badges (`.tone`), never hue alone. Radius tokens (`:root` in `theme.css`): `--radius-nav` (6px tags and small tiles), `--radius-control` (14px controls), `--radius-cards` / `--radius-panel` (20px cards and panes), `--radius-surface` (24px: light-theme cards, `.studio-pane` and the message box), `--radius-pills` (pills); Tailwind's `rounded-*` steps (`--radius-sm` to `--radius-2xl`) are the same sizes.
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
