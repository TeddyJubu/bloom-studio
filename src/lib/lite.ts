/**
 * Whether the page backdrops should stay cheap: a touch screen (phones and tablets, where every redraw costs battery),
 * a reduced-data preference, or the browser's data saver. Then Grainient holds still and SkyDither draws at 1x.
 */
export function liteBackdrop(): boolean {
  if (typeof window === "undefined") return false
  const media = (query: string) => !!window.matchMedia?.(query).matches
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return media("(pointer: coarse)") || media("(prefers-reduced-data: reduce)") || connection?.saveData === true
}
