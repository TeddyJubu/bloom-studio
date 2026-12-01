import { design } from "./design"
import { existing } from "./existing"
import { fabric } from "./fabric"
import { image } from "./image"

// Real-Time Design is switched off for now. To bring it back, add ...realtime (from "./realtime") first.
export const TOOLBOX = [...design, ...fabric, ...image, ...existing]
export const toolById = (id: string) => TOOLBOX.find((t) => t.id === id)
export * from "./contract"
