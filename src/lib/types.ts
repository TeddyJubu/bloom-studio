export type Kind = "dress" | "model" | "sketch" | "look" | "fabric"
export type Basis = "own" | "licensed" | "public-domain" | "web" | "generated"
export type Tone = "ok" | "warn" | "blocked"
export type ToolId = "try-on" | "campaign" | "catalog" | "dress-to-sketch" | "sketch-to-dress"
export interface Rights { basis: Basis; confirmed: boolean; credit?: string; license?: string; sourceUrl?: string; personConsent?: boolean }
export interface Asset { id: string; kind: Kind; name: string; src: string; rights: Rights; aiGenerated: boolean
  derivedFrom?: string[]; demoKey?: string; note?: string; styles?: string[]; collection?: string; archivedAt?: string }
export interface RightsCheck { allowed: boolean; label: string; tone: Tone; reason?: string }
export interface ToolResult { asset: Asset | null; demo: boolean; message?: string }
export interface Shot { scene: string; pose: string; framing: string }
export interface HistoryItem { id: string; prompt: string; src: string; ratio: string; createdAt: string }
export interface Settings { ratio: string; style: string; count: number; strength: number; seed: string }
export interface Scene { id: string; name: string; sky: [string, string]; ground: [string, string]; horizon: number }
export interface Subject { x: number; y: number; w: number; h: number }
