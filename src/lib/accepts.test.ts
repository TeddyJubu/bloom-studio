import { expect, it } from "vitest"
import { accepts, pastedFile, pickFile } from "./accepts"
const f = (name: string, type: string) => ({ name, type })
it.each([
  [f("a.png", "image/png"), ["image/*"], true], [f("a.pdf", "application/pdf"), ["image/*"], false],
  [f("flat.SVG", ""), ["image/*", ".svg"], true], [f("flat.svg", ""), ["image/*"], false],
  [f("a.png", "imagex/png"), ["image/*"], false], [f("notes", ""), ["image/*", ".svg"], false],
])("%o with %o", (file, accept, want) => expect(accepts(file, accept)).toBe(want))

const png = f("dress.png", "image/png"), pdf = f("notes.pdf", "application/pdf")
it("picks the first accepted file, wherever it is in the list", () => {
  expect(pickFile([pdf, png], ["image/*"])).toBe(png)
  expect(pickFile([pdf], ["image/*"])).toBeUndefined()
})
it.each([
  ["text with a picture of it, in a field, stays a text paste", [png], true, true, undefined],
  ["a picture alone is taken even from a field", [png], true, false, png],
  ["outside a field the picture is taken", [png], false, true, png],
  ["a rejected file is left alone", [pdf], false, false, undefined],
])("paste: %s", (_n, files, inField, hasText, want) => expect(pastedFile(files, ["image/*"], inField, hasText)).toBe(want))
