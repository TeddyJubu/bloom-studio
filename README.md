# Image Studio

Source recovered from the compiled build in the parent folder.

    npm install
    npm run dev      # development
    npm test         # unit tests
    npm run build    # type check and production build, in dist/

- `src/lib/provider.ts` is the one place tools get their results. It is a demo:
  connect real models here and keep the rights check first in every method.
- `src/lib/rights.ts` decides which images may be used.
- `src/styles/refine.css` is the visual polish; `--studio-accent` sets the accent.
- `node scripts/ref.mjs <name>` prints a function from the compiled build.

Design, plan and comparison are in `docs/`.
