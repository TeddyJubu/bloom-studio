import { afterEach, expect, it, vi } from "vitest"
import { readPins, savePins, togglePin } from "./pins"
afterEach(() => vi.unstubAllGlobals())
const stored = (v: string | null) => vi.stubGlobal("localStorage", { getItem: () => v })
it.each<[string | null, string[]]>([
  [null, []], ["", []], ["{", []], ["null", []], ["{}", []], ['"try-on"', []], ["7", []],
  ['["try-on","campaign"]', ["try-on", "campaign"]],
  ['["a",1,null,{},"","a","b"]', ["a", "b"]],
])("reads %s", (v, pins) => { stored(v); expect(readPins()).toEqual(pins) })
it("works when storage is blocked", () => {
  const no = () => { throw Error("blocked") }
  vi.stubGlobal("localStorage", { getItem: no, setItem: no })
  expect(readPins()).toEqual([])
  expect(savePins(["a"])).toBe(false)
})
it("round-trips what it saves", () => {
  let v: string | null = null
  vi.stubGlobal("localStorage", { getItem: () => v, setItem: (_k: string, s: string) => { v = s } })
  expect(savePins(["b", "a"])).toBe(true)
  expect(readPins()).toEqual(["b", "a"])
})
it("toggles without changing the list it was given", () => {
  const pins = ["a"]
  expect(togglePin(pins, "b")).toEqual(["a", "b"])
  expect(togglePin(pins, "a")).toEqual([])
  expect(pins).toEqual(["a"])
})
