# Recover the source: design

Sub-project 1 of 2. Status: awaiting review. Date: 2026-12-01.

## Intent

The Image Studio exists only as a compiled build. Recover it as TypeScript that
can be edited, so sub-project 2 can connect real models (fal.ai for images,
Claude Haiku 5.5 for text).

- User: one person, on their own Mac. No hosting, login or accounts.
- Success: the recovered app looks and behaves like the current build, including
  the `refine.css` polish, and passes the checks under "Proof".
- Out of scope: API calls, a server, saving work across reloads, new features,
  new design, automated browser tests.

## Reference

The build in the parent folder is the reference and is never edited. SHA-256 at
the start, to be compared again at the end:

| File | SHA-256 starts with |
|---|---|
| `assets/index-CU_cX4qA.js` | `a293b4638216d7d4` |
| `assets/sheet-presentation-BeZYamP0.js` | `6d83cbb7f08f50e3` |
| `assets/index-Bu9BPjb2.css` | `7da2a13c65d7d3e5` |
| `assets/refine.css` | `f59b063b68a9a650` (changes only if the user sets the accent) |
| `index.html` | `066092fb24186ec1` |
| `preview.html` | `8e85c6196b85e8d9` |

Strings, class names, props, data and rules are copied exactly from the build.
Names, types and file boundaries are ours.

## Stack

Vite, React 19.3, TypeScript, Tailwind 4.3, `@base-ui/react` 1.9, lucide-react,
`class-variance-authority`, `tailwind-merge`, `@fontsource-variable/geist`,
Vitest. Versions are pinned by the lockfile. No state library or router: the
build has neither.

Most controls in the build come from a library that identifies itself only as
`ui-sdk`. Its npm name is unknown and will not be guessed, because installing a
guessed name can run a stranger's code. Replacements:

| Control in the build | Replacement |
|---|---|
| Tabs, toolbar, slider, menu, dialog, tooltip, checkbox, radio group, separator, avatar, input | Base UI |
| Segmented controls (ratio, count, pose, framing) | Base UI radio group plus our sliding indicator |
| Single-select lists (history, tools, library grids) | Our `Listbox`: `role="listbox"`, arrow keys, Home/End, `data-selected` |
| File drop (drop, paste, choose file) | Our `FileDrop` on the native file input |
| Phone bottom sheet (`sheet-presentation` chunk) | Base UI dialog with sheet styling at 640px and below, if the reference shows a sheet there; confirmed by looking first |

Where Base UI lacks a behavior listed under "Proof", we write it. We add no other
UI library without asking.

## Layout

```
studio/
  public/            copies of images/, fashion/, favicon.svg, icons.svg
  src/
    main.tsx, App.tsx          root state and three-column layout
    lib/types.ts               Asset, Rights, ToolId, Result, Settings
    lib/data.ts                seed images, assets, tools, scenes, poses, framings
    lib/rights.ts              rights check, first blocked asset, combined credits
    lib/compose.ts             canvas cut-out, campaign and catalog composing
    lib/provider.ts            the five demo methods
    lib/utils.ts               cn
    components/ui/             button, card, input, tabs, segmented, slider,
                               listbox, menu, dialog, checkbox, radio, tooltip,
                               toolbar, avatar, separator, file-drop
    components/                Sidebar, ToolLibrary, AddAssetDialog, CanvasToolbar,
                               ToolWorkspace, PromptBar, SettingsPanel, RightsPanel
    styles/theme.css           Tailwind import and :root / .dark tokens
    styles/refine.css          the polish, selectors adapted to Base UI markup
  docs/
```

Tests sit beside what they test: `rights.test.ts`, `provider.test.ts`.

## Behavior to preserve

**Rights.** Evaluated in this order:

| Asset | Result |
|---|---|
| Model, not generated, no `personConsent` | blocked, "Needs consent" |
| `generated` | allowed, "AI-generated" |
| `own`, confirmed / not | allowed "Your image" / warn "Unconfirmed" |
| `public-domain`, confirmed / not | allowed "Public domain" / warn "Unconfirmed" |
| `licensed`, confirmed and license / otherwise | allowed "Licensed" / warn "Licence missing" |
| `web`, confirmed and license / otherwise | allowed "Permission on file" / blocked "Reference only" |
| Anything else | blocked, "Unknown" |

`warn` is also not allowed to run; the tone only changes the color.

**Provider.** Each method checks rights on all its inputs before doing anything
else and returns `{asset: null, demo: false, message}` if one fails. Otherwise it
returns `{asset, demo: true, message?}`. New assets get `basis: generated`,
combined credits, and `derivedFrom`. Try-on and the sketch tools wait 900 ms.
Pairs other than `ava+slip` and `zara+wrap` return the existing demo message.

**Session.** State is lost on reload. The Pexels list is read from
`image-studio:pexels-avatars:v1` and loading it shows the existing error.

**Inert controls stay inert:** prompt submit, Enhance prompt, the "Brainwave 2.5"
menu, dictation, Variations, Upscale, Remix, Share, Add style, the sidebar search
and toggle, toolbar Download/Undo/Redo. The prompt box still clears on submit and
reference chips still add and remove. Sub-project 2 decides which come alive.

## Styling

Two layers, as today: Tailwind utilities plus unlayered `refine.css`. 92 of its
selectors depend on roles, `data-*` attributes or markup shape. Each is kept if
the recovered markup matches, or adapted, with state attributes mapped to what
Base UI actually emits (checked in the DOM, not assumed). Our own `Listbox` keeps
`data-selected`, so its rules carry over unchanged.

The accent choice stays with the user. If it is set in the reference before the
copy, it carries over; if not, the copy stays neutral with a plain comment, so
the project still has a single `TODO(human)`, in the reference file.

Font files come from the Geist package instead of hashed copies.

## Errors

Same messages as the build. File-drop rejects types outside each kind's accept
list. Canvas read failures show the existing "won't let the studio read the image
pixels" message.

## Proof

1. Vitest: every row of the rights table; every tool refuses a blocked input and
   does so before any delay or drawing; both prebaked try-on pairs succeed; an
   unsupported pair returns the demo message; credits combine without duplicates.
2. `tsc --noEmit` and `vite build` pass.
3. Side by side with the reference at 1440, 1040, 820 and 390px wide: History,
   each of the five tools (empty and finished), the Edit tab, all three Add
   dialogs, the Add reference menu, warning and blocked badges.
4. Behavior by hand: keyboard through tabs, lists, segmented controls, slider,
   menu and dialog (including focus return on close); file choose, drop and
   paste; reduced motion; focus rings; console clean.
5. Reference hashes unchanged.

Differences found are fixed, or listed for the user to accept. Dark mode has no
toggle in the build: tokens are carried over but it is not compared.

## Running it

`npm run dev` in `studio/`. Gui owns the preview server, so pointing Gui at
`studio/` happens only with the user's OK. `studio/` has its own local git
repository; nothing is pushed. `.env*` is ignored by git from the first commit,
ready for sub-project 2.

## Left for sub-project 2

Server and `.env` keys; rights check enforced on the server; fal.ai model choice
per tool; Haiku 5.5 prompt writing; what dress-to-sketch returns, since it
promises a vector and downloads `.svg` but ordinary image models return pixels;
real poses, scenes and art direction; which inert controls come alive.
