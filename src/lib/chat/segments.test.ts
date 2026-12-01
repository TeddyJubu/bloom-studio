import { describe, expect, it } from "vitest"
import { parseChatSegments, splitUserMessage } from "./segments"

describe("parseChatSegments", () => {
  it("keeps plain prose intact", () => {
    expect(parseChatSegments("Hello! Which dress would you like to try on?")).toEqual([
      { kind: "prose", text: "Hello! Which dress would you like to try on?" },
    ])
  })

  it("splits prose before and after an openui-lang block", () => {
    const text = [
      "Here is a 2-step plan for you:",
      "",
      "```openui-lang",
      "root = ChatBlock([plan])",
      'plan = ToolPlan("p1", "Try on", [s1])',
      's1 = PlanStep("s1", "try-on", {dress: "dress-slip", model: "model-ava"})',
      "```",
      "",
      "Click Approve & run when ready.",
    ].join("\n")

    expect(parseChatSegments(text, false)).toEqual([
      { kind: "prose", text: "Here is a 2-step plan for you:" },
      {
        kind: "ui",
        code: [
          "root = ChatBlock([plan])",
          'plan = ToolPlan("p1", "Try on", [s1])',
          's1 = PlanStep("s1", "try-on", {dress: "dress-slip", model: "model-ava"})',
        ].join("\n"),
        streaming: false,
      },
      { kind: "prose", text: "Click Approve & run when ready." },
    ])
  })

  it("marks an unclosed openui-lang block as streaming while streaming", () => {
    const text = "Setting up your plan:\n\n```openui-lang\nroot = ChatBlock([plan])"
    expect(parseChatSegments(text, true)).toEqual([
      { kind: "prose", text: "Setting up your plan:" },
      { kind: "ui", code: "root = ChatBlock([plan])", streaming: true },
    ])
  })

  it("holds back a partial opening fence line while streaming", () => {
    const text = "Setting up:\n```openui"
    expect(parseChatSegments(text, true)).toEqual([{ kind: "prose", text: "Setting up:" }])
  })

  it("keeps non-openui code fences inside prose", () => {
    const text = "Example:\n```json\n{\"ok\": true}\n```"
    expect(parseChatSegments(text, false)).toEqual([{ kind: "prose", text }])
  })

  it("detects unfenced ChatBlock programs", () => {
    const text = 'root = ChatBlock([a])\na = AssetUpload("dress", "Need a dress")'
    expect(parseChatSegments(text, false)).toEqual([{ kind: "ui", code: text, streaming: false }])
  })
})

describe("splitUserMessage", () => {
  it("leaves marker-like text inside a sentence untouched", () => {
    const text = "Please check [Asset: Linen | id: dress-1 | kind: fabric] before replying."
    expect(splitUserMessage(text)).toEqual({ text, attachments: [] })
  })

  it("recognizes metadata-only attachment messages", () => {
    expect(splitUserMessage("[Asset: Dress | id: dress-1 | kind: dress]")).toEqual({
      text: "",
      attachments: [{ name: "Dress", id: "dress-1", kind: "dress" }],
    })
  })

  it("splits a final attachment line from text and recognizes multiple tags", () => {
    expect(splitUserMessage(
      "Try this outfit\n[Asset: Wrap dress | id: dress-1 | kind: dress] [Asset: Ava | id: model-1 | kind: model]",
    )).toEqual({
      text: "Try this outfit",
      attachments: [
        { name: "Wrap dress", id: "dress-1", kind: "dress" },
        { name: "Ava", id: "model-1", kind: "model" },
      ],
    })
  })
})
