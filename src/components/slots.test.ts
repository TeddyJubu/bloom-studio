import { expect, it } from "vitest"
import type { Slot } from "../lib/tools/contract"
import type { Asset, Kind } from "../lib/types"
import { inOrder, resolvePicks, slotFor } from "./slots"

const asset = (id: string, kind: Kind, over: Partial<Asset> = {}): Asset => ({ id, kind, name: id, src: id, aiGenerated: false, rights: { basis: "own", confirmed: true }, ...over })
const slot = (key: string, kinds: Kind[], optional?: boolean): Slot => ({ key, label: key, kinds, optional })
const library = [asset("web", "dress", { rights: { basis: "web", confirmed: false } }), asset("d1", "dress"), asset("d2", "dress"), asset("f", "fabric")]
const tool = { inputs: [slot("a", ["dress"]), slot("b", ["dress", "fabric"]), slot("c", ["fabric"], true)] }

it("fills the target when it takes the kind, else the first slot that does", () => {
  expect(slotFor(tool, "dress")?.key).toBe("a")
  expect(slotFor(tool, "dress", "b")?.key).toBe("b")
  expect(slotFor(tool, "dress", "c")?.key).toBe("a")
  expect(slotFor(tool, "fabric", "a")?.key).toBe("b")
  expect(slotFor(tool, "look", "a")).toBeUndefined()
})
it("defaults required slots to different usable images and leaves optional ones empty", () => {
  expect(resolvePicks(tool, {}, library)).toEqual({ a: library[1], b: library[2] })
  expect(resolvePicks(tool, {}, [library[0]])).toEqual({})
})
it("keeps picks, blocked ones too, so their reason can be shown", () => {
  expect(resolvePicks(tool, { a: "web", c: "f" }, library)).toEqual({ a: library[0], b: library[1], c: library[3] })
})
it("ignores picks that are gone or no longer fit", () => {
  expect(resolvePicks(tool, { a: "gone", b: "f", c: "d1" }, library)).toEqual({ a: library[1], b: library[3] })
})
it("leaves explicitly invalidated required picks empty", () => {
  expect(resolvePicks(tool, { a: undefined }, library)).toEqual({ b: library[1] })
})
it("lists images in slot order, once each", () => {
  expect(inOrder(tool, { c: library[3], a: library[1], b: library[3] }).map((a) => a.id)).toEqual(["d1", "f"])
})
