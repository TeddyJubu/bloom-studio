import { expect, it, vi } from "vitest"
import { CHECKER, checkWith } from "./haiku-check.mjs"

const answer = (text: string, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "text", text }] })
const client = (reply: ReturnType<typeof answer>) => {
  const create = vi.fn(async (_params: object) => reply)
  return { create, client: { messages: { create } } }
}

it("asks Haiku at low effort for a JSON verdict, with the inputs first and the result last", async () => {
  const { create, client: c } = client(answer('{"ok":true,"problem":""}'))
  expect(await checkWith(c, { result: "https://fal.media/r.jpg", request: "a green dress", inputs: ["data:image/jpeg;base64,AAA", "pad:x"] })).toBeNull()
  const params = create.mock.calls[0][0] as { model: string; output_config: { effort: string; format: { type: string } }; messages: { content: { type: string; source?: object; text?: string }[] }[] }
  expect(params.model).toBe(CHECKER)
  expect(params.model).toBe("claude-haiku-5-5")
  expect(params.output_config).toMatchObject({ effort: "low", format: { type: "json_schema" } })
  const content = params.messages[0].content
  expect(content.filter((b) => b.type === "image")).toEqual([
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAA" } }, // "pad:x" isn't a picture Claude can read
    { type: "image", source: { type: "url", url: "https://fal.media/r.jpg" } },
  ])
  expect(content.at(-2)?.text).toContain("a green dress")
})
it("returns the problem when the picture fails", async () => {
  const { client: c } = client(answer('{"ok":false,"problem":"The dress is blue, not green."}'))
  expect(await checkWith(c, { result: "https://fal.media/r.jpg", request: "a green dress" })).toBe("The dress is blue, not green.")
})
it("never holds a picture back without a verdict", async () => {
  const { client: refused } = client(answer("", "refusal"))
  expect(await checkWith(refused, { result: "https://fal.media/r.jpg", request: "x" })).toBeNull()
  const { create, client: c } = client(answer('{"ok":false,"problem":"x"}'))
  expect(await checkWith(c, { result: "blob:nope", request: "x" })).toBeNull()
  expect(create).not.toHaveBeenCalled()
})
