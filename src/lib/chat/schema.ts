import { createLibrary as createCoreLibrary, defineComponent as defineCoreComponent } from "@openuidev/lang-core"
import { z } from "zod/v4"

export const ASSET_KINDS = ["dress", "model", "sketch", "look", "fabric"] as const

export const StyleOptionProps = z.object({
  label: z.string().describe("Short display label for the colour and fabric option, e.g. 'Sage silk satin'"),
  colour: z.string().describe("Hex colour code '#rrggbb' for the swatch chip, e.g. '#9caf88'"),
  note: z.string().describe("Prompt note filled into the step when this option is picked"),
})

export const PlanStepProps = z.object({
  stepId: z.string().describe("Short unique id within the plan, e.g. 's1', 's2'"),
  tool: z.string().describe("Exact tool id from the studio toolbox, e.g. 'try-on', 'campaign', 'text-to-image'"),
  images: z.record(z.string(), z.string()).optional().describe("Map of slot key to asset id or '$step:<stepId>'"),
  choices: z.record(z.string(), z.string()).optional().describe("Map of choice id to selected option string"),
  note: z.string().optional().describe("Optional or required text prompt/note for the tool"),
  options: z.array(StyleOptionProps).optional().describe("Optional 3-5 colour and fabric choices for the user to pick before this step runs"),
})

export const AssetStripProps = z.object({
  title: z.string().describe("Heading for the asset strip"),
  assetIds: z.array(z.string()).describe("Asset ids from clientContext.assets"),
})

export const AssetUploadProps = z.object({
  kind: z.enum(ASSET_KINDS).describe("Kind of image to upload"),
  reason: z.string().describe("Short explanation of why this image is needed"),
})

export const ToolCompareProps = z.object({
  leftId: z.string().describe("Before or source asset id"),
  rightId: z.string().describe("After or result asset id"),
  caption: z.string().optional().describe("Short comparison note"),
})

export const SuggestionProps = z.object({
  label: z.string().describe("Short button label (2-5 words)"),
  prompt: z.string().describe("Follow-up message sent when clicked"),
})

export const makeToolPlanProps = <T extends z.core.$ZodType>(stepRef: T) =>
  z.object({
    planId: z.string().describe("Short unique id for this plan, e.g. 'plan-1'"),
    title: z.string().describe("Short title for the plan"),
    steps: z.array(stepRef).describe("Ordered steps to approve once and execute sequentially"),
    summary: z.string().optional().describe("Optional short summary of what the plan produces"),
  })

export const makeActionSuggestionsProps = <T extends z.core.$ZodType>(suggestionRef: T) =>
  z.object({
    items: z.array(suggestionRef).describe("1 to 4 follow-up suggestions"),
  })

export const makeChatBlockProps = <T extends z.core.$ZodType>(childSchema: T) =>
  z.object({
    children: z.array(childSchema),
  })

export const CHAT_DESCRIPTIONS = {
  PlanStep:
    "One studio tool step inside a ToolPlan. Later steps can reference an earlier step output with '$step:<stepId>' in images.",
  ToolPlan:
    "Interactive plan card covering 1 or more tool steps under a single user approval and total estimated price.",
  AssetStrip: "Display a horizontal strip of existing assets referenced by id.",
  AssetUpload: "Invite the user to upload a new asset through the studio consent and rights dialog.",
  ToolCompare: "Compare two assets side by side (e.g. before and after).",
  Suggestion: "One clickable follow-up action chip.",
  ActionSuggestions: "Row of clickable follow-up suggestions.",
  ChatBlock: "Root container for generative UI cards inside an assistant message.",
} as const

export const CHAT_PROMPT_EXAMPLES = [
  `\`\`\`openui-lang
root = ChatBlock([plan])
plan = ToolPlan("design-tryon-1", "Generate sage slip dress and try it on Ava", [s1, s2], "Generates a garment design, then places it on Ava.")
s1 = PlanStep("s1", "text-to-image", {}, {count: "1"}, "Bias-cut slip dress in sage silk satin")
s2 = PlanStep("s2", "try-on", {dress: "$step:s1", model: "model-ava"})
\`\`\``,
  `\`\`\`openui-lang
root = ChatBlock([strip, actions])
strip = AssetStrip("Available studio garments", ["dress-slip", "dress-wrap"])
actions = ActionSuggestions([c1, c2])
c1 = Suggestion("Try Emerald slip on Ava", "Try the Emerald slip on Ava")
c2 = Suggestion("Swap fabric to denim", "Swap the Emerald slip fabric to Indigo denim")
\`\`\``,
]

export const CHAT_PROMPT_RULES = [
  "Only emit openui-lang when showing a ToolPlan, AssetStrip, AssetUpload, ToolCompare, or ActionSuggestions. Answer ordinary questions in plain prose.",
  "Always put root = ChatBlock([...]) as the very first line inside ```openui-lang fences.",
  "Every tool in PlanStep.tool MUST be an exact tool id from the Studio Toolbox list. Every slot key in images and option in choices MUST match that tool's definition.",
  "Every asset id in images, assetIds, leftId, or rightId MUST come verbatim from clientContext.assets (or '$step:<stepId>' referencing an earlier PlanStep in the same ToolPlan). Never invent ids.",
  "Never guess or auto-fill an empty slot with an unrelated asset if the user did not choose one; omit the slot so the user can pick inside the card, or include an AssetUpload card if they want to add a new image. The one exception is the avatar in a sketch chain.",
  "Check clientContext.assets[*].rights before proposing a step. If an asset has allowed: false, explain the rights block clearly in prose instead of claiming it can run.",
  "Verify chained steps: the output kind (makes) of an earlier step referenced by '$step:<stepId>' MUST be allowed in the downstream slot's kinds.",
  "Keep brand names, logos, and real people's names or living artists out of every note field.",
]

const noop = () => null

const CorePlanStep = defineCoreComponent({
  name: "PlanStep",
  description: CHAT_DESCRIPTIONS.PlanStep,
  props: PlanStepProps,
  component: noop,
})

const CoreToolPlan = defineCoreComponent({
  name: "ToolPlan",
  description: CHAT_DESCRIPTIONS.ToolPlan,
  props: makeToolPlanProps(CorePlanStep.ref),
  component: noop,
})

const CoreAssetStrip = defineCoreComponent({
  name: "AssetStrip",
  description: CHAT_DESCRIPTIONS.AssetStrip,
  props: AssetStripProps,
  component: noop,
})

const CoreAssetUpload = defineCoreComponent({
  name: "AssetUpload",
  description: CHAT_DESCRIPTIONS.AssetUpload,
  props: AssetUploadProps,
  component: noop,
})

const CoreToolCompare = defineCoreComponent({
  name: "ToolCompare",
  description: CHAT_DESCRIPTIONS.ToolCompare,
  props: ToolCompareProps,
  component: noop,
})

const CoreSuggestion = defineCoreComponent({
  name: "Suggestion",
  description: CHAT_DESCRIPTIONS.Suggestion,
  props: SuggestionProps,
  component: noop,
})

const CoreActionSuggestions = defineCoreComponent({
  name: "ActionSuggestions",
  description: CHAT_DESCRIPTIONS.ActionSuggestions,
  props: makeActionSuggestionsProps(CoreSuggestion.ref),
  component: noop,
})

const CoreChatBlock = defineCoreComponent({
  name: "ChatBlock",
  description: CHAT_DESCRIPTIONS.ChatBlock,
  props: makeChatBlockProps(
    z.union([
      CoreToolPlan.ref,
      CoreAssetStrip.ref,
      CoreAssetUpload.ref,
      CoreToolCompare.ref,
      CoreActionSuggestions.ref,
    ]),
  ),
  component: noop,
})

export const chatCoreLibrary = createCoreLibrary({
  components: [
    CoreChatBlock,
    CoreToolPlan,
    CorePlanStep,
    CoreAssetStrip,
    CoreAssetUpload,
    CoreToolCompare,
    CoreActionSuggestions,
    CoreSuggestion,
  ],
  root: "ChatBlock",
})

export function getChatOpenUIPrompt(): string {
  return chatCoreLibrary.prompt({
    inlineMode: true,
    toolCalls: false,
    bindings: false,
    builtinFunctions: false,
    examples: CHAT_PROMPT_EXAMPLES,
    additionalRules: CHAT_PROMPT_RULES,
  })
}
