export function nextIndex(key: string, index: number, count: number, orientation: "vertical" | "horizontal"): number | null {
  if (!count) return null
  if (key === "Home") return 0
  if (key === "End") return count - 1
  const [back, forward] = orientation === "vertical" ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"]
  return key === back ? (index - 1 + count) % count : key === forward ? (index + 1) % count : null
}
