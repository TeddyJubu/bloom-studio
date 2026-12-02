import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Pictures in covers/ are samples made with gen-image to show what each tool does, each card with its own subject so the gallery doesn't repeat. */
const photo = (src: string, position?: string) => <img src={src} alt="" loading="lazy" draggable={false} className="cover-photo" style={{ objectPosition: position }} />
const c = (name: string, position?: string) => photo(`covers/${name}.jpg`, position)
const flat = (g: "slip" | "wrap") => <img src={`fashion/sketch-${g}.svg`} alt="" loading="lazy" draggable={false} className="cover-flat" />
const swatch = (src: string) => <img src={src} alt="" loading="lazy" draggable={false} className="cover-swatch" />
/** The whole picture, for cells that aren't its shape. */
const whole = (name: string) => <span className="cover-whole">{c(name)}</span>
const cell = (children: ReactNode, className?: string) => <span className={cn("cover-cell", className)}>{children}</span>
const cells = (list: ReactNode[], className: string) => cell(<>{list.map((x, i) => <span key={i} className="cover-cell">{x}</span>)}</>, className)
const words = (text: string) => cell(<span className="cover-prompt">{text}<i /></span>)
const ARROW = <span className="cover-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span>
/** Before on the left, after on the right. */
const pair = (from: ReactNode, to: ReactNode) => <>{from}{to}{ARROW}</>

const COVERS: Record<string, { art: ReactNode; wide?: boolean }> = {
  "text-to-image": { art: pair(words("Cropped black leather biker jacket, silver zips"), cell(c("jacket"))) },
  collage: { art: pair(cell(<>
    <span className="cover-clip a">{c("knit")}</span><span className="cover-clip b">{c("lemons")}</span><span className="cover-clip c">{c("tote")}</span>
  </>, "bare"), cell(c("collage"))) },
  "style-fusion": { art: pair(cells([whole("denim-jacket"), c("ink")], "stack"), cell(c("fusion"))) },
  "style-extension": { art: pair(cell(c("gown")), cells([whole("extension-1"), whole("extension-2")], "stack")) },
  redesign: { art: pair(cell(c("shirt")), cell(c("redesign"))) },
  silhouette: { art: pair(cell(c("coat")), cell(c("silhouette"))) },
  "back-view": { art: pair(cell(<>{c("jacket")}<b className="cover-tag photo-tag stamp">Front</b></>), cell(<>{c("back")}<b className="cover-tag photo-tag stamp">Back</b></>)) },
  turnaround: { art: pair(cell(c("knit")), cells([whole("views-side"), whole("views-back")], "stack")) },
  "multi-angle": { art: pair(cell(c("ava")), cells([c("angle-right"), c("angle-left")], "stack")) },
  "matching-set": { art: pair(cell(c("coat")), cells([c("set-1"), c("set-2"), c("set-3"), c("set-4")], "quad")) },
  "sketch-print": { art: pair(cell(<>{flat("wrap")}{swatch("covers/print.jpg")}</>), cell(c("sketch-print"))) },
  "sketch-fabric": { art: pair(cell(<>{flat("slip")}{swatch("covers/denim.jpg")}</>), cell(c("sketch-fabric"))) },
  "fabric-swap": { art: pair(cell(<>{c("blazer")}{swatch("covers/tartan-red.jpg")}</>), cell(c("fabric-swap"))) },
  "pattern-maker": { art: pair(words("Lemons and blossoms on terracotta"), cell(c("lemons"))) },
  "pattern-extractor": { art: pair(cell(c("ikat")), cell(c("pattern-extractor"))) },
  "pattern-extension": { art: pair(cell(c("cherries")), cell(c("pattern-extension"))) },
  "pattern-fusion": { art: pair(cells([c("deco"), c("peony")], "stack"), cell(c("pattern-fusion"))) },
  "pattern-modification": { art: pair(cell(c("poppy")), cell(c("pattern-modification"))) },
  "pattern-texture": { art: pair(cell(c("folk")), cell(c("pattern-texture"))) },
  "magic-eraser": { art: pair(cell(c("magic-eraser-before")), cell(c("magic-eraser"))) },
  "smart-recolor": { art: pair(cell(c("mustard")), cell(c("smart-recolor"))) },
  "watermark-removal": { art: pair(cell(c("watermark-removal-before")), cell(c("watermark-removal"))) },
  "image-editor": { art: pair(cell(c("leo")), cell(c("image-editor"))) },
  extractor: { art: pair(cell(c("mei")), cell(c("extractor"))) },
  "background-remover": { art: pair(cell(c("wrap")), cell(photo("covers/background-remover.png"), "checks")) },
  "white-background": { art: pair(cell(c("tote")), cell(c("white-background"))) },
  "background-changer": { art: pair(cell(c("kofi")), cell(c("background-changer"))) },
  extender: { wide: true, art: <>{c("extender")}<span className="cover-original" /></> },
  upscaler: { wide: true, art: <><span className="cover-close">{c("upscaler", "50% 45%")}<span className="cover-before">{c("upscaler-before", "50% 45%")}</span></span><span className="cover-divider" /></> },
  illustration: { art: pair(cell(c("rosa")), cell(c("illustration"))) },
  "try-on": { art: pair(cell(<>{c("wrap")}<span className="cover-face"><img src="fashion/model-zara.png" alt="" loading="lazy" draggable={false} /></span></>), cell(photo("fashion/tryon-zara-wrap.png"))) },
  campaign: { art: pair(cell(c("denim-jacket")), cell(c("campaign"))) },
  catalog: { art: pair(cell(c("gown")), cell(c("catalog"))) },
  "dress-to-sketch": { art: pair(cell(c("slip")), cell(flat("slip"))) },
  "sketch-clean": { art: pair(cell(c("sketch-clean-before")), cell(c("sketch-clean"))) },
  "sketch-to-dress": { art: pair(cell(flat("wrap")), cell(c("wrap"))) },
}
/** For tools without their own art: no before or after that could promise the wrong thing. */
const PLAIN = { wide: false, art: <>{cell(swatch("fashion/fabric-gingham.svg"), "card")}{cell(flat("slip"))}</> }

/** Decorative: the card's text says what the tool does. */
export function ToolCover({ id }: { id: string }) {
  const { art, wide } = (Object.hasOwn(COVERS, id) ? COVERS[id] : undefined) ?? PLAIN
  return <div aria-hidden className={cn("tool-cover", wide && "wide")}>{art}</div>
}
