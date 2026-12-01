import { afterEach, expect, it, vi } from "vitest"
import { loadPexels, readPexels } from "./pexels"
import { checkRights } from "./rights"
afterEach(() => vi.unstubAllGlobals())
it.each([
  [null, 0], ["{", 0], ['{"a":1}', 0], ["[null]", 0],
  ['[{"id":"p1","kind":"model","name":"N","src":"n.jpg"}]', 0],
  ['[{"id":"p1","kind":"model","name":"N","src":"n.jpg","rights":{"basis":"licensed","confirmed":true}},null]', 1],
])("reads %s", (stored, n) => {
  vi.stubGlobal("localStorage", { getItem: () => stored })
  expect(readPexels()).toHaveLength(n)
})

it("loads models without claiming the person's consent", async () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"pexels":"k"}', setItem: () => {} })
  vi.stubGlobal("fetch", async () => ({ ok: true, status: 200, json: async () => ({ photos: [{ id: 1, url: "https://www.pexels.com/photo/1/", photographer: "N", src: { large: "n.jpg" } }] }) }))
  const [model] = await loadPexels()
  expect(model.rights).toMatchObject({ credit: "Photo by N on Pexels", license: "Pexels License" })
  expect(checkRights(model)).toMatchObject({ allowed: false, label: "Needs consent" })
})
