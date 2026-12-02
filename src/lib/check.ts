import { readApiKeys, usesStudioFal } from "./api-keys"
import { checkWith } from "./haiku-check.mjs"
import { serverUrl } from "./urls"

/**
 * Null when the picture passes, else what's wrong. Uses your own Claude key, or the studio server's on a shared login.
 * With neither, or if the check itself fails, nothing is checked: a paid picture is never held back by the checker.
 */
export async function checkImage(result: string, request: string, inputs: string[] = []): Promise<string | null> {
  try {
    const apiKey = readApiKeys().claude
    if (apiKey) {
      const { default: Anthropic } = await import("@anthropic-ai/sdk")
      // The key belongs to the one person using this browser, as for Enhance prompt.
      return await checkWith(new Anthropic({ apiKey, dangerouslyAllowBrowser: true }), { result, request, inputs })
    }
    if (!usesStudioFal()) return null
    const res = await fetch(`${serverUrl()}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result, request, inputs }),
      signal: AbortSignal.timeout(60_000),
    })
    return res.ok ? ((await res.json()) as { problem?: string | null }).problem ?? null : null
  } catch (e) {
    console.warn("Couldn't check the picture:", e)
    return null
  }
}

/** Shows the rejected picture's problem, with a button to see it. */
export async function rejected(src: string, problem: string, again: boolean) {
  const { toast } = await import("@/components/ui/toast")
  toast({
    message: again ? "That one came out wrong. Making it again." : "Still not right after a second try. Kept the last one.",
    description: problem,
    state: "warning",
    lifetime: 15_000,
    action: { label: "See it", run: () => void see(src) },
  })
}

// Browsers won't open a data: URL in a new tab, so hand it over as a blob.
async function see(src: string) {
  const url = src.startsWith("data:") ? URL.createObjectURL(await (await fetch(src)).blob()) : src
  window.open(url, "_blank", "noopener")
}
