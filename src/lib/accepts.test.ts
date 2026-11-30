import { expect, it } from "vitest"
import { accepts } from "./accepts"
const f = (name: string, type: string) => ({ name, type })
it.each([
  [f("a.png", "image/png"), ["image/*"], true], [f("a.pdf", "application/pdf"), ["image/*"], false],
  [f("flat.SVG", ""), ["image/*", ".svg"], true], [f("flat.svg", ""), ["image/*"], false],
  [f("a.png", "imagex/png"), ["image/*"], false], [f("notes", ""), ["image/*", ".svg"], false],
])("%o with %o", (file, accept, want) => expect(accepts(file, accept)).toBe(want))
