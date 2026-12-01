import { afterEach, expect, it, vi } from "vitest"
import { readApiKeys, saveApiKeys } from "./api-keys"
afterEach(() => vi.unstubAllGlobals())

it.each([
  [null, "", "", ""], ["{", "", "", ""], ["null", "", "", ""], ["[]", "", "", ""], ['{"fal":1,"claude":null,"pexels":{}}', "", "", ""],
  // Saved before Pexels was added.
  ['{"fal":"a:b","claude":"sk-ant-x"}', "a:b", "sk-ant-x", ""],
  ['{"fal":"a:b","claude":"sk-ant-x","pexels":"p"}', "a:b", "sk-ant-x", "p"],
])("reads %s", (stored, fal, claude, pexels) => {
  vi.stubGlobal("localStorage", { getItem: () => stored })
  expect(readApiKeys()).toEqual({ fal, claude, pexels })
})
it("reads nothing when storage is blocked", () => {
  vi.stubGlobal("localStorage", { getItem: () => { throw Error("blocked") } })
  expect(readApiKeys()).toEqual({ fal: "", claude: "", pexels: "" })
})
it("saves and reads back, and clears", () => {
  let stored: string | null = null
  vi.stubGlobal("localStorage", { getItem: () => stored, setItem: (_: string, v: string) => { stored = v } })
  expect(saveApiKeys({ fal: "a:b", claude: "sk-ant-x", pexels: "p" })).toBe(true)
  expect(readApiKeys()).toEqual({ fal: "a:b", claude: "sk-ant-x", pexels: "p" })
  saveApiKeys({ fal: "", claude: "", pexels: "" })
  expect(readApiKeys()).toEqual({ fal: "", claude: "", pexels: "" })
})
it("reports a failed save", () => {
  vi.stubGlobal("localStorage", { setItem: () => { throw Error("blocked") } })
  expect(saveApiKeys({ fal: "a:b", claude: "", pexels: "" })).toBe(false)
})
