// Haiku 5.5 looks at a finished picture and says whether it does what the generator was asked.
// Shared by the browser (the person's own Claude key) and the studio server (its key, for shared logins).

export const CHECKER = "claude-haiku-5-5"

const SYSTEM = `You check pictures made by an image generator for a fashion studio. You get the request the generator was given, any images it was given, and the picture it made, which always comes last.

Fail the picture only for a clear miss a designer would reject: something the request asks for that isn't there, something it says not to do that was done, the wrong garment, colour or number of items, a detail the request says to keep that changed, extra or missing limbs or fingers, garbled lettering, or a subject cut off at the edge. Don't fail it for taste, small differences in light, or anything the request doesn't mention.

If it fails, say what's wrong in one short sentence a designer would understand, without quoting the request. If it passes, leave problem empty.`

const VERDICT = {
  type: "object",
  properties: { ok: { type: "boolean" }, problem: { type: "string" } },
  required: ["ok", "problem"],
  additionalProperties: false,
}

const IMAGE = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/
const image = (src) => {
  const m = IMAGE.exec(src)
  return m ? { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } } : { type: "image", source: { type: "url", url: src } }
}
/** Only pictures Claude can read: data URLs of a known type, or https links. */
const readable = (src) => typeof src === "string" && (IMAGE.test(src) || src.startsWith("https://"))

/**
 * Resolves to null when the picture passes (or can't be judged), else one sentence saying what's wrong.
 * `client` is an Anthropic SDK client.
 */
export async function checkWith(client, { result, request, inputs = [] }) {
  if (!readable(result)) return null
  const given = inputs.filter(readable)
  const content = [
    ...given.flatMap((src, i) => [{ type: "text", text: `Image ${i + 1} given to the generator:` }, image(src)]),
    { type: "text", text: `The request:\n${request}\n\nThe picture it made:` },
    image(result),
  ]
  const res = await client.messages.create({
    model: CHECKER,
    max_tokens: 2000, // Thinking counts towards this.
    output_config: { effort: "low", format: { type: "json_schema", schema: VERDICT } },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  })
  // A refusal or a cut-off answer is no verdict: never hold back a paid picture over it.
  if (res.stop_reason !== "end_turn") return null
  const verdict = JSON.parse(res.content.map((b) => (b.type === "text" ? b.text : "")).join(""))
  return verdict.ok ? null : verdict.problem.trim() || "It doesn't match the request."
}
