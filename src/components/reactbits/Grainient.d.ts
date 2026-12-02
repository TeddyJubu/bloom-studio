// Types for Grainient.jsx, copied unchanged from React Bits (JavaScript + CSS variant).
import type { CSSProperties, HTMLAttributes } from "react"

export interface GrainientProps extends Omit<HTMLAttributes<HTMLDivElement>, "style"> {
  colors?: string[]
  type?: "linear" | "radial"
  angle?: number
  bands?: number
  speed?: number
  flow?: number
  scale?: number
  softness?: number
  silk?: number
  grainAmount?: number
  grainSize?: number
  grainAnimated?: boolean
  contrast?: number
  saturation?: number
  variation?: number
  interactive?: boolean
  stir?: number
  clickSwirl?: boolean
  intro?: boolean
  lightMode?: boolean
  dpr?: number
  style?: CSSProperties
}

declare const Grainient: (props: GrainientProps) => JSX.Element
export default Grainient
