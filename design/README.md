# Design

Bloom++'s designs, as Elyx files. `studio/elyx.json` makes the whole repository one Elyx
project, so these designs can place the components in `src/components/` and use the
pictures in `public/` and the fonts the app ships.

- `tokens/`: colour, radius, spacing and type tokens, mirroring `src/styles/theme.css`.
- `components/`: reusable pieces drawn in Elyx: buttons, cards, list rows, badges.
- `blocks/`: larger sections built from components: the sidebar, a tool card grid, the message box.
- `screens/`: one file per screen: Agent, Tools gallery, a tool workspace, History.
- `assets/`: new images and icons made for designs. Existing pictures stay in `public/`.
