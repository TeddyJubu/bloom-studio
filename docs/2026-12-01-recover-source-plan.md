# Recover the source: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The compiled Image Studio as editable TypeScript in `studio/`, matching the build in looks and behavior.

**Architecture:** Pure logic (rights, data, compose, provider) first, with tests. Then small UI wrappers over Base UI, then the app components transcribed from the build's readable JSX, then the polish layer and a side-by-side comparison.

**Tech Stack:** Vite 8.4, React 19.3, TypeScript 7, Tailwind 4.3, @base-ui/react 1.9, lucide-react 1.84, class-variance-authority 0.7, tailwind-merge 3.7, @fontsource-variable/geist 5.3, Vitest 5.1.

**Spec:** `docs/2026-12-01-recover-source-design.md`

## Global Constraints

- The parent folder's build is the reference and is never edited. Its six hashes are in the spec.
- Copy, class names, data and rules are copied exactly. British spelling ("Licence", "colour") stays.
- No package beyond the Tech Stack list and its React/Vite/TypeScript typings without asking. Never install a guessed `ui-sdk` package.
- Inert controls stay inert. No API calls, server or new features.
- No `TODO(human)` in `studio/`. The one in the reference's `refine.css` stays the only one.
- Commits are local, in `studio/` only, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nothing is pushed.
- Gui owns the preview server: do not start or repoint it without the user's OK.

## Findings that refine the spec

- **No phone sheet.** The sheet opens only when a popup is given `presentation: auto|sheet`; the app never passes it. Nothing to build.
- **Lists:** one tab stop; arrows move focus **and** select, wrap at the ends, Home/End jump. History and Tools use Up/Down; library grids use Left/Right. The build's type-to-find and Page Up/Down are left out of these short lists; recorded in `docs/comparison.md`.
- **Tabs:** Base UI marks the active tab `data-active`, the build `data-selected`. Our Tab wrapper uses `data-active:` classes and `refine.css` changes to match. Base UI radios, checkboxes, menu items and slider thumbs already emit the attribute names `refine.css` uses.
- **Radios and checkboxes** are native `<button>`s in the build. Use Base UI's `nativeButton` with `render={<button type="button" />}`, or the segmented labels lose their centering.
- **Text input** already is Base UI in the build.

## Review Focus

1. A dropped file of the wrong type (a PDF, or `.svg` for a dress whose browser type is empty): nothing is added. Task 4, `accepts` tests.
2. A `.svg` sketch whose type is missing (some systems send `""`): still accepted by extension. Task 4.
3. Malformed or non-list `image-studio:pexels-avatars:v1` in localStorage: the app starts with no Pexels models and does not crash. (The build crashes on valid JSON that isn't a list; a one-line guard.) Task 1.
4. Switching tools while one is running: the result lands on the tool that ran, and the button stays disabled until done. Task 7, manual check.
5. Switching the source type after ticking the confirm box: the box clears, so a claim about one license never carries to another. Task 6, manual check.

## How transcription steps work

The build's JSX is readable once printed, so components are transcribed from it rather than copied into this plan, where a copying slip would become a second, wrong source. Print any of them with `node scripts/ref.mjs <name> [chars]`, e.g. `node scripts/ref.mjs Fv 3000`.

Rules: `(0,Z.jsx)(X,{...,children})` is `<X ...>children</X>`; `(0,v.useState)` is `useState`; `$` is `cn`; `!0`/`!1` are `true`/`false`; template literals without `${}` become plain strings; class names and text are copied character for character; single-letter props get the names below.

| Build | Ours | Build | Ours |
|---|---|---|---|
| `S6` | `App` | `Fv` | `Sidebar` |
| `Pv` | `HistoryList` (in Sidebar) | `n6` | `ToolLibrary` |
| `e6`, `t6` | `AssetGrid`, `PexelsSection` (in ToolLibrary) | `Z3` | `AddAssetDialog` |
| `g1`, `h1`, `p1` | `CanvasToolbar`, `ToolButton`, `TOOLS_BAR` | `m4` | `ToolWorkspace` |
| `p4`, `d4`, `f4` | `InputCard`, `OptionGroup`, `ScenePicker` (in ToolWorkspace) | `I0` | `PromptBar` |
| `$2`, `Q2` | `SettingsPanel`, `Section` | `Wv`, `Uv`, `Hv` | `RightsPanel`, `AssetRights`, `Row` |
| `w_`, `C_` | `Button`, `buttonVariants` | `L0` | `Card` |
| `uv` | `Separator` | `Jy` | `Input` |
| `sv`, `cv` | `Listbox`, `ListboxItem` | `Ov`,`Mv`,`Nv`,`jv` | `Tabs`,`TabsList`,`Tab`,`TabPanel` |
| `Yy`,`Xy`,`Zy` | `Segmented` (indicator built in: drop `Xy`), `SegmentedItem` | `oy`,`cy` bare | `RadioGroup`, `RadioCard` |
| `q2` | `Slider` | `yy`,`by`,`xy` | `Avatar`,`AvatarFallback`,`AvatarGroup` |
| `_0`,`v0`,`N0`,`P0`,`T0` | `Menu`,`MenuTrigger`,`MenuContent`,`MenuItem` (`T0` becomes its child) | `k3`,`A3`,`I3`+`L3`,`R3`,`z3`,`F3` | `Dialog`,`DialogTrigger`,`DialogContent`,`DialogTitle`,`DialogDescription`,`DialogClose` |
| `p3` | `Checkbox` | `U3`,`q3` | `RadioGroup`, `RadioDot` |
| `V4`,`K4`,`U4` | `FileDrop` | `Iv`,`Lv`,`Rv` | `checkRights`,`firstBlocked`,`combineCredits` |
| `I1` | native `<textarea>` | `y6` | `provider` |

Icons (build variable: Lucide component): F ArrowLeft, ee ArrowRight, te ArrowUp, re Atom, ae BookmarkPlus, oe Brush, ce Camera, le Check, B ChevronDown, de Dices, pe Download, he Eraser, _e Expand, ye ExternalLink, xe Hand, Ce ImagePlus, Te ImageUp, De Info, ke Layers2, je LoaderCircle, Ne LockOpen, Fe Lock, Le Mic, ze Mountain, Ve MousePointer2, Ue Palette, Ge PanelLeft, qe PenTool, Ye Plus, Ze Scaling, $e Search, tt ShieldCheck, rt ShieldAlert (named `shield-exclamation-point` in the build), at Shirt, st Sparkles, lt UserRound, dt WandSparkles, pt X, ht Zap. If an export is missing in lucide-react, run `node scripts/ref.mjs <variable>` and match its path data; do not substitute a lookalike.

---

### Task 1: Project, data and rights

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `scripts/ref.mjs`, `public/*`, `src/lib/{types,data,rights,utils,pexels}.ts`. Test: `src/lib/rights.test.ts`, `src/lib/pexels.test.ts`.

**Interfaces produced:** types below; `checkRights(a: Asset): RightsCheck`; `firstBlocked(list: Asset[]): {asset, check} | null`; `combineCredits(list: Asset[]): string | undefined`; `readPexels(): Asset[]`; `loadPexels(): Promise<Asset[]>`; `cn(...)`; data constants `HISTORY, RATIOS, STYLES, DEFAULT_SETTINGS, LIBRARY, TOOLS, TOOL_INPUTS, SCENES, POSES, FRAMINGS, DEFAULT_SHOT, DEMO, RUN_LABEL, NOTE_PLACEHOLDER`.

- [ ] **Step 1: Scaffold**

`package.json`:
```json
{ "name": "image-studio", "private": true, "type": "module",
  "scripts": { "dev": "vite", "build": "tsc --noEmit && vite build", "test": "vitest run" } }
```
```bash
npm i react@19.3.1 react-dom@19.3.1 @base-ui/react@1.9.0 lucide-react@1.84.0 class-variance-authority@0.7.1 tailwind-merge@3.7.1 @fontsource-variable/geist@5.3.0
npm i -D vite@8.4.0 @vitejs/plugin-react@6.3.0 typescript@7.0.2 vitest@5.1.2 tailwindcss@4.3.5 @tailwindcss/vite@4.3.5 @types/react @types/react-dom
mkdir -p public scripts src/lib src/components/ui src/styles
cp -R ../images ../fashion ../favicon.svg ../icons.svg public/
```
`vite.config.ts`:
```ts
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
export default defineConfig({ base: "./", plugins: [react(), tailwindcss()], resolve: { alias: { "@": "/src" } } })
```
`tsconfig.json`:
```json
{ "compilerOptions": { "target": "ES2023", "lib": ["ES2023", "DOM", "DOM.Iterable"], "module": "ESNext",
  "moduleResolution": "bundler", "jsx": "react-jsx", "strict": true, "noUnusedLocals": true, "skipLibCheck": true,
  "noEmit": true, "types": ["vite/client"], "paths": { "@/*": ["./src/*"] } }, "include": ["src"] }
```
`index.html`: the reference's, with one `<script type="module" src="/src/main.tsx">` and no stylesheet links.
`scripts/ref.mjs`:
```js
// Print a function or variable from the compiled reference build.
import { readFileSync, readdirSync } from "node:fs"
const dir = new URL("../../assets/", import.meta.url)
const src = readFileSync(new URL(readdirSync(dir).find((f) => /^index-.*\.js$/.test(f)), dir), "utf8")
const [name, chars = "1500"] = process.argv.slice(2)
const esc = name.replace(/[$]/g, "\\$&")
// App code is the last stretch of the bundle; React uses the same short names earlier.
for (const from of [460000, 220000, 0]) {
  const m = new RegExp(`function ${esc}\\(|[,; ]${esc}=`).exec(src.slice(from))
  if (m) { console.log(src.slice(from + m.index, from + m.index + Number(chars))); process.exit() }
}
process.exitCode = 1
```

- [ ] **Step 2: Types and data**

`src/lib/types.ts`:
```ts
export type Kind = "dress" | "model" | "sketch" | "look"
export type Basis = "own" | "licensed" | "public-domain" | "web" | "generated"
export type Tone = "ok" | "warn" | "blocked"
export type ToolId = "try-on" | "campaign" | "catalog" | "dress-to-sketch" | "sketch-to-dress"
export interface Rights { basis: Basis; confirmed: boolean; credit?: string; license?: string; sourceUrl?: string; personConsent?: boolean }
export interface Asset { id: string; kind: Kind; name: string; src: string; rights: Rights; aiGenerated: boolean
  derivedFrom?: string[]; demoKey?: string; note?: string; collection?: string }
export interface RightsCheck { allowed: boolean; label: string; tone: Tone; reason?: string }
export interface ToolResult { asset: Asset | null; demo: boolean; message?: string }
export interface Shot { scene: string; pose: string; framing: string }
export interface HistoryItem { id: string; prompt: string; src: string; ratio: string; createdAt: string }
export interface Settings { ratio: string; style: string; count: number; strength: number; seed: string }
export interface Scene { id: string; name: string; sky: [string, string]; ground: [string, string]; horizon: number }
export interface Subject { x: number; y: number; w: number; h: number }
```
`src/lib/utils.ts`:
```ts
import { twMerge, type ClassNameValue } from "tailwind-merge"
export const cn = (...c: ClassNameValue[]) => twMerge(...c)
```
`src/lib/data.ts`: copy values from `node scripts/ref.mjs J2 1400` (HISTORY), `Y2` (RATIOS), `X2`, `Z2`, `e4`+`t4 1400` (LIBRARY), `n4 700` (TOOLS), `r4` (TOOL_INPUTS), `i4 600` (SCENES), `a4`, `o4`, `s4`, `c4 400` (DEMO), `l4`, `u4`; annotate with the types above and `as const` nowhere.

- [ ] **Step 3: Failing tests**

`src/lib/rights.test.ts`:
```ts
import { describe, expect, it } from "vitest"
import { checkRights, combineCredits, firstBlocked } from "./rights"
import type { Asset, Rights } from "./types"
const make = (rights: Partial<Rights>, kind: Asset["kind"] = "dress"): Asset =>
  ({ id: "x", kind, name: "X", src: "", aiGenerated: false, rights: { basis: "own", confirmed: false, ...rights } })
describe("checkRights", () => {
  it.each<[string, Asset, boolean, string, string]>([
    ["generated", make({ basis: "generated" }), true, "AI-generated", "ok"],
    ["own confirmed", make({ confirmed: true }), true, "Your image", "ok"],
    ["own", make({}), false, "Unconfirmed", "warn"],
    ["pd confirmed", make({ basis: "public-domain", confirmed: true }), true, "Public domain", "ok"],
    ["pd", make({ basis: "public-domain" }), false, "Unconfirmed", "warn"],
    ["licensed", make({ basis: "licensed", confirmed: true, license: "Stock" }), true, "Licensed", "ok"],
    ["licensed no license", make({ basis: "licensed", confirmed: true }), false, "Licence missing", "warn"],
    ["licensed unconfirmed", make({ basis: "licensed", license: "Stock" }), false, "Licence missing", "warn"],
    ["web", make({ basis: "web", confirmed: true, license: "Email" }), true, "Permission on file", "ok"],
    ["web no license", make({ basis: "web", confirmed: true }), false, "Reference only", "blocked"],
    ["web unconfirmed", make({ basis: "web", license: "Email" }), false, "Reference only", "blocked"],
    ["unknown", make({ basis: "nope" as never, confirmed: true }), false, "Unknown", "blocked"],
    ["model no consent", make({ confirmed: true }, "model"), false, "Needs consent", "blocked"],
    ["model consent", make({ confirmed: true, personConsent: true }, "model"), true, "Your image", "ok"],
    ["model consent, unconfirmed", make({ personConsent: true }, "model"), false, "Unconfirmed", "warn"],
    ["generated model", make({ basis: "generated" }, "model"), true, "AI-generated", "ok"],
  ])("%s", (_n, a, allowed, label, tone) => expect(checkRights(a)).toMatchObject({ allowed, label, tone }))
})
it("finds the first blocked asset", () => {
  const bad = make({})
  expect(firstBlocked([make({ confirmed: true }), bad])?.asset).toBe(bad)
  expect(firstBlocked([make({ confirmed: true })])).toBeNull()
})
it("combines credits without duplicates", () => {
  expect(combineCredits([make({ credit: "A" }), make({ credit: "B" }), make({ credit: "A" })])).toBe("A, B")
  expect(combineCredits([make({})])).toBeUndefined()
})
```
`src/lib/pexels.test.ts`:
```ts
import { afterEach, expect, it, vi } from "vitest"
import { readPexels } from "./pexels"
afterEach(() => vi.unstubAllGlobals())
it.each([[null, 0], ["{", 0], ['{"a":1}', 0], ['[{"id":"p1"}]', 1]])("reads %s", (stored, n) => {
  vi.stubGlobal("localStorage", { getItem: () => stored })
  expect(readPexels()).toHaveLength(n)
})
```

- [ ] **Step 4:** `npm test`. Expected: FAIL, cannot resolve `./rights` and `./pexels`.

- [ ] **Step 5: Implement**

`src/lib/rights.ts`:
```ts
import type { Asset, RightsCheck } from "./types"
const ok = (label: string): RightsCheck => ({ allowed: true, label, tone: "ok" })
const no = (label: string, tone: "warn" | "blocked", reason: string): RightsCheck => ({ allowed: false, label, tone, reason })

export function checkRights({ rights, kind }: Asset): RightsCheck {
  if (kind === "model" && rights.basis !== "generated" && !rights.personConsent)
    return no("Needs consent", "blocked", "Photos of real people need their consent before they're used for try-on.")
  switch (rights.basis) {
    case "generated": return ok("AI-generated")
    case "own": return rights.confirmed ? ok("Your image") : no("Unconfirmed", "warn", "Confirm that you own this image.")
    case "public-domain": return rights.confirmed ? ok("Public domain") : no("Unconfirmed", "warn", "Confirm the image is public domain or CC0.")
    case "licensed": return rights.confirmed && rights.license ? ok("Licensed") : no("Licence missing", "warn", "Add the licence and confirm it allows new work.")
    case "web": return rights.confirmed && rights.license ? ok("Permission on file")
      : no("Reference only", "blocked", "Most images online are copyrighted. Get the owner's permission (and note it) or use a licensed image before making a sketch or try-on from it.")
    default: return no("Unknown", "blocked", "Unknown source.")
  }
}
export function firstBlocked(assets: Asset[]) {
  for (const asset of assets) { const check = checkRights(asset); if (!check.allowed) return { asset, check } }
  return null
}
export function combineCredits(assets: Asset[]) {
  const credits = assets.map((a) => a.rights.credit).filter(Boolean)
  return credits.length ? [...new Set(credits)].join(", ") : undefined
}
```
`src/lib/pexels.ts`:
```ts
import type { Asset } from "./types"
export function readPexels(): Asset[] {
  try { const v = JSON.parse(localStorage.getItem("image-studio:pexels-avatars:v1") ?? "[]"); return Array.isArray(v) ? v : [] }
  catch { return [] }
}
export async function loadPexels(): Promise<Asset[]> {
  throw Error("Add VITE_PEXELS_API_KEY to .env.local to load the Pexels models.")
}
```

- [ ] **Step 6:** `npm test`. Expected: PASS, 22 tests.
- [ ] **Step 7:** `git add -A && git commit -m "feat: scaffold, sample data and rights rules"`

---

### Task 2: Provider and compose

**Files:** Create `src/lib/compose.ts`, `src/lib/provider.ts`. Test: `src/lib/provider.test.ts`.

**Interfaces.** Consumes Task 1. Produces `composeCampaign(src: string, sceneId: string): Promise<string>`, `composeCatalog(src: string, subject: Subject, framingId: string): Promise<string>`, `class PixelsBlocked extends Error`, and `provider.{tryOn(dress, model), dressToSketch(dress), sketchToDress(sketch, note), campaign(dress, shot, note), catalogShot(dress, model, shot)}`, each `Promise<ToolResult>`.

- [ ] **Step 1: Failing test**
```ts
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { LIBRARY, DEFAULT_SHOT } from "./data"
import type { Asset } from "./types"
vi.mock("./compose", () => ({ composeCampaign: vi.fn(async () => "data:c"), composeCatalog: vi.fn(async () => "data:k"), PixelsBlocked: class extends Error {} }))
import { composeCampaign, composeCatalog } from "./compose"
import { provider } from "./provider"
const get = (id: string) => LIBRARY.find((a) => a.id === id)!
const bad = (kind: Asset["kind"]): Asset => ({ ...get("dress-slip"), kind, name: "Bad", rights: { basis: "web", confirmed: false } })
beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })
const run = async <T>(p: Promise<T>) => { await vi.runAllTimersAsync(); return p }
it.each([
  ["try-on", () => provider.tryOn(bad("dress"), get("model-ava"))],
  ["try-on, second input", () => provider.tryOn(get("dress-slip"), bad("model"))],
  ["to sketch", () => provider.dressToSketch(bad("dress"))],
  ["to dress", () => provider.sketchToDress(bad("sketch"), "")],
  ["campaign", () => provider.campaign(bad("dress"), DEFAULT_SHOT, "")],
  ["catalog", () => provider.catalogShot(get("dress-slip"), bad("model"), DEFAULT_SHOT)],
])("%s refuses a blocked input before any delay or drawing", async (_n, call) => {
  const r = await call() // resolves without advancing timers
  expect(r).toMatchObject({ asset: null, demo: false })
  expect(r.message).toMatch(/^Bad: /)
  expect(vi.getTimerCount()).toBe(0)
  expect(composeCampaign).not.toHaveBeenCalled()
  expect(composeCatalog).not.toHaveBeenCalled()
})
it.each([["dress-slip", "model-ava", "fashion/tryon-ava-slip.png"], ["dress-wrap", "model-zara", "fashion/tryon-zara-wrap.png"]])("try-on %s on %s", async (d, m, src) => {
  const r = await run(provider.tryOn(get(d), get(m)))
  expect(r).toMatchObject({ demo: true, asset: { kind: "look", src, aiGenerated: true, derivedFrom: [d, m], rights: { basis: "generated", confirmed: true } } })
})
it("explains an unsupported pair", async () => {
  expect(await run(provider.tryOn(get("dress-slip"), get("model-mei")))).toEqual({ asset: null, demo: true,
    message: "Demo mode only has results for the built-in samples. Connect a try-on model to run this on your own images." })
})
it("names a rendered dress from its note and keeps its credit", async () => {
  const r = await run(provider.sketchToDress(get("sketch-wrap"), "  lavender linen "))
  expect(r.asset).toMatchObject({ name: "lavender linen", kind: "dress", demoKey: "wrap", rights: { credit: "Studio sketchbook" } })
})
it("campaign keeps the note and says the demo ignores it", async () => {
  const r = await run(provider.campaign(get("dress-slip"), DEFAULT_SHOT, "warm"))
  expect(r.asset?.note).toBe("warm")
  expect(r.message).toBe("Demo scenes are drawn, so art direction notes need a connected scene model.")
})
it("turns a drawing failure into a message", async () => {
  vi.mocked(composeCampaign).mockRejectedValueOnce(Error("boom"))
  expect(await run(provider.campaign(get("dress-slip"), DEFAULT_SHOT, ""))).toEqual({ asset: null, demo: true, message: "Couldn't compose the image: boom" })
})
```
- [ ] **Step 2:** `npm test`. Expected: FAIL, cannot resolve `./provider`.
- [ ] **Step 3: Implement**

`src/lib/compose.ts`: transcribe `o6` (PixelsBlocked), `s6`, `c6`, `l6`, `u6`, `d6`, `f6` (composeCampaign), `p6` (composeCatalog) from `node scripts/ref.mjs o6 4600`. Keep every constant. Their local names: `loadImage`, `makeCanvas`, `toPng`, `cornerColor`, `cutOut`.

`src/lib/provider.ts`:
```ts
import { composeCampaign, composeCatalog, PixelsBlocked } from "./compose"
import { DEMO, FRAMINGS, POSES, SCENES } from "./data"
import { combineCredits, firstBlocked } from "./rights"
import type { Asset, Kind, Shot, ToolResult } from "./types"

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const refuse = (inputs: Asset[]): ToolResult | null => {
  const hit = firstBlocked(inputs)
  return hit && { asset: null, demo: false, message: `${hit.asset.name}: ${hit.check.reason}` }
}
const needsModel = (what: string): ToolResult => ({ asset: null, demo: true,
  message: `Demo mode only has results for the built-in samples. Connect a ${what} to run this on your own images.` })
const made = (kind: Kind, name: string, src: string, from: Asset[], demoKey?: string): Asset => ({
  id: crypto.randomUUID(), kind, name, src, rights: { basis: "generated", confirmed: true, credit: combineCredits(from) },
  aiGenerated: true, derivedFrom: from.map((a) => a.id), demoKey })
async function drawn(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try { return await fn() } catch (e) {
    return { asset: null, demo: true, message: e instanceof PixelsBlocked ? e.message : `Couldn't compose the image: ${(e as Error).message}` }
  }
}

// Rights are checked first in every method. Keep that when replacing a body.
export const provider = {
  async tryOn(dress: Asset, model: Asset): Promise<ToolResult> {
    const no = refuse([dress, model]); if (no) return no
    await wait(900)
    const src = DEMO.tryOn[`${model.demoKey}+${dress.demoKey}`]
    return src ? { asset: made("look", `${model.name} in ${dress.name}`, src, [dress, model]), demo: true } : needsModel("try-on model")
  },
  async dressToSketch(dress: Asset): Promise<ToolResult> {
    const no = refuse([dress]); if (no) return no
    await wait(900)
    const src = dress.demoKey ? DEMO.sketch[dress.demoKey] : undefined
    return src ? { asset: made("sketch", `${dress.name} flat`, src, [dress], dress.demoKey), demo: true } : needsModel("vector model such as Arrow")
  },
  async sketchToDress(sketch: Asset, note: string): Promise<ToolResult> {
    const no = refuse([sketch]); if (no) return no
    await wait(900)
    const src = sketch.demoKey ? DEMO.dress[sketch.demoKey] : undefined
    return src ? { asset: made("dress", note.trim() ? note.trim().slice(0, 32) : `${sketch.name} render`, src, [sketch], sketch.demoKey), demo: true } : needsModel("render model")
  },
  async campaign(dress: Asset, shot: Shot, note: string): Promise<ToolResult> {
    const no = refuse([dress]); if (no) return no
    const scene = SCENES.find((s) => s.id === shot.scene)!
    return drawn(async () => {
      const asset = made("look", `${dress.name} · ${scene.name}`, await composeCampaign(dress.src, shot.scene), [dress])
      asset.note = note.trim() || undefined
      return { asset, demo: true, message: note.trim() ? "Demo scenes are drawn, so art direction notes need a connected scene model." : undefined }
    })
  },
  async catalogShot(dress: Asset, model: Asset, shot: Shot): Promise<ToolResult> {
    const no = refuse([dress, model]); if (no) return no
    const key = `${model.demoKey}+${dress.demoKey}`, src = DEMO.tryOn[key], subject = DEMO.subject[key]
    if (!src || !subject) return needsModel("try-on model")
    const framing = FRAMINGS.find((f) => f.id === shot.framing)!, pose = POSES.find((p) => p.id === shot.pose)!
    return drawn(async () => ({
      asset: made("look", `${model.name} in ${dress.name} · ${framing.name}`, await composeCatalog(src, subject, shot.framing), [dress, model]), demo: true,
      message: shot.pose === "front" ? undefined : `Demo keeps the original front pose. A connected try-on model renders “${pose.name}”.` }))
  },
}
```
`DEMO` in `data.ts` is typed `{ tryOn: Record<string, string | undefined>; subject: Record<string, Subject | undefined>; sketch: Record<string, string | undefined>; dress: Record<string, string | undefined> }`.

- [ ] **Step 4:** `npm test && npx tsc --noEmit`. Expected: PASS, 34 tests, no type errors.
- [ ] **Step 5:** `git add -A && git commit -m "feat: demo provider and canvas composing"`

---

### Task 3: Theme and simple wrappers

**Files:** Create `src/styles/theme.css`, `src/main.tsx`, `src/App.tsx` (temporary: one Button in a Card), `src/components/ui/{button,card,separator,input,avatar,tabs,slider,checkbox,radio,segmented,tooltip,menu,dialog,toolbar}.tsx`.

**Interfaces produced:** the names in the mapping table. `Tabs`, `RadioGroup`, `Segmented` take `value`, `onValueChange(v: string)`. `Slider` takes `thumbLabel` and `onValueChange(v: number)`. `Menu` items take `onClick`.

- [ ] **Step 1: theme.css.** `@import "tailwindcss"; @import "@fontsource-variable/geist"; @custom-variant dark (&:is(.dark *));` then the `:root` and `.dark` blocks copied exactly from `../assets/index-Bu9BPjb2.css`, then:
```css
@theme inline {
  --font-sans: "Geist Variable", sans-serif;
  --radius-sm: calc(var(--radius) * .6); --radius-md: calc(var(--radius) * .8); --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4); --radius-2xl: calc(var(--radius) * 1.8);
  --color-background: var(--background); --color-foreground: var(--foreground);
  --color-card: var(--card); --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover); --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary); --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary); --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted); --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent); --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive); --color-border: var(--border); --color-input: var(--input); --color-ring: var(--ring);
}
@custom-variant data-horizontal (&[data-orientation="horizontal"]);
@custom-variant data-vertical (&[data-orientation="vertical"]);
@layer base { * { @apply border-border outline-ring/50; } body { @apply bg-background text-foreground; } html { @apply font-sans; } }
```
Check the radius multipliers and base rules against `grep -oE '\.rounded-(sm|md|lg|xl|2xl)\{[^}]*\}' ../assets/index-Bu9BPjb2.css` and use the build's values where they differ.

- [ ] **Step 2: `segmented.tsx`** (the one wrapper with logic):
```tsx
import { useLayoutEffect, useRef, type ComponentProps } from "react"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup as Base } from "@base-ui/react/radio-group"
import { cn } from "@/lib/utils"

const indicator = cn("absolute -z-10 rounded-md bg-background shadow-sm transition-all duration-200", "motion-reduce:transition-none")

type Props = Omit<ComponentProps<typeof Base>, "onValueChange" | "value"> & { value: string; onValueChange: (v: string) => void }
export function Segmented({ className, children, value, onValueChange, ...props }: Props) {
  const root = useRef<HTMLDivElement>(null), bar = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const place = () => {
      const on = root.current?.querySelector<HTMLElement>('[role="radio"][data-checked]'), b = bar.current
      if (!on || !b) return
      Object.assign(b.style, { left: `${on.offsetLeft}px`, top: `${on.offsetTop}px`, width: `${on.offsetWidth}px`, height: `${on.offsetHeight}px` })
    }
    place()
    const ro = new ResizeObserver(place)
    if (root.current) ro.observe(root.current)
    return () => ro.disconnect()
  }, [value])
  return (
    <Base ref={root} value={value} onValueChange={(v) => onValueChange(String(v))}
      className={cn("relative isolate grid auto-cols-fr grid-flow-col rounded-lg bg-muted p-[3px]", className)} {...props}>
      <span ref={bar} aria-hidden className={indicator} />
      {children}
    </Base>
  )
}
export function SegmentedItem({ className, ...props }: ComponentProps<typeof Radio.Root>) {
  return <Radio.Root nativeButton render={<button type="button" />} className={cn(
    "h-7 rounded-md text-xs font-medium text-muted-foreground outline-none transition-colors",
    "hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:text-foreground", className as string)} {...props} />
}
```
- [ ] **Step 3: The other wrappers.** Each is its build counterpart's class string on the Base UI part, `data-slot` kept. Sources: `ref w_` (and `ref C_ 3600` for variants, via `cva`), `L0`, `uv`, `Jy`, `yy` (then `by`, `xy`), `Mv`/`Nv` (replace `data-selected:` with `data-active:`; add `activateOnFocus` to the list), `q2`, `p3`, `q3`, `N0`, `P0`, `I3`+`L3`+`R3`+`z3`, `f1`. Shapes that differ from the build:
```tsx
// slider
<Slider.Root className={cn("w-full", className)} onValueChange={(v) => onValueChange(v as number)} {...props}>
  <Slider.Control className="flex h-8 items-center"><Slider.Track className="relative h-1.5 w-full rounded-full bg-muted">
    <Slider.Indicator className="absolute h-full rounded-full bg-primary" /><Slider.Thumb getAriaLabel={() => thumbLabel} className={THUMB} />
  </Slider.Track></Slider.Control>
</Slider.Root>
// menu content
<Menu.Portal><Menu.Positioner side={side} align={align} sideOffset={sideOffset}><Menu.Popup className={POPUP}>{children}</Menu.Popup></Menu.Positioner></Menu.Portal>
// dialog content (backdrop included)
<Dialog.Portal><Dialog.Backdrop className={BACKDROP} /><Dialog.Popup className={POPUP}>{children}</Dialog.Popup></Dialog.Portal>
// toolbar button with tooltip
<Tooltip.Root><Tooltip.Trigger render={<Toolbar.Button aria-label={label} className={M1} {...props} />}>{children}</Tooltip.Trigger>
  <Tooltip.Portal><Tooltip.Positioner sideOffset={6}><Tooltip.Popup className={TIP}>{label}</Tooltip.Popup></Tooltip.Positioner></Tooltip.Portal></Tooltip.Root>
```
`Checkbox` and `RadioDot` use `nativeButton render={<button type="button" />}`.
- [ ] **Step 4:** `npm run build`. Expected: exit 0.
- [ ] **Step 5:** `git add -A && git commit -m "feat: theme and UI wrappers"`

---

### Task 4: Listbox and FileDrop

**Files:** Create `src/components/ui/listbox.tsx`, `src/components/ui/file-drop.tsx`, `src/lib/keys.ts`, `src/lib/accepts.ts`. Test: `src/lib/keys.test.ts`, `src/lib/accepts.test.ts`.

**Interfaces produced:** `<Listbox value onValueChange orientation? aria-label className>`, `<ListboxItem value className>` (the build's `label` prop only fed type-to-find: drop it); `<FileDrop accept file onFile className>{(open) => ReactNode}</FileDrop>`; `nextIndex(key, index, count, orientation): number | null`; `accepts(file: {name, type}, accept: string[]): boolean`.

- [ ] **Step 1: Failing tests**
```ts
// keys.test.ts
import { expect, it } from "vitest"
import { nextIndex } from "./keys"
it.each<[string, number, number, "vertical" | "horizontal", number | null]>([
  ["ArrowDown", 0, 5, "vertical", 1], ["ArrowUp", 0, 5, "vertical", 4], ["ArrowDown", 4, 5, "vertical", 0],
  ["ArrowRight", 1, 3, "horizontal", 2], ["ArrowLeft", 0, 3, "horizontal", 2], ["Home", 3, 5, "vertical", 0], ["End", 0, 5, "vertical", 4],
  ["ArrowRight", 0, 5, "vertical", null], ["ArrowDown", 0, 3, "horizontal", null], ["a", 0, 5, "vertical", null], ["End", 0, 0, "vertical", null],
])("%s at %i of %i, %s", (k, i, n, o, want) => expect(nextIndex(k, i, n, o)).toBe(want))
// accepts.test.ts
import { expect, it } from "vitest"
import { accepts } from "./accepts"
const f = (name: string, type: string) => ({ name, type })
it.each([
  [f("a.png", "image/png"), ["image/*"], true], [f("a.pdf", "application/pdf"), ["image/*"], false],
  [f("flat.SVG", ""), ["image/*", ".svg"], true], [f("flat.svg", ""), ["image/*"], false],
  [f("a.png", "imagex/png"), ["image/*"], false], [f("notes", ""), ["image/*", ".svg"], false],
])("%o with %o", (file, accept, want) => expect(accepts(file, accept)).toBe(want))
```
- [ ] **Step 2:** `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement**
```ts
// keys.ts
export function nextIndex(key: string, index: number, count: number, orientation: "vertical" | "horizontal"): number | null {
  if (!count) return null
  if (key === "Home") return 0
  if (key === "End") return count - 1
  const [back, forward] = orientation === "vertical" ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"]
  return key === back ? (index - 1 + count) % count : key === forward ? (index + 1) % count : null
}
// accepts.ts
export function accepts(file: { name: string; type: string }, accept: string[]) {
  return accept.some((a) => a.startsWith(".") ? file.name.toLowerCase().endsWith(a)
    : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a)
}
```
`listbox.tsx`:
```tsx
import { createContext, useContext, type ComponentProps, type KeyboardEvent } from "react"
import { nextIndex } from "@/lib/keys"
import { cn } from "@/lib/utils"

const Ctx = createContext<{ value?: string; choose: (v: string) => void }>({ choose: () => {} })
type Props = Omit<ComponentProps<"div">, "onChange"> & { value?: string; onValueChange: (v: string) => void; orientation?: "vertical" | "horizontal" }

export function Listbox({ value, onValueChange, orientation = "vertical", className, ...props }: Props) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')]
    const next = nextIndex(e.key, items.indexOf(document.activeElement as HTMLElement), items.length, orientation)
    if (next === null) return
    e.preventDefault()
    items[next].focus()
    onValueChange(items[next].dataset.value!)
  }
  return <Ctx.Provider value={{ value, choose: onValueChange }}>
    <div role="listbox" aria-orientation={orientation} onKeyDown={onKeyDown} className={cn("flex flex-col gap-0.5 outline-none", className)} {...props} />
  </Ctx.Provider>
}
export function ListboxItem({ value, className, ...props }: ComponentProps<"div"> & { value: string }) {
  const { value: selected, choose } = useContext(Ctx), on = selected === value
  return <div role="option" aria-selected={on} data-value={value} data-selected={on ? "" : undefined} tabIndex={on || selected === undefined ? 0 : -1}
    onClick={() => choose(value)}
    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(value) } }}
    className={cn("flex cursor-default items-center gap-2.5 rounded-lg p-1.5 outline-none transition-colors",
      "hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
      "data-selected:bg-muted data-selected:ring-1 data-selected:ring-border", className)} {...props} />
}
```
A list whose value matches none of its items (Pexels with a studio avatar selected) must still be reachable: in `Listbox`, when no child option has the value, pass `value: undefined` down. `AssetGrid` does this: `value={assets.some((a) => a.id === selectedId) ? selectedId : undefined}`.

`file-drop.tsx`:
```tsx
import { useEffect, useRef, useState, type ReactNode } from "react"
import { accepts } from "@/lib/accepts"

interface Props { accept: string[]; onFile: (f: File) => void; className?: string; children: (open: () => void) => ReactNode }
export function FileDrop({ accept, onFile, className, children }: Props) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false)
  const take = (files?: FileList | null) => { const f = files?.[0]; if (f && accepts(f, accept)) onFile(f); return !!f }
  const latest = useRef(take); latest.current = take
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { if (latest.current(e.clipboardData?.files)) e.preventDefault() }
    // Without these, missing the target makes the browser navigate to the dropped file.
    const stop = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault() }
    document.addEventListener("paste", paste); window.addEventListener("dragover", stop); window.addEventListener("drop", stop)
    return () => { document.removeEventListener("paste", paste); window.removeEventListener("dragover", stop); window.removeEventListener("drop", stop) }
  }, [])
  return <div className={className} data-drag-over={over ? "" : undefined}
    onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
    onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files) }}>
    <input ref={input} type="file" accept={accept.join(",")} hidden onChange={(e) => { take(e.target.files); e.target.value = "" }} />
    {children(() => input.current?.click())}
  </div>
}
```
- [ ] **Step 4:** `npm test && npx tsc --noEmit`. Expected: PASS, 51 tests.
- [ ] **Step 5:** `git add -A && git commit -m "feat: listbox and file drop"`

---

### Task 5: History mode

**Files:** Create `src/components/{Sidebar,CanvasToolbar,PromptBar,SettingsPanel}.tsx`; modify `src/App.tsx`.

**Interfaces produced:** `Sidebar {items, selectedId, onSelect, mode: "history" | "tools", onModeChange, tools: ReactNode}`; `CanvasToolbar` (no props); `PromptBar {onGenerate(prompt: string)}`; `SettingsPanel {settings, previewSrc, seedLocked, onChange(Partial<Settings>), onToggleSeedLock, onRandomizeSeed}`.

- [ ] **Step 1:** Transcribe `Fv 3000`+`Pv 900`, `p1 900`+`h1`+`g1 1500`, `F0 400`+`I0 3300`, `Q2`+`$2 3900`. Style cards use `RadioGroup` with `RadioCard` (`Radio.Root nativeButton`, class from the build). Arrow `Redo` icon is `ee`, `Undo` is `F`.
- [ ] **Step 2:** In `App.tsx`, transcribe the root grid and the history half of `S6` (`ref S6 6500`). `generate = () => null` for now, as in the build; the seed and selection handling around it is kept. Constant `560` is `MAX_WIDTH`.
- [ ] **Step 3:** `npm run build`. Expected: exit 0. Then `npm run dev` through Gui (user's OK needed first) and compare History at 1440 with the reference, before `refine.css`: layout, text, toolbar, ratio and style controls, prompt box clears on Enter.
- [ ] **Step 4:** `git add -A && git commit -m "feat: history mode"`

---

### Task 6: Library and add dialog

**Files:** Create `src/components/{ToolLibrary,AddAssetDialog}.tsx`.

**Interfaces produced:** `ToolLibrary {tool, onToolChange, assets, selection, onSelect(kind, id), onAdd(asset), onLoadPexels()}`; `AddAssetDialog {kind: "dress" | "model" | "sketch", onAdd(asset)}`.

- [ ] **Step 1:** Transcribe `J3 1600` (constants), `Z3 5200`, `Q3`, `$3`, `e6 1200`, `t6 1200`, `n6 1800`. File state is one `File | null`. Preview uses `URL.createObjectURL` revoked in the effect's cleanup; the saved asset gets its **own** object URL, never the preview's. Changing the source type calls `setConfirmed(false)`.
- [ ] **Step 2:** Pass `<ToolLibrary/>` as `Sidebar`'s `tools`, with library, selection and tool state in `App` as in `S6`.
- [ ] **Step 3:** `npm run build`. Expected: exit 0. Manual: add one image of each kind; "Found online" without permission shows a blocked dot; a model can't be added until its consent box is ticked; ticking confirm then switching source clears it; a PDF is refused; focus returns to the + button on Escape.
- [ ] **Step 4:** `git add -A && git commit -m "feat: asset library and add dialog"`

---

### Task 7: Tools and rights panel

**Files:** Create `src/components/{ToolWorkspace,RightsPanel}.tsx`; modify `src/App.tsx`.

**Interfaces.** Consumes `provider`. Produces `ToolWorkspace {tool, inputs: (Asset | undefined)[], shot, onShotChange, result: ToolResult | null, running, saved, onRun(note: string), onSave, onUseOnModel}` mounted with `key={tool}`; `RightsPanel {assets}`.

- [ ] **Step 1:** Transcribe `m4 6200`, `d4`, `f4`, `p4 1400`, `Wv 2400`, `Uv 1900`, `Hv`, `zv`, `Bv`, `Vv`.
- [ ] **Step 2:** Finish `App` from `S6`: `run` captures `tool` before awaiting so the result is stored under the tool that ran.
```tsx
const run = async (note: string) => {
  const [a, b] = ready
  setRunning(true)
  const result = tool === "try-on" ? await provider.tryOn(a, b)
    : tool === "campaign" ? await provider.campaign(a, shot, note)
    : tool === "catalog" ? await provider.catalogShot(a, b, shot)
    : tool === "dress-to-sketch" ? await provider.dressToSketch(a)
    : await provider.sketchToDress(a, note)
  setResults((r) => ({ ...r, [tool]: result }))
  setRunning(false)
}
```
- [ ] **Step 3:** `npm test && npm run build`. Expected: all pass. Manual: run all five tools; save a sketch; "Use on a model"; unsupported pair message; a blocked asset disables Run with the rose alert; start Mockup and switch to Campaign before it finishes: the result is under Mockup.
- [ ] **Step 4:** `git add -A && git commit -m "feat: tools and rights panel"`

---

### Task 8: Polish layer

**Files:** Create `src/styles/refine.css`; modify `src/main.tsx` (import after `theme.css`).

- [ ] **Step 1:** Copy `../assets/refine.css`. Replace the `TODO(human)` comment with `/* Accent for selection, focus, caret and highlighted text. */`, keeping whatever value is set. Drop any `@font-face`.
- [ ] **Step 2:** Change `[role="tab"][data-selected]` to `[role="tab"][data-active]`. Nothing else on sight.
- [ ] **Step 3:** With each screen open, paste this in the console via the preview and confirm every listed selector matches something on some screen:
```js
[...document.styleSheets].flatMap((s) => { try { return [...s.cssRules] } catch { return [] } })
  .filter((r) => r.selectorText && /role|data-|aria-|slot/.test(r.selectorText))
  .filter((r) => { try { return !document.querySelector(r.selectorText.replace(/:(hover|focus-visible|active|disabled)|::[a-z-]+/g, "")) } catch { return false } })
  .map((r) => r.selectorText)
```
Adapt the ones that match on no screen to the recovered markup; keep the declarations.
- [ ] **Step 4:** `npm run build`, `grep -rn "TODO(human)" src` (expected: no output). Commit `git commit -am "feat: polish layer"` after `git add -A`.

---

### Task 9: Proof

**Files:** Create `docs/comparison.md`, `README.md`.

- [ ] **Step 1:** `npm test && npm run build`. Expected: 51 tests pass, build exits 0.
- [ ] **Step 2:** Side by side at 1440, 1040, 820 and 390px: History, Edit tab, five tools empty and finished, three Add dialogs, Add reference menu, warning and blocked badges. Record each as match, fixed, or difference for the user, in `docs/comparison.md`.
- [ ] **Step 3:** Keyboard pass (tabs, lists, segmented, slider, menu, dialog and focus return), file choose/drop/paste, reduced motion, focus rings, console clean. Record the same way. Anything not checkable is written down as not checked.
- [ ] **Step 4:** In the parent folder, `shasum -a 256 assets/*.js assets/*.css index.html preview.html`; compare with the spec.
- [ ] **Step 5:** `README.md`: what it is, `npm install`, `npm run dev`, `npm test`, where the provider is. Commit `docs: comparison and README`.
