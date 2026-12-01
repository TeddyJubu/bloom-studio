# Sketch Chain Implementation Plan

**Goal:** sketch → clean sketch → pick colour and fabric → dress → try-on, as one linked, approve-once chain in the Agent chat.
**Architecture:** a plan step may carry `options`. `executePlan` saves a `waiting` run before such a step; `pickOption` fills the note and `executePlan({ resume })` continues.
**Tech Stack:** React 19, TypeScript, Vitest, zod/v4, OpenUI Lang. No new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-02-sketch-chain-design.md`

## Global Constraints
- Repo: `studio/`, branch `sketch-chain`. Read `../CLAUDE.md` and `README.md` first; their rules apply.
- Children do not commit, push, switch branches, start servers, read keys or make network or paid calls.
- Test first. Touch only the files your task lists. Other tasks may be mid-edit in the same checkout.
- Styling: monochrome, 6px corners, rings not shadows, weight 500 at most, `stamp` labels, status by glyph and text.

## Review Focus
1. A fast double pick must start one resume. 2. A key added or removed while paused must not pay or fake a result.
3. A picked step's inputs or rights removed while paused must not pay. 4. Malformed options from the model (bad hex, empty
list, 20 items, on a tool without a note) must not break the card or skip the pause. 5. A saved run from before this change still loads.

## Shared interface (exact; Task B owns it)
```ts
// src/lib/chat/schema.ts
export const StyleOptionProps = z.object({ label: z.string(), colour: z.string(), note: z.string() }) // each with .describe()
PlanStepProps.options: z.array(StyleOptionProps).optional()   // LAST field: OpenUI arguments are positional
// src/lib/chat/runner.ts
export interface StyleOption { label: string; colour: string; note: string }   // colour is "#rrggbb"
RawPlanStep.options?: unknown
StepDraft.options?: StyleOption[]      // defined (even empty) means "pause here until picked"
StepDraft.picked?: StyleOption
StepStatus and PlanRunState["status"] gain "waiting"
StepRunState.startedAt?: number        // set when a step starts running
PlanRunState.connected?: boolean       // fal.ai state at approval
export const needsPick = (d: StepDraft) => boolean   // options defined and nothing picked
export function cleanOptions(raw: unknown): StyleOption[]  // valid only, trimmed, label 60 / note 160 chars, max 5, unique labels
export function pickOption(run: PlanRunState, option: StyleOption): PlanRunState | null  // null unless waiting; pure
export function stopWaiting(run: PlanRunState): PlanRunState   // waiting and pending steps cancelled, status stopped
ExecutePlanOptions.resume?: PlanRunState  // the result of pickOption; drafts come from it
// src/lib/chat/palette.ts (Task A)
export function randomOption(random?: () => number): StyleOption  // import type from "./runner"; define structurally if it isn't there yet
```

### Task A: tool, avatars, palette, agent instructions
**Files:** `src/lib/tools/contract.ts` (move `DRAWN` here), `src/lib/tools/image.ts` (import and re-export it), `src/lib/provider.ts`,
`src/lib/tools/existing.ts`, `src/components/ToolIcon.tsx`, `src/lib/types.ts`, `src/lib/data.ts`, `src/lib/chat/context.ts`,
`src/lib/chat/palette.ts`, `agent/instructions.ts`, and tests `src/lib/provider.test.ts`, `src/lib/tools/existing.test.ts`,
`src/lib/chat/palette.test.ts`, `src/lib/chat/context.test.ts`.
- [ ] `provider.cleanSketch(sketch)`: `refuse` first; connected → `live([sketch], prompt, src => made("sketch", `${sketch.name} clean`, src, [sketch]))`
      with no `vector`. Prompt: redraw this rough or hand-drawn design as a clean technical fashion flat of the garment alone, front view,
      even black outlines on white; keep its silhouette, neckline, sleeves, length, seams, closures and proportions; read loose or doubled
      strokes as one line; then `dont(...)` (add or drop a design detail; keep smudges, paper, handwriting, colour or shading; show a person,
      mannequin or hanger; draw more than one garment or view; crop it), then `DRAWN` last. Not connected → `needsModel("sketch model")`, no fetch.
- [ ] Tool `sketch-clean`, "Sketch Clean-up", group Garment Design, slot `sketch`, makes `sketch`, price `EDIT_PRICE`, `make` only, no `demo`,
      listed just before `sketch-to-dress`. The description says the result is a visual reference, not production CAD.
- [ ] `sketchToDress` demo: when a note was given, the message says the demo shows the sample garment and ignores colour and fabric.
- [ ] `Asset.styles?: string[]`; Ava evening, minimal, tailored; Mei everyday, casual, streetwear; Zara romantic, summer, occasion.
      `ClientContextAsset.styles?` filled from it.
- [ ] `palette.ts`: at least 10 named colours with hex and 8 fabrics; `randomOption` picks one of each:
      `{ label: "Sage silk satin", colour: "#9caf88", note: "sage silk satin" }`. No brand names. Deterministic with an injected `random`.
- [ ] Instructions: a "Sketch chain" section with a worked example, used when the user gives a sketch and wants a garment:
      s1 `sketch-clean`; s2 `sketch-to-dress` with `sketch: "$step:s1"`, note "" and 3-5 `options` of clearly different colour and fabric fitting
      the user's words; s3 `try-on` with the avatar whose `styles` best fit the words. Never match on looks. Say in one sentence why that
      avatar. Say it hasn't seen the sketch. Not connected: skip s1, sample sketch only, and leave an unmatched avatar for the user. Positional arguments: options is the sixth.
- [ ] Tests: guard last and `Do not` present; blocked rights send nothing; no key sends nothing; no vectorize call; `DRAWN` still exported from image.ts; styles in context, no pixels.

**Changed after Task A:** `styles` became `wears` (the avatar's own clothes). See the spec's Rules.

### Task B: schema and runner
**Files:** `src/lib/chat/schema.ts`, `src/lib/chat/runner.ts`, and tests `schema.test.ts`, `runner.test.ts`.
- [ ] Implement the shared interface. `normalizeStepDraft`: `options` present and not null → `cleanOptions(raw.options)` (maybe `[]`).
- [ ] `validatePlan`: a step that needs a pick skips the required-note and zero-count checks; options on a tool without `note` is an error.
- [ ] `executePlan`: before step i, after `shouldStop`, if `needsPick(draft)` publish step i and the run as `waiting` and return, with no tool call.
      Store `connected`. Set `startedAt` when a step runs.
- [ ] `resume`: start at the first step that isn't completed, seed `stepOutputs` from completed steps' `assetIds[0]`, keep costs, `startedAt`, finished steps and created ids.
      Preflight first: `connected` equals `resume.connected`, the remaining steps validate, and needed earlier results still exist. On failure publish
      `waiting` again with the pick undone and `error` set, and call no tool. A successful resume clears `error`.
- [ ] `restorePlanRun` leaves `waiting` alone. Runs without the new fields still load.
- [ ] Tests: parse a six-argument PlanStep with inline options and no parser errors; pause makes one call only; pick then resume runs exactly the rest with the note;
      second `pickOption` on the picked run returns null; changed connection, missing earlier asset and newly blocked rights each call nothing and go back to waiting;
      stop while waiting; two pauses in one plan; cleanOptions cases; restore.

### Task C: chat UI (after A and B)
**Files:** `src/components/chat/PlanChain.tsx` (new), `library.tsx`, `context.ts`, `AgentChat.tsx` in the same folder, `src/styles/chat.css`.
- [ ] `PlanChain`: an ordered list of tiles joined by connectors: the first step's input picture, then one tile per step. Row when wide, column when narrow (container width), no sideways page scroll.
      Tile states: next, waiting for your pick, processing, done (image button opens the inspector), failed, stopped, interrupted. Each has a glyph or text.
- [ ] Processing tile: shimmer reusing the `studio-busy` keyframes, the tool name and an `m:ss` timer from `startedAt`. Timer is `aria-hidden`; one polite status line announces changes. Reduced motion: still.
- [ ] Options panel while waiting: buttons with chip (inline background only from a cleaned hex) and label, and "Surprise me" (`randomOption`). Shows `run.error`. After a pick, the chosen chip stays on the tile.
      Buttons disable at once. Focus goes to the status line after a pick.
- [ ] `AgentChat`: `pickPlanOption(key, option)` guarded by the same `activePlans` set as `runPlan`, sharing its body; `stopPlan` handles a waiting run with `stopWaiting` and saves it.
      No `[plan-result]` message for a waiting run.
- [ ] `library.tsx`: pass `options` through `extractRawSteps`; `waiting` in badge, pill, footer text and `locked`; Stop shown while waiting. Show the options read-only before approval.
      Editing a finished run clears `picked` and its note so it asks again.
- [ ] Starter "Turn my sketch into a dress and try it on" (needs fal.ai) and the tool count from `TOOLBOX.length`.

### Task D: review (fresh child, read-only), then fixes, then free browser check with a mock agent.
