import type { Asset } from "@/lib/types"

export interface RealTimeDesignProps {
  /** Sketch picked in the library, to draw over. */
  sketch?: Asset
  connected: boolean
  onSave: (asset: Asset) => void
}
export function RealTimeDesign(_props: RealTimeDesignProps) { return null }
