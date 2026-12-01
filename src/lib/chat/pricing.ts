import type { Brief, Tool } from "@/lib/tools"

export interface ParsedPrice {
  min: number
  max: number
  upperBoundOnly: boolean
  hasVectorizingFee: boolean
}

export interface StepCostEstimate {
  imageCount: number
  demo: boolean
  min: number
  max: number
  upperBoundOnly: boolean
  hasVectorizingFee: boolean
  label: string
}

export interface PlanCostEstimate {
  imageCount: number
  paidSteps: number
  demoSteps: number
  min: number
  max: number
  upperBoundOnly: boolean
  hasVectorizingFee: boolean
  label: string
}

export function parsePriceRange(priceText: string): ParsedPrice {
  const hasVectorizingFee = /vectorizing fee/i.test(priceText)
  const upperBoundOnly = /^less than/i.test(priceText.trim())
  const match = /\$(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\$?(\d+(?:\.\d+)?))?/i.exec(priceText)

  if (!match) {
    return { min: 0, max: 0, upperBoundOnly, hasVectorizingFee }
  }
  const first = Number(match[1])
  if (upperBoundOnly) {
    return { min: 0, max: first, upperBoundOnly: true, hasVectorizingFee }
  }
  if (!match[2]) {
    return { min: first, max: first, upperBoundOnly: false, hasVectorizingFee }
  }
  const second = Number(match[2])
  return {
    min: Math.min(first, second),
    max: Math.max(first, second),
    upperBoundOnly: false,
    hasVectorizingFee,
  }
}

function money(n: number): string {
  return `$${n.toFixed(2)}`
}

function formatRange(
  min: number,
  max: number,
  opts: { upperBoundOnly: boolean; hasVectorizingFee: boolean; allDemo: boolean },
): string {
  if (opts.allDemo) return "$0.00 (demo)"
  const fee = opts.hasVectorizingFee ? " + vectorizing fee" : ""
  if (max === 0) return fee ? `Free${fee}` : "$0.00"
  if (opts.upperBoundOnly && min === 0) return `Up to ${money(max)}${fee}`
  if (Math.abs(max - min) < 0.0001) return `~${money(min)}${fee}`
  return `~${money(min)}–${money(max)}${fee}`
}

export function estimateStepCost(tool: Tool, brief: Brief, connected: boolean): StepCostEstimate {
  const imageCount = Math.max(0, tool.count?.(brief) ?? 1)
  const demo = !connected && !!tool.demo
  if (demo) {
    return {
      imageCount,
      demo: true,
      min: 0,
      max: 0,
      upperBoundOnly: false,
      hasVectorizingFee: false,
      label: "$0.00 (demo)",
    }
  }
  const parsed = parsePriceRange(tool.priceFor?.(brief) ?? tool.price)
  const min = parsed.min * imageCount
  const max = parsed.max * imageCount
  return {
    imageCount,
    demo: false,
    min,
    max,
    upperBoundOnly: parsed.upperBoundOnly && min === 0 && max > 0,
    hasVectorizingFee: parsed.hasVectorizingFee && imageCount > 0,
    label: formatRange(min, max, {
      upperBoundOnly: parsed.upperBoundOnly,
      hasVectorizingFee: parsed.hasVectorizingFee && imageCount > 0,
      allDemo: false,
    }),
  }
}

export function estimatePlanCost(
  steps: readonly { tool?: Tool; brief: Brief }[],
  connected: boolean,
): PlanCostEstimate {
  let imageCount = 0
  let paidSteps = 0
  let demoSteps = 0
  let min = 0
  let max = 0
  let upperBoundOnly = false
  let hasVectorizingFee = false

  for (const step of steps) {
    if (!step.tool) continue
    const est = estimateStepCost(step.tool, step.brief, connected)
    imageCount += est.imageCount
    if (est.demo) {
      demoSteps++
    } else {
      paidSteps++
      min += est.min
      max += est.max
      if (est.upperBoundOnly) upperBoundOnly = true
      if (est.hasVectorizingFee) hasVectorizingFee = true
    }
  }

  const allDemo = demoSteps > 0 && paidSteps === 0
  return {
    imageCount,
    paidSteps,
    demoSteps,
    min,
    max,
    upperBoundOnly: upperBoundOnly && min === 0 && max > 0,
    hasVectorizingFee,
    label: formatRange(min, max, { upperBoundOnly, hasVectorizingFee, allDemo }),
  }
}
