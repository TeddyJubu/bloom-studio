# Agent Chatbox Spec

An in-app conversational agent for **Lavender Morning — Image Studio** built with **eve**, **OpenUI**, and **UI SDK**, mounted in a dedicated **Agent** tab beside **History** and **Tools**.

## Goals

- Perform every studio workflow (all 24 `TOOLBOX` tools, multi-step chains, asset browsing, side-by-side comparison, and consent-gated asset uploads) inside the chatbox.
- Keep all private browser state (`fal.ai` keys, image bytes/data URLs, IndexedDB storage, and `runTool` execution) inside the browser; the server agent sees only tool schemas and non-pixel asset metadata (`id`, `kind`, `name`, `rights`).
- Enforce **one approval per plan**: multi-step plans display every step, editable slots/choices/notes, rights status, per-step price, and total estimated price up front, then execute sequentially after one **Approve & run** click.

## Architecture

### 1. Local `eve` Agent Server (`studio/agent/`)

- `agent/agent.ts`: `defineAgent` using direct Anthropic via `anthropic()` (`ANTHROPIC_API_KEY` read from `studio/.env.local` by `eve dev`), with `defaultTools: false` and `tool: false` (no shell, filesystem, web fetch, web search, or subagent spawning).
- `agent/channels/eve.ts`: `eveChannel` with `localDev()` authentication and explicit localhost/loopback CORS (`4173`, `4175`, `5173`, `3000`) plus `exposeHeaders: "*"` so `useEveAgent` reaches it from both `npm run dev` and built `studio/dist`.
- `agent/instructions.ts`: Build-time `defineInstructions` generated from `TOOLBOX` (`src/lib/tools/index.ts`) and the shared OpenUI prompt (`src/lib/chat/schema.ts`), enforcing slot kinds, rights checks, prompt safety rules (no brand names/logos, no retry/rewording after content refusals), and untrusted asset-name boundaries.
- Command: `npm run agent` runs `EVE_TELEMETRY_DISABLED=1 eve dev --no-ui --host 127.0.0.1 --port 2000`.

### 2. Shared OpenUI Schema & Plan Runner (`studio/src/lib/chat/`)

- `schema.ts` (zero React/DOM imports so `agent/instructions.ts` imports it safely):
  - `ChatBlock`: root container for generated UI blocks.
  - `ToolPlan` + `PlanStep`: ordered 1..N step execution card (`planId`, `title`, `steps`, `summary`), supporting `$step:<stepId>` chaining from earlier step outputs.
  - `AssetStrip`: displays a grid of assets referenced by ID.
  - `AssetUpload`: opens `AddAssetDialog` for a requested asset kind (`dress`, `model`, `sketch`, `look`, `fabric`) to enforce consent and rights metadata.
  - `ToolCompare`: side-by-side before/after comparison by asset ID.
  - `ActionSuggestions` + `Suggestion`: clickable follow-up prompts routed via OpenUI's `continue_conversation` action.
- `pricing.ts`: parses `tool.price` strings and multiplies by `tool.count?.(brief) ?? 1` across steps, tracking demo mode (`$0.00`), dollar ranges, and separate vectorizing fees.
- `runner.ts`: validates slot kinds, downstream `$step:<id>` type compatibility, rights (`checkRights` / `firstBlocked`), required notes, `count === 0` guards, and fal.ai key availability; executes steps sequentially through `runTool` (never calling `tool.make` directly) and stops immediately on failure/refusal without auto-retrying.
- `segments.ts`: streams and parses mixed prose + fenced `openui-lang` blocks cleanly so prose before, between, and after OpenUI blocks stays visible while OpenUI blocks stream into `<Renderer>`.
- `store.ts`: IndexedDB persistence (`"image-studio-chat"`) for chat-created assets and plan run states, plus `localStorage` cursor/event persistence, cleared on `deleteImages()`.

### 3. Browser UI (`studio/src/components/chat/` + `Sidebar.tsx` + `App.tsx`)

- **Sidebar**: adds `Agent` tab next to `History` and `Tools`, showing server health, new session button, and a quick library browser (click an asset to attach/reference it in chat, or add new assets via `AddAssetDialog`).
- **AgentChat**: uses `useEveAgent` with `prepareSend` injecting live `connected` status, library + chat assets metadata, and recent plan outcomes via `clientContext`; uses `@ui-sdk/react` `ScrollArea` (`stickToEnd` + `ScrollAreaScrollToEnd`), `Textarea` (`autoResize` + `submitShortcut="enter"`), `Collapsible` (reasoning), and `Button`; renders mixed prose + OpenUI `<Renderer>`; includes image lightbox inspection, save/download/use-on-model actions, and single-click plan approval.
- Follows studio monochrome house rules (`theme.css`, `stamp` labels, `.tone` pills, `.notice` errors, 6px radii, rings instead of shadows).
