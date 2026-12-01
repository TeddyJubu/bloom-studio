# Image Studio

Source recovered from the compiled build in the parent folder.

    npm install
    npm run dev      # development
    npm test         # unit tests
    npm run build    # type check and production build, in dist/

- `src/lib/provider.ts` is the one place tools get their results. With a
  fal.ai key in Settings it runs real models (`src/lib/fal.ts`), without one it is
  a demo. Keep the rights check first in every method.
- `src/lib/claude.ts` rewrites prompts. `src/lib/pexels.ts` loads stock photos.
- `src/lib/db.ts` keeps added and generated images in IndexedDB. Keys are in
  localStorage, so this is for one person on their own machine, not for hosting.
- `src/lib/rights.ts` decides which images may be used.
- `src/styles/theme.css` holds the design tokens and the `stamp` utility; `refine.css`
  applies them. House rules: monochrome plus terminal green for ✓, 6px corners,
  rings instead of shadows, weight 500 at most, Geist Sans to read and Geist Mono
  (`stamp`) for labels. Status differs by glyph and value, never by hue alone.
- `node scripts/ref.mjs <name>` prints a function from the compiled build.

Design, plan and comparison are in `docs/`.
