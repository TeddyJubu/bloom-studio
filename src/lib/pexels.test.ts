import { afterEach, expect, it, vi } from "vitest"
import { readPexels } from "./pexels"
afterEach(() => vi.unstubAllGlobals())
it.each([[null, 0], ["{", 0], ['{"a":1}', 0], ['[{"id":"p1"}]', 1]])("reads %s", (stored, n) => {
  vi.stubGlobal("localStorage", { getItem: () => stored })
  expect(readPexels()).toHaveLength(n)
})
