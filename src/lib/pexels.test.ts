import { afterEach, expect, it, vi } from "vitest"
import { readPexels } from "./pexels"
afterEach(() => vi.unstubAllGlobals())
it.each([
  [null, 0], ["{", 0], ['{"a":1}', 0], ["[null]", 0],
  ['[{"id":"p1","kind":"model","name":"N","src":"n.jpg"}]', 0],
  ['[{"id":"p1","kind":"model","name":"N","src":"n.jpg","rights":{"basis":"licensed","confirmed":true}},null]', 1],
])("reads %s", (stored, n) => {
  vi.stubGlobal("localStorage", { getItem: () => stored })
  expect(readPexels()).toHaveLength(n)
})
