import { expect, it } from "vitest"
import { COLOURS, FABRICS, randomOption } from "./palette"

it("has enough distinct colours and fabrics, each colour a hex", () => {
  expect(COLOURS.length).toBeGreaterThanOrEqual(10)
  expect(FABRICS.length).toBeGreaterThanOrEqual(8)
  expect(new Set(COLOURS.map((c) => c.name)).size).toBe(COLOURS.length)
  expect(new Set(FABRICS).size).toBe(FABRICS.length)
  for (const c of COLOURS) expect(c.hex).toMatch(/^#[0-9a-f]{6}$/)
})
it("picks one of each, the same for the same random", () => {
  expect(randomOption(() => 0)).toEqual({ label: "Sage silk satin", colour: "#9caf88", note: "sage silk satin" })
  const last = `${COLOURS.at(-1)!.name} ${FABRICS.at(-1)}`
  expect(randomOption(() => 0.999999)).toMatchObject({ colour: COLOURS.at(-1)!.hex, note: last })
})
it("draws colour and fabric separately", () => {
  const draws = [0, 0.999999]
  expect(randomOption(() => draws.shift()!).note).toBe(`${COLOURS[0].name} ${FABRICS.at(-1)}`)
})
it("works without an injected random", () => {
  expect(COLOURS.map((c) => c.hex)).toContain(randomOption().colour)
})
