import type { Asset } from "./types"
export function readPexels(): Asset[] {
  try { const v = JSON.parse(localStorage.getItem("image-studio:pexels-avatars:v1") ?? "[]"); return Array.isArray(v) ? v : [] }
  catch { return [] }
}
export async function loadPexels(): Promise<Asset[]> {
  throw Error("Add VITE_PEXELS_API_KEY to .env.local to load the Pexels models.")
}
