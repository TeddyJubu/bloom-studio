// Addresses only, with no app imports, so anything (fal.ts included) can use them without a cycle.
const AGENT_URL_KEY = "image-studio:eve-url:v1"
export const DEFAULT_AGENT_URL = "http://127.0.0.1:2000"

export function readAgentUrl(): string {
  const envUrl = import.meta.env.VITE_AGENT_URL
  if (typeof envUrl === "string" && envUrl.trim()) return envUrl.trim().replace(/\/+$/, "")
  try {
    const stored = localStorage.getItem(AGENT_URL_KEY)
    if (stored && stored.trim()) return stored.trim().replace(/\/+$/, "")
  } catch {
    // Ignore storage access errors.
  }
  return DEFAULT_AGENT_URL
}

/** The studio server (server/history.mjs). Hosted, it shares the agent's address and login; locally it has its own port. */
export function serverUrl() {
  const agent = readAgentUrl()
  return agent === DEFAULT_AGENT_URL ? "http://127.0.0.1:2001" : agent
}
