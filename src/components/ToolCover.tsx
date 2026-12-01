import type { CSSProperties, ReactNode } from "react"
import { cn } from "@/lib/utils"

type Garment = "slip" | "wrap"
const img = (src: string, className?: string, style?: CSSProperties) => <img src={src} alt="" loading="lazy" draggable={false} className={className} style={style} />
const dress = (g: Garment, filter = "", style?: CSSProperties) => img(`fashion/dress-${g}.png`, "cover-dress", { filter: `brightness(1.1) ${filter}`, ...style })
const flat = (g: Garment, style?: CSSProperties) => img(`fashion/sketch-${g}.svg`, "cover-flat", style)
const photo = (src: string, position = "50% 20%", filter?: string) => img(src, "cover-photo", { objectPosition: position, filter })
const LOOK = { slip: "fashion/tryon-ava-slip.png", wrap: "fashion/tryon-zara-wrap.png" }

/** Fabric files arrive from another branch; the colour shows until they load. */
const FABRIC: Record<string, string> = { floral: "#e9b8c4", gingham: "#9db7dc", tweed: "#a7998a", denim: "#5c7ba6" }
const fabric = (name: string): CSSProperties => ({ backgroundColor: FABRIC[name], backgroundImage: `url("fashion/fabric-${name}.svg")` })
const swatch = (name: string, style?: CSSProperties) => <span className="cover-swatch" style={{ ...fabric(name), ...style }} />
/** The garment's shape filled with a fabric, with its folds multiplied on top. */
const clad = (g: Garment, name: string) => (
  <span className={cn("cover-clad", g)} style={fabric(name)}>{img(`fashion/dress-${g}.png`, "cutout")}{img(`fashion/dress-${g}.png`, "folds")}</span>
)

const cell = (children: ReactNode, className?: string) => <span className={cn("cover-cell", className)}>{children}</span>
const line = (children: ReactNode, viewBox = "0 0 100 160", className = "cover-line") => <svg viewBox={viewBox} className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
const ARROW = <span className="cover-arrow">{line(<path d="M5 12h14m-6-6 6 6-6 6" />, "0 0 24 24", "")}</span>
/** Before on the left, after on the right. */
const pair = (from: ReactNode, to: ReactNode) => <>{from}{to}{ARROW}</>

const FLOWER = (x: number, y: number, size = 1) => (
  <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${size})`} stroke="none">
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-8" rx="5.5" ry="8" transform={`rotate(${a})`} fill="#b78ad0" />)}
    <circle r="4.5" fill="#f2c14e" />
  </g>
)
const TILES = [0, 1, 2, 3, 4, 5, 6].flatMap((r) => [0, 1, 2, 3, 4].map((c) => FLOWER(c * 28 + (r % 2) * 14 - 6, r * 26 + 2, 0.8)))
const COAT = "polygon(37% 47%, 43% 36%, 60% 36%, 64% 50%, 64.5% 62%, 62% 67.5%, 38.5% 67.5%, 39% 56%)"
const coat = (after: boolean) => (
  <span className="cover-coat">
    {img("images/generated.png")}
    {after
      ? img("images/generated.png", undefined, { clipPath: COAT, filter: "hue-rotate(160deg) saturate(1.1)" })
      : <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="37,47 43,36 60,36 64,50 64.5,62 62,67.5 38.5,67.5 39,56" /></svg>}
  </span>
)

const COVERS: Record<string, { hue: number; art: ReactNode; wide?: boolean }> = {
  "real-time": { hue: 300, art: pair(
    cell(<>{flat("wrap")}{line(<><path d="M30 92q12-14 20 0t20-2M34 112q10-12 18 0t18-2" stroke="#9b6fc0" strokeWidth="4" /><path d="m78 104 10 22-6 4-10-20z" fill="#2b2b33" stroke="none" /></>)}</>),
    cell(<>{dress("wrap")}<b className="cover-tag">Live</b></>)) },
  "text-to-image": { hue: 160, art: pair(cell(<span className="cover-prompt">Emerald satin slip dress, cowl neck<i /></span>, "card"), cell(dress("slip"))) },
  collage: { hue: 20, art: pair(
    cell(<><span className="cover-clip a">{dress("slip")}</span><span className="cover-clip b" style={fabric("floral")} /><span className="cover-clip c">{photo("images/generated.png", "50% 45%")}</span></>, "bare"),
    cell(clad("slip", "floral"))) },
  "style-fusion": { hue: 290, art: pair(
    cell(<><span className="cover-half left">{dress("wrap")}</span><span className="cover-half right">{dress("slip")}</span><b className="cover-plus">+</b></>),
    cell(dress("wrap", "hue-rotate(-118deg) saturate(2.4) brightness(.72)"))) },
  "style-extension": { hue: 250, art: pair(
    cell(dress("wrap")),
    cell(<>{["hue-rotate(60deg) saturate(1.6)", "hue-rotate(150deg) saturate(1.6)", "hue-rotate(-70deg) saturate(1.6)"].map((f) => <span key={f} className="cover-cell">{dress("wrap", f)}</span>)}</>, "stack")) },
  redesign: { hue: 340, art: pair(cell(dress("wrap")), cell(dress("wrap", "hue-rotate(70deg) saturate(2)", { clipPath: "inset(0 0 30% 0)" }))) },
  silhouette: { hue: 200, art: pair(
    cell(dress("slip", "", { scale: ".85 1" })),
    cell(<>{dress("slip", "", { scale: "1.35 1" })}{line(<path d="M30 14 14 146h72L70 14z" strokeDasharray="5 5" stroke="#1f6f54" />)}</>)) },
  "back-view": { hue: 170, art: pair(
    cell(<>{dress("slip")}<b className="cover-tag">Front</b></>),
    cell(<>
      {line(<>
        <path d="M34 46q16 22 32 0l4 22q-2 16 2 30l6 44q-28 8-56 0l6-44q4-14 2-30z" fill="#23795a" stroke="#175741" strokeWidth="1.5" />
        <path d="m36 46 26-24M64 46 38 22M50 60v80" stroke="#175741" strokeWidth="1.5" />
      </>)}
      <b className="cover-tag">Back</b>
    </>)) },
  "matching-set": { hue: 150, art: pair(cell(dress("slip")), cell(line(<g fill="#2a8262" stroke="#175741" strokeWidth="1.5">
    <path d="m14 24 10-8h14l10 8 6 14-9 5-4-7v32H21V36l-4 7-9-5z" />
    <path d="M66 18h22l8 64H82l-5-40-5 40H58z" />
    <path d="M22 102h36l5 38H17zM31 102q0-13 9-13t9 13" fillOpacity=".75" />
    <path d="M70 134q10 0 15-14l8 4v16H70z" />
  </g>))) },
  "sketch-print": { hue: 350, art: pair(cell(<>{flat("wrap")}{swatch("floral")}</>), cell(clad("wrap", "floral"))) },
  "sketch-fabric": { hue: 70, art: pair(cell(<>{flat("slip")}{swatch("tweed")}</>), cell(clad("slip", "tweed"))) },
  "fabric-swap": { hue: 240, art: pair(cell(<>{dress("slip")}{swatch("denim")}</>), cell(clad("slip", "denim"))) },
  "pattern-maker": { hue: 310, art: pair(
    cell(line(FLOWER(50, 80, 2)), "card"),
    cell(<svg className="cover-fill" viewBox="0 0 100 160" preserveAspectRatio="xMidYMid slice">{TILES}</svg>, "card")) },
  "image-editor": { hue: 50, art: pair(cell(coat(false)), cell(coat(true))) },
  extractor: { hue: 165, art: pair(cell(photo(LOOK.slip)), cell(dress("slip"), "card")) },
  "background-remover": { hue: 230, art: pair(cell(img("fashion/dress-wrap.png", "cover-photo", { filter: "brightness(.86)" })), cell(dress("wrap"), "checks")) },
  "background-changer": { hue: 30, art: pair(cell(img("fashion/dress-slip.png", "cover-photo")), cell(<>{photo("images/generated-5.png", "72% 0", "brightness(1.12)")}{dress("slip")}</>)) },
  extender: { hue: 280, wide: true, art: <>{photo("images/generated-5.png", "50% 50%")}<span className="cover-original" />{line(<path d="M22 50H6m6-6-6 6 6 6M78 50h16m-6-6 6 6-6 6" stroke="#fff" strokeWidth="3" />, "0 0 100 100", "cover-fill")}</> },
  upscaler: { hue: 25, wide: true, art: <>{photo("images/generated-2.png", "50% 50%")}<span className="cover-soft">{photo("images/generated-2.png", "50% 50%")}</span><span className="cover-divider" /></> },
  illustration: { hue: 80, art: pair(cell(photo(LOOK.wrap)), cell(<span className="cover-pencil">{photo(LOOK.wrap)}{photo(LOOK.wrap)}</span>, "card")) },
  "try-on": { hue: 155, art: pair(cell(<>{dress("wrap")}<span className="cover-face">{img("fashion/model-zara.png")}</span></>), cell(photo(LOOK.wrap))) },
  campaign: { hue: 45, art: pair(cell(dress("slip")), cell(dress("slip"), "scene")) },
  catalog: { hue: 265, art: pair(cell(dress("wrap")), cell(<>
    <span className="cover-cell">{photo(LOOK.wrap)}</span>
    <span className="cover-cell crop">{photo(LOOK.wrap)}</span>
  </>, "stack")) },
  "dress-to-sketch": { hue: 180, art: pair(cell(dress("slip")), cell(flat("slip"))) },
  "sketch-to-dress": { hue: 295, art: pair(cell(flat("wrap")), cell(dress("wrap"))) },
}
/** For tools without their own art: no before or after that could promise the wrong thing. */
const PLAIN = { hue: 270, wide: false, art: <>{cell(swatch("gingham"), "card")}{cell(flat("slip"))}</> }

/** Decorative: the card's text says what the tool does. */
export function ToolCover({ id }: { id: string }) {
  const { hue, art, wide } = (Object.hasOwn(COVERS, id) ? COVERS[id] : undefined) ?? PLAIN
  return <div aria-hidden className={cn("tool-cover", wide && "wide")} style={{ "--hue": hue } as CSSProperties}>{art}</div>
}
