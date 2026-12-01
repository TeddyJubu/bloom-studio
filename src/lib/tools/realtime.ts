import { provider } from "../provider"
import type { Tool } from "./contract"

export const realtime: Tool[] = [
  {
    id: "real-time", name: "Real-Time Design", groups: ["Garment Design"],
    description: "Draw a garment and see quick drafts beside it, then make a final render. Drafts are rough; neither is a technical flat.",
    inputs: [{ key: "sketch", label: "Sketch to draw over", kinds: ["sketch"], optional: true }], makes: "dress", runLabel: "Final render",
    price: "Drafts about $0.01 each. Final render about $0.04, or up to $0.07 with a fabric note.",
    /** The final render. Here `sketch` is the canvas drawing. */
    async make({ sketch }, { note }) {
      if (!sketch) throw Error("Draw something first.")
      return provider.sketchToDress(sketch, note)
    },
  },
]
