import { expect, it } from "vitest"
import { nextIndex } from "./keys"
it.each<[string, number, number, "vertical" | "horizontal", number | null]>([
  ["ArrowDown", 0, 5, "vertical", 1], ["ArrowUp", 0, 5, "vertical", 4], ["ArrowDown", 4, 5, "vertical", 0],
  ["ArrowRight", 1, 3, "horizontal", 2], ["ArrowLeft", 0, 3, "horizontal", 2], ["Home", 3, 5, "vertical", 0], ["End", 0, 5, "vertical", 4],
  ["ArrowRight", 0, 5, "vertical", null], ["ArrowDown", 0, 3, "horizontal", null], ["a", 0, 5, "vertical", null], ["End", 0, 0, "vertical", null],
])("%s at %i of %i, %s", (k, i, n, o, want) => expect(nextIndex(k, i, n, o)).toBe(want))
