# Agent Chatbox Implementation Plan

1. **Dependencies & Environment**
   - Install `eve@1.6.0`, `ai@^7.0.172`, `zod@^4.0.0`, `@openuidev/react-lang@^1.2.0`, `@openuidev/lang-core@^1.2.0`, and exact `@ui-sdk/react@0.1.0-beta.23` + `@ui-sdk/core@0.1.0-beta.23` in `studio/package.json`.
   - Add `"agent": "EVE_TELEMETRY_DISABLED=1 eve dev --no-ui --host 127.0.0.1 --port 2000"` and `"agent:info": "EVE_TELEMETRY_DISABLED=1 eve info"` scripts to `studio/package.json`.
   - Create `studio/.env.example` documenting `ANTHROPIC_API_KEY`.

2. **Eve Agent (`studio/agent/`)**
   - Add `agent/agent.ts`, `agent/channels/eve.ts`, `agent/instructions.ts`, and `agent/tsconfig.json` (if helpful for checking).
   - Verify discovery with `npm run agent:info` and compilation with `eve build`.

3. **OpenUI Schema, Segment Parser, Pricing & Plan Runner (`studio/src/lib/chat/`)**
   - Implement `schema.ts`, `segments.ts`, `pricing.ts`, `runner.ts`, `context.ts`, `store.ts`.
   - Unit test `segments.ts`, `pricing.ts`, `runner.ts` (rights blocking, kind mismatch, `$step:` chaining, stop-on-failure, demo mode, `runTool` delegation), and OpenUI `schema.ts` prompt/parse roundtrips.

4. **Generative UI Library & Chat Components (`studio/src/components/chat/`)**
   - Implement `library.tsx` (React OpenUI component renderers for `ChatBlock`, `ToolPlan`, `PlanStep`, `AssetStrip`, `AssetUpload`, `ToolCompare`, `ActionSuggestions`, `Suggestion`).
   - Implement `ProseBlock.tsx`, `AssetPicker.tsx`, `AgentChat.tsx`, `AgentSidebar.tsx`, and `src/styles/chat.css`.

5. **Studio Wiring**
   - Update `Sidebar.tsx` (`Mode = "history" | "tools" | "agent"`), `App.tsx` (mount `AgentChat` persistently across tab switches so running plans never unmount; wire `keep`, `save`, `addAsset`, `useOnModel`, `openTool`, `deleteImages`), and `main.tsx` (import `chat.css`).
   - Leave uncommitted Fashion Illustration edits untouched.

6. **Verification**
   - Run `npx tsc --noEmit`, `npm test`, `npm run build`, `npm run agent:info`, and smoke-test `eve dev --no-ui` health & CORS response.
