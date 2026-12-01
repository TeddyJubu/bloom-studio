import type { Asset, HistoryItem, Kind, Scene, Settings, Shot, Subject, ToolId } from "./types"

export const HISTORY: HistoryItem[] = [
  { id: "lavender-field", prompt: "Woman in a mustard raincoat standing in a misty lavender field at dawn", src: "images/generated.png", ratio: "4:5", createdAt: "Just now" },
  { id: "portrait", prompt: "Close-up portrait, red hair, mustard raincoat, lavender bokeh", src: "images/generated-4.png", ratio: "1:1", createdAt: "4 min ago" },
  { id: "villa", prompt: "Tuscan hilltop villa with cypress trees at dawn, pastel sky", src: "images/generated-5.png", ratio: "1:1", createdAt: "12 min ago" },
  { id: "vase", prompt: "Ceramic vase with dried lavender on a linen table, window light", src: "images/generated-1.png", ratio: "1:1", createdAt: "25 min ago" },
  { id: "neon", prompt: "Yellow raincoat under neon signs in the rain, wet pavement", src: "images/generated-3.png", ratio: "1:1", createdAt: "1 h ago" },
  { id: "perfume", prompt: "Glass perfume bottle on a pale lilac background, soft shadows", src: "images/generated-2.png", ratio: "1:1", createdAt: "Yesterday" },
]

export const RATIOS: { value: string; aspect: number; glyph: [number, number] }[] = [
  { value: "1:1", aspect: 1, glyph: [14, 14] },
  { value: "4:5", aspect: 0.8, glyph: [12, 15] },
  { value: "3:2", aspect: 1.5, glyph: [18, 12] },
  { value: "16:9", aspect: 1.7777777777777777, glyph: [20, 11] },
]

export const STYLES: { value: string; label: string; filter: string }[] = [
  { value: "cinematic", label: "Cinematic", filter: "none" },
  { value: "film", label: "Film", filter: "sepia(.35) contrast(1.05) saturate(1.1)" },
  { value: "noir", label: "Noir", filter: "grayscale(1) contrast(1.25)" },
  { value: "pastel", label: "Pastel", filter: "saturate(.6) brightness(1.12) hue-rotate(-10deg)" },
]

export const DEFAULT_SETTINGS: Settings = { ratio: "4:5", style: "cinematic", count: 1, strength: 7.5, seed: "48213" }

export const LIBRARY: Asset[] = [
  { id: "model-ava", kind: "model", name: "Ava", src: "fashion/model-ava.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, demoKey: "ava", note: "Synthetic model", wears: ["long sleeves", "full-length trousers"], collection: "studio" },
  { id: "model-mei", kind: "model", name: "Mei", src: "fashion/model-mei.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, demoKey: "mei", note: "Synthetic model", wears: ["long sleeves", "ankle-length trousers"], collection: "studio" },
  { id: "model-zara", kind: "model", name: "Zara", src: "fashion/model-zara.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, demoKey: "zara", note: "Synthetic model", wears: ["short sleeves", "full-length trousers"], collection: "studio" },
  { id: "dress-slip", kind: "dress", name: "Emerald slip", src: "fashion/dress-slip.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, demoKey: "slip" },
  { id: "dress-wrap", kind: "dress", name: "Lavender wrap", src: "fashion/dress-wrap.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, demoKey: "wrap" },
  { id: "sketch-wrap", kind: "sketch", name: "Wrap dress flat", src: "fashion/sketch-wrap.svg", rights: { basis: "own", confirmed: true, credit: "Studio sketchbook" }, aiGenerated: false, demoKey: "wrap" },
  { id: "fabric-floral", kind: "fabric", name: "Poppy floral", src: "fashion/fabric-floral.svg", rights: { basis: "own", confirmed: true }, aiGenerated: false, note: "Studio swatch" },
  { id: "fabric-gingham", kind: "fabric", name: "Lilac gingham", src: "fashion/fabric-gingham.svg", rights: { basis: "own", confirmed: true }, aiGenerated: false, note: "Studio swatch" },
  { id: "fabric-tweed", kind: "fabric", name: "Herringbone tweed", src: "fashion/fabric-tweed.svg", rights: { basis: "own", confirmed: true }, aiGenerated: false, note: "Studio swatch" },
  { id: "fabric-denim", kind: "fabric", name: "Indigo denim", src: "fashion/fabric-denim.svg", rights: { basis: "own", confirmed: true }, aiGenerated: false, note: "Studio swatch" },
  { id: "look-ava-slip", kind: "look", name: "Ava in Emerald slip", src: "fashion/tryon-ava-slip.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, derivedFrom: ["dress-slip", "model-ava"] },
  { id: "look-zara-wrap", kind: "look", name: "Zara in Lavender wrap", src: "fashion/tryon-zara-wrap.png", rights: { basis: "generated", confirmed: true }, aiGenerated: true, derivedFrom: ["dress-wrap", "model-zara"] },
]

export const TOOLS: { id: ToolId; name: string; description: string; provider: string }[] = [
  { id: "try-on", name: "Mockup", description: "Put a design on a reusable avatar", provider: "Try-on model" },
  { id: "campaign", name: "Campaign", description: "Place a design in a scene", provider: "Scene model" },
  { id: "catalog", name: "Catalog", description: "On-model shot with pose and framing", provider: "Try-on model" },
  { id: "dress-to-sketch", name: "Dress → Sketch", description: "Vector technical flat from a photo", provider: "Arrow" },
  { id: "sketch-to-dress", name: "Sketch → Dress", description: "Realistic garment from a sketch", provider: "Render model" },
]

export const TOOL_INPUTS: Record<ToolId, { kind: Kind; label: string }[]> = { "try-on": [{ kind: "dress", label: "Design" }, { kind: "model", label: "Avatar" }], campaign: [{ kind: "dress", label: "Design" }], catalog: [{ kind: "dress", label: "Design" }, { kind: "model", label: "Avatar" }], "dress-to-sketch": [{ kind: "dress", label: "Dress" }], "sketch-to-dress": [{ kind: "sketch", label: "Sketch" }] }

export const SCENES: Scene[] = [
  { id: "rooftop", name: "Rooftop, golden hour", sky: ["#f7d3a1", "#e98f6f"], ground: ["#7a655b", "#4c3d37"], horizon: 0.7 },
  { id: "dunes", name: "Desert dunes", sky: ["#f5ead6", "#ecc79a"], ground: ["#dca46c", "#b97a45"], horizon: 0.66 },
  { id: "gallery", name: "White gallery", sky: ["#f4f1ec", "#e8e3db"], ground: ["#d8d1c6", "#c4bbae"], horizon: 0.74 },
  { id: "night", name: "City at night", sky: ["#1c2240", "#47386a"], ground: ["#2a2833", "#17161c"], horizon: 0.72 },
]

export const POSES: { id: string; name: string }[] = [
  { id: "front", name: "Front" },
  { id: "three-quarter", name: "¾ turn" },
  { id: "walking", name: "Walking" },
  { id: "hand-on-hip", name: "Hand on hip" },
]

export const FRAMINGS: { id: string; name: string; from: number; to: number }[] = [
  { id: "full", name: "Full body", from: 0, to: 1 },
  { id: "knee-up", name: "Knee up", from: 0, to: 0.74 },
  { id: "waist-up", name: "Waist up", from: 0, to: 0.48 },
  { id: "detail", name: "Detail", from: 0.22, to: 0.58 },
]

export const DEFAULT_SHOT: Shot = { scene: "rooftop", pose: "front", framing: "full" }

export const DEMO: {
  tryOn: Record<string, string | undefined>
  subject: Record<string, Subject | undefined>
  sketch: Record<string, string | undefined>
  dress: Record<string, string | undefined>
} = { tryOn: { "ava+slip": "fashion/tryon-ava-slip.png", "zara+wrap": "fashion/tryon-zara-wrap.png" }, subject: { "ava+slip": { x: 0.28, y: 0.07, w: 0.44, h: 0.865 }, "zara+wrap": { x: 0.41, y: 0.045, w: 0.18, h: 0.92 } }, sketch: { slip: "fashion/sketch-slip.svg", wrap: "fashion/sketch-wrap.svg" }, dress: { slip: "fashion/dress-slip.png", wrap: "fashion/dress-wrap.png" } }

export const RUN_LABEL: Record<ToolId, string> = { "try-on": "Try it on", campaign: "Make campaign image", catalog: "Make catalog shot", "dress-to-sketch": "Make vector sketch", "sketch-to-dress": "Render dress" }

export const NOTE_PLACEHOLDER: Partial<Record<ToolId, string>> = { "sketch-to-dress": "Fabric and colour, e.g. lavender linen (no brand names or logos)", campaign: "Art direction, e.g. warm light, wind in the hem" }
