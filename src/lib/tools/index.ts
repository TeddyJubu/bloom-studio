import { design } from "./design"
import { existing } from "./existing"
import { fabric } from "./fabric"
import { image } from "./image"
import { realtime } from "./realtime"

export const TOOLBOX = [...realtime, ...design, ...fabric, ...image, ...existing]
export const toolById = (id: string) => TOOLBOX.find((t) => t.id === id)
export * from "./contract"
