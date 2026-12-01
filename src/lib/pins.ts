const STORE = "image-studio:pins:v1"

/** Tool ids in the order they were pinned. Ids of tools that no longer exist are kept but not shown. */
export function readPins(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]")
    return Array.isArray(v) ? [...new Set(v.filter((id): id is string => typeof id === "string" && id !== ""))] : []
  } catch { return [] }
}
/** False when the browser won't store them. */
export function savePins(pins: string[]): boolean {
  try { localStorage.setItem(STORE, JSON.stringify(pins)); return true }
  catch { return false }
}
export const togglePin = (pins: string[], id: string) => (pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id])
