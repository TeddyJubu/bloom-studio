// From Aceternity UI (ui.aceternity.com, noise-background). Changed here:
// - the grain is an inline SVG filter instead of a 730 KB image from assets.aceternity.com;
// - the colours default to PryzmBackground's lavender and indigo;
// - it holds still for people who ask for reduced motion.
import { cn } from "@/lib/utils"
import {
  motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react"
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react"

const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`
const PRYZM = ["#8e80e4", "#4136c4", "#eedaea"]

function GradientLayer({
  springX,
  springY,
  gradientColor,
  opacity,
  multiplier,
}: {
  springX: MotionValue<number>
  springY: MotionValue<number>
  gradientColor: string
  opacity: number
  multiplier: number
}) {
  const x = useTransform(springX, (val) => val * multiplier)
  const y = useTransform(springY, (val) => val * multiplier)
  const background = useMotionTemplate`radial-gradient(circle at ${x}px ${y}px, ${gradientColor} 0%, transparent 50%)`

  return <motion.div className="absolute inset-0" style={{ opacity, background }} />
}

interface NoiseBackgroundProps {
  children?: ReactNode
  className?: string
  containerClassName?: string
  gradientColors?: string[]
  noiseIntensity?: number
  speed?: number
  backdropBlur?: boolean
  animating?: boolean
}

const randomVelocity = (speed: number) => {
  const angle = Math.random() * Math.PI * 2
  const magnitude = speed * (0.5 + Math.random() * 0.5)
  return { x: Math.cos(angle) * magnitude, y: Math.sin(angle) * magnitude }
}

export const NoiseBackground = ({
  children,
  className,
  containerClassName,
  gradientColors = PRYZM,
  noiseIntensity = 0.2,
  speed = 0.1,
  backdropBlur = false,
  animating = true,
}: NoiseBackgroundProps) => {
  const still = useReducedMotion()
  const moving = animating && !still
  const containerRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)

  const springX = useSpring(x, { stiffness: 100, damping: 30 })
  const springY = useSpring(y, { stiffness: 100, damping: 30 })

  const topGradientX = useTransform(springX, (val) => val * 0.1 - 50)

  const velocityRef = useRef({ x: 0, y: 0 })
  const lastDirectionChangeRef = useRef(0)

  // Start in the centre.
  useEffect(() => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    x.set(rect.width / 2)
    y.set(rect.height / 2)
  }, [x, y])

  useEffect(() => {
    velocityRef.current = randomVelocity(speed)
  }, [speed])

  useAnimationFrame((time) => {
    if (!moving || !containerRef.current) return

    const rect = containerRef.current.getBoundingClientRect()

    // Change direction every 1.5–3 seconds.
    if (time - lastDirectionChangeRef.current > 1500 + Math.random() * 1500) {
      velocityRef.current = randomVelocity(speed)
      lastDirectionChangeRef.current = time
    }

    const deltaTime = 16 // about one frame at 60fps
    let newX = x.get() + velocityRef.current.x * deltaTime
    let newY = y.get() + velocityRef.current.y * deltaTime

    // At an edge, pick a new direction in any of 360 degrees and stay inside.
    // At most 20px, and a tenth of a small box: a fixed 20px pinned the glow under a 40px button.
    const padding = Math.min(20, rect.width / 10, rect.height / 10)
    if (newX < padding || newX > rect.width - padding || newY < padding || newY > rect.height - padding) {
      velocityRef.current = randomVelocity(speed)
      lastDirectionChangeRef.current = time
      newX = Math.max(padding, Math.min(rect.width - padding, newX))
      newY = Math.max(padding, Math.min(rect.height - padding, newY))
    }

    x.set(newX)
    y.set(newY)
  })

  return (
    <div
      ref={containerRef}
      className={cn(
        "group relative overflow-hidden rounded-2xl bg-neutral-200 p-2 backdrop-blur-sm",
        "shadow-[0px_0.5px_1px_0px_var(--color-neutral-400)_inset,0px_1px_0px_0px_var(--color-neutral-100)]",
        backdropBlur && "after:absolute after:inset-0 after:h-full after:w-full after:backdrop-blur-lg after:content-['']",
        containerClassName,
      )}
      style={{ "--noise-opacity": noiseIntensity } as CSSProperties}
    >
      <GradientLayer springX={springX} springY={springY} gradientColor={gradientColors[0]} opacity={0.4} multiplier={1} />
      <GradientLayer springX={springX} springY={springY} gradientColor={gradientColors[1]} opacity={0.3} multiplier={0.7} />
      <GradientLayer springX={springX} springY={springY} gradientColor={gradientColors[2] || gradientColors[0]} opacity={0.25} multiplier={1.2} />

      {/* Top gradient strip */}
      <motion.div
        className="absolute inset-x-0 top-0 h-1 rounded-t-2xl opacity-80 blur-sm"
        style={{
          background: `linear-gradient(to right, ${gradientColors.join(", ")})`,
          x: moving ? topGradientX : 0,
        }}
      />

      {/* Grain */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-(--noise-opacity) mix-blend-overlay"
        style={{ backgroundImage: NOISE }}
      />

      <div className={cn("relative z-10", className)}>{children}</div>
    </div>
  )
}
