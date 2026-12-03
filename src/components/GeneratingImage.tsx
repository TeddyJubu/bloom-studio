import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { ImageGenerationHandle } from "img-fx"
import { Working } from "@/components/ui/working"

// img-fx brings three.js (~600 KB), so it loads on the first run, not with the page.
const load = () => import("img-fx")
const ImageGeneration = lazy(() => load().then((m) => ({ default: m.ImageGeneration })))

// ponytail: every bundled preset reveals in 3 s (img-fx 0.5.1). Read it from the preset if a custom one is added.
const REVEAL_MS = 3400

/** The effect is decoration: without WebGL2, or if its chunk fails to load, it drops out and the frame works as before. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

type Props = { running: boolean; id?: string; src?: string }

function currentTheme(): "light" | "dark" {
  const attr = document.documentElement.dataset.theme
  if (attr === "light" || attr === "dark") return attr
  return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"
}

/**
 * What the result frame does during a run, in one pixel language:
 * the old image (if any) breaks into img-fx's churning grid, the grid churns while the tool works,
 * then the new image dissolves out of it, or the old one dissolves back if the run made nothing.
 * The real <img> underneath takes over when the reveal ends. Sits in a positioned parent.
 */
export function GeneratingImage({ running, id, src }: Props) {
  const handle = useRef<ImageGenerationHandle | null>(null)
  const [theme, setTheme] = useState<"light" | "dark">(currentTheme)
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
    return () => observer.disconnect()
  }, [])
  // The palette's card colour, read after each theme change so the effect matches the frame it sits in.
  const cardBg = useMemo(() => getComputedStyle(document.documentElement).getPropertyValue("--pal-card").trim(), [theme])
  const [stage, setStage] = useState<"off" | "run" | "end">("off")
  const [run, setRun] = useState(0) // a fresh img-fx instance per run
  // What was showing when the run started. Compared by id: demo results reuse the same file.
  const before = useRef<{ id?: string; src?: string }>({})
  const boiled = useRef(false)

  const fresh = !!src && id !== before.current.id
  const target = fresh ? src : before.current.src

  useEffect(() => {
    if (!running || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    void load()
    before.current = { id, src }
    boiled.current = !src // nothing to break up: the grid starts on its own
    setRun((n) => n + 1)
    setStage("run")
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the start of a run matters
  }, [running])

  useEffect(() => {
    if (stage !== "run" || running) return
    // The library may still be loading on a very quick run: then the frame just shows the result.
    if (!target || !handle.current) { setStage("off"); return }
    setStage("end")
  }, [stage, running, target])

  // Runs after img-fx has taken the new image list, since children's effects run first.
  useEffect(() => {
    if (stage !== "end") return
    handle.current?.triggerReveal({ hold: "manual" })
    // After a regenerate churn img-fx doesn't report "visible", so the reveal's own length ends it too.
    const done = setTimeout(() => setStage("off"), REVEAL_MS)
    return () => clearTimeout(done)
  }, [stage])

  // An old image is revealed only so it can be broken up: its reveal starts, and the churn takes it over.
  const attach = useCallback((h: ImageGenerationHandle | null) => {
    handle.current = h
    if (h && !boiled.current) h.triggerReveal({ hold: "manual" })
  }, [])
  const stageNow = useRef(stage)
  stageNow.current = stage

  return (
    <>
      {stage !== "off" && (
        <Optional>
        <Suspense>
          <ImageGeneration
            key={run}
            ref={attach}
            preset="pixels-organic"
            theme={theme}
            cardBg={cardBg}
            images={stage === "end" ? (target ? [target] : []) : before.current.src ? [before.current.src] : []}
            onCycle={(e) => {
              if (e.phase === "reveal" && !boiled.current) {
                boiled.current = true
                // Tints the churn from the old image; images from another site without CORS keep the grey palette.
                handle.current?.triggerRegenerate({ autoReveal: false })
              } else if (e.phase === "visible" && stageNow.current === "end") setStage("off")
            }}
            className="absolute! inset-0"
          >
            <div className="size-full" />
          </ImageGeneration>
        </Suspense>
        </Optional>
      )}
      {running && <span className="absolute bottom-3 left-3 photo-tag flex p-1.5!"><Working label="Generating" state="solving" /></span>}
    </>
  )
}
