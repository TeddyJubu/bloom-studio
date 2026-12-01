import type { CSSProperties, ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Pictures in covers/ are real results of these tools, or the images they were made from. Keep it that way: a drawn "after" promises the wrong thing. */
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

const COVERS: Record<string, { hue: number; art: ReactNode; wide?: boolean }> = {
  "text-to-image": { hue: 60, art: pair(words("Double-breasted camel wool coat, horn buttons"), cell(c("coat"))) },
  collage: { hue: 230, art: pair(cell(<>
    <span className="cover-clip a">{c("slip")}</span><span className="cover-clip b">{c("print")}</span><span className="cover-clip c">{c("wrap")}</span>
  </>, "bare"), cell(c("collage"))) },
  "style-fusion": { hue: 290, art: pair(cells([whole("wrap"), c("villa")], "stack"), cell(c("fusion"))) },
  "style-extension": { hue: 250, art: pair(cell(c("wrap")), cells([whole("extension-1"), whole("extension-2")], "stack")) },
  redesign: { hue: 340, art: pair(cell(c("wrap")), cell(c("redesign"))) },
  silhouette: { hue: 70, art: pair(cell(c("coat")), cell(c("silhouette"))) },
  "back-view": { hue: 170, art: pair(cell(<>{c("coat")}<b className="cover-tag">Front</b></>), cell(<>{c("back")}<b className="cover-tag">Back</b></>)) },
  "matching-set": { hue: 45, art: pair(cell(c("coat")), cells([c("set-1"), c("set-2"), c("set-3"), c("set-4")], "quad")) },
  "sketch-print": { hue: 220, art: pair(cell(<>{flat("wrap")}{swatch("covers/print.jpg")}</>), cell(c("sketch-print"))) },
  "sketch-fabric": { hue: 250, art: pair(cell(<>{flat("slip")}{swatch("covers/denim.jpg")}</>), cell(c("sketch-fabric"))) },
  "fabric-swap": { hue: 90, art: pair(cell(<>{c("coat")}{swatch("covers/tweed.jpg")}</>), cell(c("fabric-swap"))) },
  "pattern-maker": { hue: 260, art: pair(words("Small blue cornflowers on cream"), cell(c("print"))) },
  "image-editor": { hue: 240, art: pair(cell(c("ava")), cell(c("image-editor"))) },
  extractor: { hue: 165, art: pair(cell(c("ava")), cell(c("extractor"))) },
  "background-remover": { hue: 300, art: pair(cell(c("wrap")), cell(photo("covers/background-remover.png"), "checks")) },
  "background-changer": { hue: 130, art: pair(cell(c("ava")), cell(c("background-changer"))) },
  extender: { hue: 280, wide: true, art: <>{c("extender")}<span className="cover-original" /></> },
  upscaler: { hue: 80, wide: true, art: <><span className="cover-close">{c("upscaler", "50% 45%")}<span className="cover-before">{c("upscaler-before", "50% 45%")}</span></span><span className="cover-divider" /></> },
  illustration: { hue: 160, art: pair(cell(c("ava")), cell(c("illustration"))) },
  "try-on": { hue: 310, art: pair(cell(<>{c("wrap")}<span className="cover-face"><img src="fashion/model-zara.png" alt="" loading="lazy" draggable={false} /></span></>), cell(photo("fashion/tryon-zara-wrap.png"))) },
  campaign: { hue: 50, art: pair(cell(c("wrap")), cell(c("campaign"))) },
  catalog: { hue: 265, art: pair(cell(c("wrap")), cells([photo("fashion/tryon-zara-wrap.png"), <span className="cover-zoom">{photo("fashion/tryon-zara-wrap.png")}</span>], "stack")) },
  "dress-to-sketch": { hue: 180, art: pair(cell(c("slip")), cell(flat("slip"))) },
  "sketch-to-dress": { hue: 295, art: pair(cell(flat("wrap")), cell(c("wrap"))) },
}
/** For tools without their own art: no before or after that could promise the wrong thing. */
const PLAIN = { hue: 270, wide: false, art: <>{cell(swatch("fashion/fabric-gingham.svg"), "card")}{cell(flat("slip"))}</> }

/** Decorative: the card's text says what the tool does. */
export function ToolCover({ id }: { id: string }) {
  const { hue, art, wide } = (Object.hasOwn(COVERS, id) ? COVERS[id] : undefined) ?? PLAIN
  return <div aria-hidden className={cn("tool-cover", wide && "wide")} style={{ "--hue": hue } as CSSProperties}>{art}</div>
}
