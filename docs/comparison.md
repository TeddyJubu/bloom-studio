# Comparison with the reference build

Production build of `studio/` at `/studio/dist/` against the reference at `/`, on
the same server. Screenshots were compared pixel by pixel; a pixel counts as
different when any channel differs by more than 24 of 255.

| Screen | Width | Result |
|---|---|---|
| History | 1040 | 0 pixels different |
| History | 820 | 0 pixels different |
| History, first screen | 390 | 0 pixels different |
| Edit tab, reference chip, typed prompt | 1040 | 0 pixels different |
| History | 1440 | looks the same; not diffed, the preview captured different window heights |
| Campaign, empty | 1040 | only the two + icons differed (fixed) |
| Catalog, finished | 1040 | + icons (fixed) and the badge area, 172 px: cause not established |
| Mockup, finished | 1040 | looks the same; frames were caught mid fade-in |
| Campaign, finished | 1040 | looks the same; reference frame was caught mid fade-in |
| Dress to Sketch, finished | 1040 | 90 px (0.005%), in the sketch itself |
| Sketch to Dress, finished | 1040 | 895 px (0.05%), frame caught mid fade-in |
| Add a model dialog | 1040 | title letter-spacing differed (fixed, computed value now equal) |
| Add reference menu | 1040 | 1432 px (0.07%) in the menu; same size and place by eye, cause not established |

Found by this comparison and fixed: tab panels that never closed, rounded
segmented indicators, oversized + icons, dialog title spacing.

## Known differences

- Lists have no type-to-find and no Page Up/Down.
- The + button keeps its hover fill while its dialog is open.
- Saved Pexels data that isn't a list of usable models no longer crashes the app.
- Paste works anywhere in an open Add dialog, not only inside the drop area. In a
  text field, a clipboard that also holds text pastes as text.
- Dropped folders aren't searched for images, and the cursor doesn't show a
  no-drop sign outside the drop area.
- Accepted and rejected files aren't announced to screen readers.
- The slider's Page Up/Down and Shift+arrow step is 10, not 5.
- Enter on a "Where is it from?" option doesn't submit the form.
- Enter during input-method composition does not submit the prompt.

## Behavior checked by hand

Tabs, lists (wrap, selection follows focus), segmented control and slider by
arrow keys; menu by keys; prompt clears on Enter; dialog opens, switches fields,
clears the confirm box when the source changes, closes on Escape and returns
focus to +; tooltip on hover; all five tools; save; Use on a model; unsupported
pair message; a result stays with the tool that started it. Console clean.

## Not checked

- Choosing, dropping or pasting a real file (the preview tools can't supply one),
  so also adding an image, its blocked or warning badges and the red alert.
  The rights rules and file-type rules behind them are unit-tested.
- Add a dress and Add a sketch dialogs (same component as Add a model).
- Tools and dialogs at 1440 and 820; tools at 390 were seen but not diffed.
- Reduced motion, dark mode, pointer dragging of the slider, toolbar arrow keys.
- Reference tooltip, so its position was not compared.
- Development-only warnings: the production build was compared.
