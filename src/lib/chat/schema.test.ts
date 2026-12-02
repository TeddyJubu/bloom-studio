import { createParser } from "@openuidev/lang-core"
import { describe, expect, it } from "vitest"
import agentInstructions from "../../../agent/instructions"
import instructions from "../../../agent/instructions.ts?raw"
import { TOOLBOX } from "../tools"
import { fullNote, needsPick, normalizeStepDraft } from "./runner"
import { chatCoreLibrary, getChatOpenUIPrompt } from "./schema"

describe("chat OpenUI schema", () => {
  it("generates an inline-mode prompt referencing ChatBlock and ToolPlan", () => {
    const prompt = getChatOpenUIPrompt()
    expect(prompt).toContain("ChatBlock(")
    expect(prompt).toContain("ToolPlan(")
    expect(prompt).toContain("PlanStep(")
    expect(prompt).toContain("Inline Mode")
  })

  it("parses a chained multi-step ToolPlan without parser errors", () => {
    const parser = createParser(chatCoreLibrary.toJSONSchema(), "ChatBlock")
    const code = [
      "root = ChatBlock([plan])",
      'plan = ToolPlan("p1", "Design and try on", [s1, s2], "Creates dress then puts it on Ava.")',
      's1 = PlanStep("s1", "text-to-image", {}, {count: "2"}, "Emerald silk slip dress")',
      's2 = PlanStep("s2", "try-on", {dress: "$step:s1", model: "model-ava"})',
    ].join("\n")

    const parsed = parser.parse(code)
    expect(parsed.meta.errors).toEqual([])
    expect(parsed.root?.typeName).toBe("ChatBlock")
    const children = parsed.root?.props?.children as Array<{ typeName: string; props: Record<string, unknown> }>
    expect(children).toHaveLength(1)
    expect(children[0].typeName).toBe("ToolPlan")
    const steps = children[0].props.steps as Array<{ typeName: string; props: Record<string, unknown> }>
    expect(steps).toHaveLength(2)
    expect(steps[0].props.tool).toBe("text-to-image")
    expect(steps[1].props.images).toEqual({ dress: "$step:s1", model: "model-ava" })
  })

  it("parses a six-argument PlanStep with inline options and no parser errors", () => {
    const parser = createParser(chatCoreLibrary.toJSONSchema(), "ChatBlock")
    const code = [
      "root = ChatBlock([plan])",
      'plan = ToolPlan("p1", "Clean, pick style, and render", [s1, s2], "Cleans sketch then renders dress.")',
      's1 = PlanStep("s1", "sketch-clean", {sketch: "sketch-1"})',
      's2 = PlanStep("s2", "sketch-to-dress", {sketch: "$step:s1"}, {}, "", [{label: "Sage silk satin", colour: "#9caf88", note: "sage silk satin"}, {label: "Navy linen", colour: "#1f2a4d", note: "navy linen"}])',
    ].join("\n")

    const parsed = parser.parse(code)
    expect(parsed.meta.errors).toEqual([])
    const children = parsed.root?.props?.children as Array<{ typeName: string; props: Record<string, unknown> }>
    const steps = children[0].props.steps as Array<{ typeName: string; props: Record<string, unknown> }>
    expect(steps[1].props.options).toEqual([
      { label: "Sage silk satin", colour: "#9caf88", note: "sage silk satin" },
      { label: "Navy linen", colour: "#1f2a4d", note: "navy linen" },
    ])
  })

  it("parses AssetStrip, AssetUpload, ToolCompare, and ActionSuggestions", () => {
    const parser = createParser(chatCoreLibrary.toJSONSchema(), "ChatBlock")
    const code = [
      "root = ChatBlock([strip, upload, cmp, actions])",
      'strip = AssetStrip("Dresses", ["dress-slip", "dress-wrap"])',
      'upload = AssetUpload("model", "Upload a consented avatar")',
      'cmp = ToolCompare("dress-slip", "look-ava-slip", "Before and after")',
      "actions = ActionSuggestions([c1])",
      'c1 = Suggestion("Try on Zara", "Try the Emerald slip on Zara")',
    ].join("\n")

    const parsed = parser.parse(code)
    expect(parsed.meta.errors).toEqual([])
    expect(parsed.root?.typeName).toBe("ChatBlock")
    expect((parsed.root?.props?.children as unknown[]).length).toBe(4)
  })

  it("parses the sketch chain example the agent is given", () => {
    const code = /root = ChatBlock\(\[plan\]\)\nplan = ToolPlan\("sketch-chain-1"[^`\\]+/.exec(instructions)?.[0] ?? ""
    const parsed = createParser(chatCoreLibrary.toJSONSchema(), "ChatBlock").parse(code.trim())
    expect(parsed.meta.errors).toEqual([])
    const [plan] = parsed.root?.props?.children as Array<{ props: { steps: Array<{ props: Record<string, unknown> }> } }>
    expect(plan.props.steps.map((step) => step.props.tool)).toEqual(["sketch-clean", "sketch-to-dress", "try-on"])
    expect(plan.props.steps[1].props.options).toHaveLength(3)
  })
})

describe("step options and notes", () => {
  const sage = { label: "Sage", colour: "#9caf88", note: "sage silk" }
  it("sends the approved note as well as the pick", () => {
    const draft = normalizeStepDraft({ stepId: "s", tool: "text-to-image", note: "Dress with a lace hem", options: [sage] })
    expect(fullNote(draft)).toBe("Dress with a lace hem")
    expect(fullNote({ ...draft, picked: sage })).toBe("Dress with a lace hem. sage silk")
    expect(fullNote({ ...draft, note: "", picked: sage })).toBe("sage silk")
  })
  it("ignores an empty list on a tool without a note, and pauses on a broken one that has", () => {
    expect(needsPick(normalizeStepDraft({ stepId: "s", tool: "try-on", options: [] }))).toBe(false)
    expect(needsPick(normalizeStepDraft({ stepId: "s", tool: "sketch-to-dress", options: null }))).toBe(true)
    expect(needsPick(normalizeStepDraft({ stepId: "s", tool: "sketch-to-dress" }))).toBe(false)
  })
})

describe("agent instructions catalog", () => {
  it("excludes paint tools from the catalog and heading count while keeping non-paint tools", () => {
    const content = agentInstructions.content
    const chatTools = TOOLBOX.filter((t) => !t.paint)

    expect(content).not.toContain("magic-eraser")
    expect(content).not.toContain("watermark-removal")
    expect(content).toContain(`## Studio Toolbox (${chatTools.length} tools)`)

    for (const id of [
      "smart-recolor",
      "pattern-extractor",
      "pattern-extension",
      "pattern-fusion",
      "pattern-modification",
      "pattern-texture",
    ]) {
      expect(content).toContain(`id: "${id}"`)
    }
    expect(content).toContain("`smart-recolor`")
  })
})
