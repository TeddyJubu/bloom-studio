/** Same shape as StyleOption in runner.ts. */
interface StyleOption { label: string; colour: string; note: string }

export const COLOURS = [
  { name: "sage", hex: "#9caf88" },
  { name: "lavender", hex: "#b7a9d6" },
  { name: "ivory", hex: "#f4efe3" },
  { name: "black", hex: "#1c1c1c" },
  { name: "navy", hex: "#1f2a4d" },
  { name: "burgundy", hex: "#6d1f33" },
  { name: "terracotta", hex: "#c2684a" },
  { name: "mustard", hex: "#d1a03a" },
  { name: "blush", hex: "#e8c4c0" },
  { name: "emerald", hex: "#1f7a5c" },
  { name: "sky blue", hex: "#9cc3e0" },
  { name: "chocolate", hex: "#4e342e" },
]
export const FABRICS = ["silk satin", "linen", "cotton poplin", "wool crepe", "velvet", "chiffon", "organza", "jersey"]

const pick = <T>(list: T[], random: () => number) => list[Math.floor(random() * list.length)]
export function randomOption(random: () => number = Math.random): StyleOption {
  const { name, hex } = pick(COLOURS, random)
  const note = `${name} ${pick(FABRICS, random)}`
  return { label: note[0].toUpperCase() + note.slice(1), colour: hex, note }
}
