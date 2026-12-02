import { describe, expect, it } from "vitest"
import { LIBRARY } from "@/lib/data"
import { defaultChoices, TOOLBOX, toolById } from "@/lib/tools"
import { estimatePlanCost, estimateStepCost, parsePriceRange } from "./pricing"
import { normalizeStepDraft, validatePlan } from "./runner"

describe("chat pricing", () => {
  it("parses every tool price string in TOOLBOX cleanly", () => {
    for (const tool of TOOLBOX) {
      const parsed = parsePriceRange(tool.price)
      expect(parsed.max).toBeGreaterThan(0)
      expect(parsed.max).toBeGreaterThanOrEqual(parsed.min)
    }
  })

  it("identifies upper-bound and vectorizing fee prices", () => {
    expect(parsePriceRange("Less than $0.01 per image")).toEqual({
      min: 0,
      max: 0.01,
      upperBoundOnly: true,
      hasVectorizingFee: false,
    })
    expect(parsePriceRange("About $0.04 to $0.07 per image, plus fal.ai's vectorizing fee")).toEqual({
      min: 0.04,
      max: 0.07,
      upperBoundOnly: false,
      hasVectorizingFee: true,
    })
    expect(parsePriceRange("About $0.03 from words, $0.04 from an image")).toEqual({
      min: 0.03,
      max: 0.04,
      upperBoundOnly: false,
      hasVectorizingFee: false,
    })
    expect(parsePriceRange("About $0.02 cut out, or $0.06 redrawn")).toEqual({
      min: 0.02,
      max: 0.06,
      upperBoundOnly: false,
      hasVectorizingFee: false,
    })
    const maker = toolById("pattern-maker")!
    expect(estimateStepCost(maker, { note: "dots", choice: {} }, true).label).toBe("~$0.03–$0.04")
  })

  it("multiplies price by image count and reports demo mode as $0.00", () => {
    const tti = toolById("text-to-image")!
    const live = estimateStepCost(tti, { note: "Silk gown", choice: { count: "3" } }, true)
    expect(live.imageCount).toBe(3)
    expect(live.min).toBeCloseTo(0.12)
    expect(live.max).toBeCloseTo(0.21)
    expect(live.label).toBe("~$0.12–$0.21")

    const tryOn = toolById("try-on")!
    const demo = estimateStepCost(tryOn, { note: "", choice: defaultChoices(tryOn) }, false)
    expect(demo.demo).toBe(true)
    expect(demo.min).toBe(0)
    expect(demo.label).toBe("$0.00 (demo)")
  })

  it("totals multi-step plans including vectorizing fees", () => {
    const tti = toolById("text-to-image")!
    const sketch = toolById("dress-to-sketch")!
    const plan = estimatePlanCost(
      [
        { tool: tti, brief: { note: "Slip dress", choice: { count: "2" } } },
        { tool: sketch, brief: { note: "", choice: {} } },
      ],
      true,
    )
    expect(plan.imageCount).toBe(3)
    expect(plan.min).toBeCloseTo(0.12)
    expect(plan.max).toBeCloseTo(0.21)
    expect(plan.hasVectorizingFee).toBe(true)
    expect(plan.label).toBe("~$0.12–$0.21 + vectorizing fee")
  })
})

it("prices a step whose note comes from a later pick, so approval covers it", () => {
  const draft = normalizeStepDraft({
    stepId: "s1", tool: "redesign", images: { dress: "dress-slip" },
    options: [{ label: "Sage linen", colour: "#9caf88", note: "sage linen" }],
  })
  const noted = { ...draft, options: undefined, note: "sage linen" }
  const before = validatePlan([draft], LIBRARY, true), after = validatePlan([noted], LIBRARY, true)
  expect(after.cost.max).toBeGreaterThan(0)
  expect(before.cost).toEqual(after.cost)
  expect(before.steps[0].cost).toEqual(after.steps[0].cost)
})
