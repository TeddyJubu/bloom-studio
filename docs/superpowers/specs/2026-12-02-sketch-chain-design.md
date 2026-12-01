# Sketch chain: design

Approved in chat on 2026-12-02 (approval model A: approve once).

## Outcome
Give the Agent a hand-drawn sketch. It (1) redraws it as a proper clothing sketch, (2) offers 3-5 colour and fabric
options plus a random one, (3) makes the dress in the picked one, (4) shows it on a suitable avatar. The chat shows one
linked chain with a processing effect on the image being made.

## Rules
- One approval at the start shows the total (about $0.12-0.21). Picking never asks again and never changes the price.
- Every step runs through `runTool`. No retries, no rewording after a refusal. No paid calls while building this.
- The sketch goes to fal.ai only. Claude sees names, kinds, rights and what each avatar wears, never pixels.
- Avatars are matched by their own clothes only (short sleeves for bare-armed garments, because try-on can leave old
  sleeves behind), never skin tone, ethnicity, age or body. Equal matches are a free choice. The three avatars are styled
  alike, so style or occasion tags would have had no basis but looks. The avatar can be changed before approval.
- Options are free (chip and words, no generated previews).

## Parts
1. `sketch-clean` tool: sketch in, sketch out, MAI edit, no vectorizing, ends with `DRAWN`. No demo: the sample sketch is
   already clean, so a demo plan starts at `sketch-to-dress`.
2. `options` on a plan step. A step with options and no pick pauses the run (`waiting`). A pick fills the step's note.
3. `waiting` is saved, so a reload keeps the finished sketch and the options. Reloading mid-image stays `interrupted`.
4. Resume rechecks rights and inputs of the remaining steps, and that fal.ai is connected exactly as approved. If not, the
   run goes back to `waiting` with the reason, and nothing is paid.
5. A linked strip on every plan with two or more steps. Processing tile: shimmer, label and elapsed time, no percentage.
   Reduced motion: still tile and text. Status changes announced once, not every second.
6. The agent hears about a run only when it ends, not when it pauses.

## Left out
Generated previews per option, recolouring without rerunning, making new avatars.
