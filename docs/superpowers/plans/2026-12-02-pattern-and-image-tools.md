# Pattern & Image Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill out the Fabric & Pattern and Image Editing groups so they match the 12 reference cards (two screenshots, 2026-12-02).
**Architecture:** Each new tool is a `Tool` in one file per group, run through `runTool`. Two contract changes: `Tool.paint` gives a tool a brush mask (Magic Eraser, Watermark Removal), and `Tool.only` limits which rights bases a tool accepts. Every other new tool is a prompt plus an endpoint that's already in use.
**Tech Stack:** React 19, TypeScript, Vitest, canvas 2D. No new dependencies.
**Spec:** this file. The reference is the two screenshots in the 2026-12-02 conversation. Endpoint schemas and prices were checked through the fal.ai catalog on 2026-12-02 (see the table in Task A).

## What exists vs what's new

| Reference card | Studio today | Plan |
| --- | --- | --- |
| Pattern Extractor | — (`extractor` pulls a *garment*, not a print) | **New** `pattern-extractor` |
| Pattern Extension | — | **New** `pattern-extension` |
| Pattern Fusion | `style-fusion` blends a *garment* with a style | **New** `pattern-fusion` (swatch in, swatch out) |
| Pattern Modification | — | **New** `pattern-modification` |
| Pattern-to-Texture | — | **New** `pattern-texture` |
| Seamless Pattern Maker | `pattern-maker`, words only | **Upgrade**: optional motif image (Ideogram tiling) |
| Background Remover | `background-remover` | Keep as is |
| Image Upscaler | `upscaler`, Recraft crisp only | **Upgrade**: 2× / 4× size choice, capped at 4096 px |
| Image Extension | `extender` | Keep as is |
| Watermark Removal | — | **New** `watermark-removal`: brush mask, own and generated images only |
| Smart Recolor | — | **New** `smart-recolor` |
| Magic Eraser | — | **New** `magic-eraser`: brush mask |

That's 8 new tools and 2 upgrades, 38 tools in all.

## Global Constraints
- Repo `studio/`. Branch `pattern-image-tools` from `origin/main`. Read `../CLAUDE.md` and `README.md` first; their rules apply.
- Children don't commit, push, switch branches, start servers, read keys or make network or paid calls. Tests stub `fetch`.
- Test first. Touch only the files your task lists.
- Every tool goes through `runTool`. Never call `make` directly. Don't loosen `rights.ts`.
- Prompts: what the user typed comes first, then `dont(...)` with 3-5 real faults, then the ending: `GUARD` (a person may be in it), `PRODUCT` (a garment by itself) or the new `SWATCH` (flat textile art).
- Set `enable_safety_checker: true` wherever the endpoint has it. Ideogram gets `expansion_model: "None"`, so our `dont` list isn't rewritten.
- Descriptions say what the tool does and no more: a print is "a visualisation, not repeat-accurate artwork", a texture is "not a production stitch or weave file".
- Styling: monochrome, 6px corners, rings not shadows, weight 500 at most, `stamp` labels.

## Review Focus
1. **A stale mask.** The user brushes on photo A, then swaps to photo B. The mask must not be sent with B. The mask is keyed to the asset id, so the check is `mask.for !== picked.image.id`. Test in Task A.
2. **Mask size ≠ sent image size.** `toJpeg` shrinks to 1536 px. The mask must be scaled to the JPEG that's actually sent, not to the original. Test in Task C.
3. **Watermark Removal on a web or licensed image.** It must stop before any paid call, with a reason, even when `rights.ts` would allow the image elsewhere. Test in Task A (`only`) and Task C.
4. **A 4× upscale of a big photo.** It must not produce an 8192 px data URL (a tab crash, and too much for History). The input is shrunk so the output is at most 4096 px. Test in Task C.
5. **The agent picking a brush tool.** It has no way to paint, so it must never pay for one. `paint` tools are left out of the agent catalog, and the runner refuses them. Test in Task D.

## Shared interface (exact; Task A owns it)
```ts
// src/lib/tools/contract.ts
export interface Paint { slot: string; label: string }          // which picked image is painted on
export interface Brief { note: string; choice: Record<string, string>; mask?: { for: string; src: string } } // src: transparent PNG of strokes
Tool.paint?: Paint
Tool.only?: Basis[]          // runTool refuses any picked image whose rights.basis isn't listed
export const SWATCH: string  // ending for flat textile art
export const ending = (kind: Kind) => string   // fabric → SWATCH, dress → PRODUCT, else GUARD
// runTool adds, in this order, after firstBlocked and before the note check:
//   only  → stop(`${tool.name} only works on ${list}. ${asset.name} is ${basisLabel}.`)
//   paint → stop("Brush over what to remove first.") when !brief.mask || brief.mask.for !== picked[paint.slot]?.id
// src/lib/compose-mask.ts
export function binarize(rgba: Uint8ClampedArray): Uint8ClampedArray  // pure: alpha > 0 → white, else black, alpha 255
export async function toMask(strokes: string, width: number, height: number): Promise<string> // PNG data URL, exactly width × height
```

---

### Task A: contract, mask helper, endpoint docs

**Files:** `src/lib/tools/contract.ts`, `src/lib/compose-mask.ts` (new), `docs/tools-contract.md`.
Tests: `src/lib/tools/contract.test.ts`, `src/lib/compose-mask.test.ts` (new).

- [ ] **Failing tests** in `contract.test.ts`:
```ts
const tool = (over: Partial<Tool>): Tool => ({ id: "t", name: "T", description: "", groups: ["Image Editing"], inputs: [{ key: "image", label: "Image", kinds: ["look"] }],
  makes: "look", runLabel: "Go", price: "", make: vi.fn(async () => ({ asset: null, demo: false })), ...over })
const pic = (basis: Basis, id = "a"): Asset => ({ id, kind: "look", name: "Pic", src: "s", aiGenerated: false, rights: { basis, confirmed: true, personConsent: true, license: "L" } })
it("only: refuses a basis that isn't listed, before any call", async () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"k"}' })
  const t = tool({ only: ["own", "generated"] })
  const r = await runTool(t, { image: pic("licensed") }, { note: "", choice: {} })
  expect(r.message).toMatch(/only works on/); expect(t.make).not.toHaveBeenCalled()
  await runTool(t, { image: pic("own") }, { note: "", choice: {} }); expect(t.make).toHaveBeenCalledTimes(1)
})
it("paint: needs a mask made on this same image", async () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"fal":"k"}' })
  const t = tool({ paint: { slot: "image", label: "Brush over it" } })
  expect((await runTool(t, { image: pic("own") }, { note: "", choice: {} })).message).toBe("Brush over what to remove first.")
  expect((await runTool(t, { image: pic("own", "b") }, { note: "", choice: {}, mask: { for: "a", src: "m" } })).message).toBe("Brush over what to remove first.")
  await runTool(t, { image: pic("own") }, { note: "", choice: {}, mask: { for: "a", src: "m" } }); expect(t.make).toHaveBeenCalledTimes(1)
})
it("ending picks the right safety text", () => {
  expect(ending("fabric")).toBe(SWATCH); expect(ending("dress")).toBe(PRODUCT); expect(ending("look")).toBe(GUARD)
})
```
- [ ] `compose-mask.test.ts`: `binarize(new Uint8ClampedArray([9,9,9,0, 200,0,0,30]))` equals `[0,0,0,255, 255,255,255,255]`.
- [ ] Run `npx vitest run src/lib/tools/contract.test.ts src/lib/compose-mask.test.ts` and see them fail.
- [ ] Implement it. `SWATCH` text:
      `"Flat, evenly lit textile artwork filling the whole image edge to edge. Don't add text, logos or brand names that aren't in the images. Don't add watermarks, borders, people, body parts, garments, mock-ups, folds or perspective."`
      `toMask` loads `strokes`, draws it onto a `width × height` canvas (stretched), runs `binarize` over `getImageData`, and returns `toPng`.
      Basis labels for the `only` message: own → "your own image", generated → "made in the studio", licensed → "licensed", web → "from the web", public-domain → "public domain".
- [ ] Add these rows to `docs/tools-contract.md`:
  | `fal-ai/object-removal/mask` | `image_url, mask_url` (white = remove, same size as the image), `model: "best_quality"`, `mask_expansion` 0-50 (default 15), `enable_safety_checker` | $0.006/image |
  | `bria/increase-resolution` | `image_url, desired_increase` 2 or 4, `preserve_color, output_type` png/jpeg, `sync_mode` | $0.04/image |
  | `ideogram/v4/tiling` | `prompt, image_url` (optional: image-to-image tiling), `strength` 0-1, `tiling_mode: "both"`, `image_size, expansion_model: "None", rendering_speed, output_format, sync_mode, enable_safety_checker` | $0.04/image |
  Also note that nothing on fal.ai removes watermarks as such. Watermark Removal uses the object-removal mask endpoint.
- [ ] Tests, `npx tsc --noEmit`, pass.

### Task B: Fabric & Pattern tools

**Files:** `src/lib/tools/pattern.ts` (new), `src/lib/tools/fabric.ts` (only `pattern-maker`), `src/lib/tools/index.ts`.
Tests: `src/lib/tools/pattern.test.ts` (new), `src/lib/tools/fabric.test.ts`.
**Consumes:** `SWATCH` and `dont` from Task A. Existing `runImage`, `toJpeg`, `pad` from `compose-image`.
**Produces:** `export const pattern: Tool[]`. `TOOLBOX = [...design, ...fabric, ...pattern, ...image, ...views, ...existing]`.

All five tools: group `["Fabric & Pattern"]`, `makes: "fabric"`, endpoint `fal-ai/nano-banana/edit` with `output_format: "png", sync_mode: true`,
price `"About $0.04 per image"`, no `demo`. The prompt always ends `${dont(...)} ${SWATCH}`. `const SWATCH_IN: Slot = { key: "pattern", label: "Pattern", kinds: ["fabric"] }`.

| id / name | inputs | choices / note | aspect | prompt core (then dont + SWATCH) |
| --- | --- | --- | --- | --- |
| `pattern-extractor` / Pattern Extractor | `{ key: "image", label: "Photo", kinds: ["look","dress"] }` | note "Which print" (optional), placeholder "e.g. the roses on the back" | 1:1 | "Take {the print: note \| the main print, motif or graphic} from this photo and redraw it as flat textile artwork, as if scanned from the fabric, laid out as an even all-over repeat. Keep its motifs, colours, line quality and proportions." dont: "keep the garment, person, folds, shadows or background", "add motifs or colours that aren't in the print", "crop motifs at the edge of the photo", "leave fabric texture or wrinkles in the artwork" |
| `pattern-extension` / Pattern Extension | `SWATCH_IN` | choice `shape` "Wider" (16:9) / "Taller" (9:16); note "Add these elements" (optional), placeholder "e.g. small birds among the flowers" | from choice; image sent through `pad(src, ratio)` | "The middle of this image is a pattern. The smeared bands at its edges are placeholders. Continue the pattern across them in the same style, palette, scale and spacing{, adding note}." dont: "leave smears, seams or bands", "change the original middle", "change the motif scale or palette", "repeat one motif in a visible grid" |
| `pattern-fusion` / Pattern Fusion | `SWATCH_IN` as "Pattern 1", `{key:"pattern2", label:"Pattern 2", kinds:["fabric","look","dress"]}`, `{key:"pattern3", label:"Pattern 3", kinds:[...same], optional:true}` | choice `lead` "Even" / "Pattern 1 leads"; note "Direction" (optional) | 1:1 | "Design one new textile pattern that combines the motifs, colours and techniques of these images. {Even: Draw from each equally. \| Keep image 1's layout and use the others for motifs and colour.}{ Direction: note.}" dont: "place the images side by side or in panels", "copy a whole image unchanged", "include people, garments or backgrounds from the images", "use letters or symbols from the images" |
| `pattern-modification` / Pattern Modification | `SWATCH_IN` | note "What to change" **required**, placeholder "e.g. swap red for sage green, make the flowers smaller" | `"auto"` | "Edit this textile pattern. Make only this change: {note}. Keep everything else the same: motifs, line quality, layout and any colours not mentioned." dont: "change anything that wasn't asked for", "leave any of the old version showing", "blur or redraw the untouched motifs", "crop or zoom" |
| `pattern-texture` / Pattern-to-Texture | `SWATCH_IN` | choice `material` with a menu: Embroidery, Knit, Woven jacquard, Printed cotton, Denim, Velvet, Lace, Leather emboss | 1:1 | "Show this flat pattern as a close-up photograph of real {MATERIAL[material]}, the design worked into the material, filling the frame, soft raking light that shows the surface." MATERIAL maps each label to a physical description, e.g. Embroidery → "satin-stitch embroidery on cotton, raised thread and visible stitch direction". dont: "change the design's motifs or colours", "show a garment, hoop, frame or hands", "add a border or background around the material", "make it look like a print on top of the material" |

Description of `pattern-texture`: "Shows a print as a real material close-up. A visualisation, not a production stitch or weave file."

- [ ] **Failing test** `pattern.test.ts`: same `connect` / `sent` helpers as `image.test.ts`, plus `pad` mocked. `it.each` over the five ids checks one request to `fal-ai/nano-banana/edit` with exactly the fields above. For extension: `image_urls: ["pad:a:1.78"]`, `aspect_ratio: "16:9"`. Fusion with `pattern3` gives three `image_urls`, without it two. Every prompt ends with `SWATCH`, the modification prompt contains the note, and the extractor with no note says "the main print".
- [ ] **Failing test** `fabric.test.ts` (`pattern-maker`): with no motif it still calls `fal-ai/z-image/turbo/tiling/lora` (body unchanged). With motif `{ key: "motif", label: "Motifs (optional)", kinds: ["fabric","look","dress"], optional: true }` it calls `ideogram/v4/tiling` with
      `{ prompt: expect.stringContaining("Do not"), image_url: "jpeg:a", strength: 0.85, tiling_mode: "both", image_size: "square_hd", expansion_model: "None", output_format: "png", sync_mode: true, enable_safety_checker: true }`.
      The price shows "$0.03 from words, $0.04 from an image". The description adds "or your motifs".
- [ ] Implement it, add `pattern` to `index.ts`, and run the full `npm test` (`prompts.test.ts` covers the new tools for free).

### Task C: Image Editing tools

**Files:** `src/lib/tools/image.ts`, `src/lib/tools/prompts.test.ts` (add `magic-eraser`, `watermark-removal` to `NO_PROMPT`). Test: `src/lib/tools/image.test.ts`.
**Consumes:** `Paint`, `Brief.mask`, `Tool.only`, `ending`, `toMask` from Task A.

- [ ] **`smart-recolor`** / Smart Recolor, groups `["Image Editing", "Fabric & Pattern"]`, input `{ key: "image", label: "Image", kinds: ["look","dress","fabric"] }`, makes `image.kind` (via `result`), nano edit, `"auto"`.
      Choices: `mode` "One colour" / "Three colourways". `colour` (menu, `when mode is One colour`) from a fixed list: Black, Ivory, Navy, Sage, Terracotta, Butter yellow, Cobalt, Burgundy, Blush, Chocolate.
      Note "What to recolour" (optional), placeholder "e.g. the sweater only".
      `count: ({ choice }) => choice.mode === "Three colourways" ? 3 : 1`. Three colourways runs `together()` with three prompts: "a muted, earthy colourway", "a bright, saturated colourway" and "a dark, tonal colourway".
      Prompt: "Recolour {note \| the main garment or pattern} in this image to {colour / colourway}. Change only colour: keep fabric texture, shading, folds, print layout and everything else the same." dont: "change anything but colour", "leave patches of the old colour", "flatten the shading or texture", "recolour skin, hair or background". Then `ending(kind)`.
- [ ] **`magic-eraser`** / Magic Eraser, groups `["Image Editing"]`, `PICTURE`, `paint: { slot: "image", label: "Brush over what to remove" }`, price "Less than $0.01 per image".
      `make`: `const photo = await toJpeg(a.src); const { naturalWidth: w, naturalHeight: h } = await loadImage(photo)`, then
      `runImage("fal-ai/object-removal/mask", { image_url: photo, mask_url: await toMask(brief.mask!.src, w, h), model: "best_quality", mask_expansion: 15, enable_safety_checker: true })`.
      Description: "Removes what you brush over and fills in behind it. What's filled in is a guess."
- [ ] **`watermark-removal`** / Watermark Removal: the same `make` as Magic Eraser, factored into `erase(a, brief, what)`. `only: ["own", "generated"]`, paint label "Brush over the mark".
      Description: "Removes your own studio marks or stamps from your own photos and images made here. It doesn't work on images from the web or licensed images."
- [ ] **`upscaler`**: choice `size` "Sharpen" / "2×" / "4×" (initial "2×"). Sharpen is today's Recraft request.
      2× sends `asPng(src, 2048)` and 4× sends `asPng(src, 1024)` to `bria/increase-resolution` with `{ image_url, desired_increase, preserve_color: true, output_type: "jpeg", sync_mode: true }`.
      `priceFor`: Sharpen "Less than $0.01 per image", otherwise "About $0.04 per image". Description: "Up to 4096 px. 2× and 4× return a JPEG, so use Sharpen on cut-outs to keep them transparent."
- [ ] **Failing tests** in `image.test.ts`. Extend the `it.each` table with the eraser rows (stub `loadImage` and `toMask` through `vi.mock("../compose-mask")` / `vi.mock("../compose")`).
      Eraser: assert `toMask` was called with the *JPEG's* size, not the original's. With a 3000×2000 source whose mocked JPEG is 1536×1024, expect `toMask("m", 1536, 1024)`.
      Watermark: `basis: "licensed"` and `"web"` make no fetch and give a message matching /only works on/.
      Upscaler: 4× calls `asPng` with `1024`. Recolor: three colourways makes 3 fetches; one colour on a fabric asset ends with `SWATCH`, on a dress with `PRODUCT`.
      Update the "covers every registered tool" id list.
- [ ] Implement it. Run `npm test` and `npx tsc --noEmit`.

### Task D: brush UI, agent exclusion, icons (after A)

**Files:** `src/components/MaskPainter.tsx` (new), `src/components/ToolWorkspace.tsx`, `src/App.tsx` (brief state), `src/lib/chat/runner.ts`, `agent/instructions.ts`, `src/components/ToolIcon.tsx`.
Tests: `src/lib/chat/runner.test.ts` (or the closest existing runner test), `agent/instructions` test if there is one.

- [ ] **Failing runner test:** a plan step whose tool has `paint` fails before `runTool`, with `${tool.name} needs a brush. Open it in Tools.` and no fetch. This is tested with both brush tools. **Failing instructions test:** the catalog text contains neither `magic-eraser` nor `watermark-removal`.
- [ ] `MaskPainter({ src, onMask })`: the image with a same-size `<canvas>` over it. Pointer events draw round strokes in semi-transparent `--primary` and work for touch and mouse (`pointerdown`, `pointermove`, `pointerup`, `setPointerCapture`). There's a brush size slider (native `<input type="range">`, 8-80 px, in image pixels) and Undo / Clear buttons (keep a stack of `ImageData`, max 20). The canvas's backing size is the image's natural size.
      On each `pointerup` it calls `onMask(canvas.toDataURL("image/png"))`, and on Clear it calls `onMask(null)`. It needs an `aria-label` and a text hint, "Brush over what to remove".
- [ ] `ToolWorkspace`: when `tool.paint` is set and that slot has an image, show `MaskPainter` in place of the plain preview. `reasonNotReady` adds "Brush over what to remove first." when the mask is missing or doesn't match, the same rule as `runTool`.
- [ ] `App.tsx`: keep `mask` in the brief as `{ for: asset.id, src }` and clear it when the tool or the painted image changes.
- [ ] Icons: `pattern-extractor: ScanSearch, pattern-extension: Maximize2, pattern-fusion: Combine, pattern-modification: SlidersHorizontal, pattern-texture: Layers, smart-recolor: PaintBucket, magic-eraser: Eraser, watermark-removal: Stamp`. `background-remover` moves to `ImageMinus`, so the two erasers look different. Check that each icon exists in the installed `lucide-react` before using it.
- [ ] `npm test`, `npx tsc --noEmit`, `npm run build`.

### Task E: card pictures (ask first: gen-image)

**Files:** `public/covers/*.jpg` (new), `src/components/ToolCover.tsx`.
- [ ] Ask the user before generating. Then make one gen-image batch, **each card with its own subject** (CLAUDE.md rule), 2k drafts:
      a printed shirt photo → its print as a flat swatch (extractor); a folk-floral swatch and a wider version (extension); a geometric and a botanical swatch → their blend (fusion);
      a rose print → the same print in new colours (modification); a flat motif → the same motif as raised embroidery (texture); a sweater → the same sweater in another colour (recolor);
      a street photo with a bin → without it (eraser); a product photo with a small studio stamp → without it (watermark: the stamp is our own made-up mark, never a real brand).
- [ ] Add each pair to `COVERS` with `pair(cell(c(before)), cell(c(after)))`. Pattern Fusion uses `cells([...], "stack")` on the left, like `style-fusion`.
- [ ] Build and look at the gallery at phone width and at desktop width.

### Task F: review, real results, ship
- [ ] A fresh read-only reviewer gets this plan and the diff, checks it against Review Focus 1-5, and the findings are fixed.
- [ ] **Paid check (ask first, about $0.40 in all):** one real run of each new tool and each upgrade on a studio sample. Look at each result. Change a prompt only if a result shows a real fault, then add that fault to its `dont` list.
- [ ] Open the PR: what's new, what's upgraded, the Watermark Removal limit, and the costs. After the merge, check the friday auto-deploy.

## Not doing (and when to add it)
- **Brush masks for Recolor.** Nano Banana takes no mask, so "the sweater only" goes in words. Add it if recolouring by words keeps missing.
- **Truly tileable output from Extractor, Extension, Fusion or Modification.** Run the result through Seamless Pattern Maker, which now takes an image. Add a one-click "Make it tile" if people always do that.
- **PBR maps (`fal-ai/patina/material/extract`).** Those are for 3D, which this studio doesn't do.
