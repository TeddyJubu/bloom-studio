import { expect, it } from "vitest"
import { binarize } from "./compose-mask"
it("binarize: any stroke becomes white, the rest black, all opaque", () => {
  expect([...binarize(new Uint8ClampedArray([9, 9, 9, 0, 200, 0, 0, 30]))]).toEqual([0, 0, 0, 255, 255, 255, 255, 255])
})
