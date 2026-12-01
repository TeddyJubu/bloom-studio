import { readApiKeys } from "./api-keys"

const SYSTEM = `You rewrite prompts for an image generator. Keep the user's subject and intent, and add concrete detail about composition, light, colour, materials and mood. Leave out brand names, logos, and the names of real people or living artists. Reply with only the rewritten prompt: one paragraph, at most 80 words, in the user's language.`

export async function enhancePrompt(prompt: string): Promise<string> {
  const apiKey = readApiKeys().claude
  if (!apiKey) throw Error("Add your Claude API key in Settings.")
  const { default: Anthropic } = await import("@anthropic-ai/sdk")
  // The key belongs to the one person using this browser. Move it to a server before hosting this.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  const res = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 4000, // Thinking counts towards this.
    output_config: { effort: "low" },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  }).catch((e: unknown) => {
    if (e instanceof Anthropic.AuthenticationError) throw Error("Claude rejected the API key. Check it in Settings.")
    if (e instanceof Anthropic.RateLimitError) throw Error("Claude is limiting requests. Wait a moment and try again.")
    if (e instanceof Anthropic.APIConnectionError) throw Error("Couldn't reach Claude. Check your connection.")
    if (e instanceof Anthropic.APIError) throw Error(`Claude: ${e.message}`)
    throw e
  })
  if (res.stop_reason === "refusal") throw Error("Claude declined to rewrite this prompt.")
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim()
  if (!text) throw Error("Claude returned nothing. Try again.")
  return text
}
