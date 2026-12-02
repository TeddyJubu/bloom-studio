import { createContext, useContext, type MutableRefObject } from "react"
import type { StepDraft, PlanRunState, StyleOption } from "@/lib/chat/runner"
import type { Asset } from "@/lib/types"

export interface ChatRuntimeValue {
  assets: readonly Asset[]
  assetsById: ReadonlyMap<string, Asset>
  connected: boolean
  sessionId: string | undefined
  runsLoaded: boolean
  stopping: ReadonlySet<string>
  planDrafts: Record<string, StepDraft[]>
  planRuns: Record<string, PlanRunState>
  setPlanDraft: (key: string, steps: StepDraft[]) => void
  runPlan: (key: string, planId: string, title: string, drafts: StepDraft[]) => Promise<void>
  pickPlanOption: (key: string, option: StyleOption) => Promise<void>
  stopPlan: (key: string) => void
  onAddAsset: (asset: Asset) => void
  onSaveAsset: (asset: Asset) => void
  isSaved: (asset: Asset) => boolean
  onUseOnModel?: (asset: Asset) => void
  onOpenTool: (toolId: string, draft?: StepDraft, resolvedInputs?: Record<string, string>) => void
  onInspectAsset: (asset: Asset) => void
  onLoadPexels?: () => Promise<void>
  onSendPrompt: (prompt: string) => void
}

export interface StudioActivity {
  plans: number
  sending: boolean
  mutating: boolean
  deleting: boolean
}

export type StudioActivityRef = MutableRefObject<StudioActivity>

export interface MobileMenuState {
  open: boolean
  onOpen: () => void
}

export const ChatRuntimeContext = createContext<ChatRuntimeValue | null>(null)
export const MessageIdContext = createContext<string>("msg")
export const MobileMenuContext = createContext<MobileMenuState | null>(null)

export function useChatRuntime(): ChatRuntimeValue {
  const ctx = useContext(ChatRuntimeContext)
  if (!ctx) throw new Error("ChatRuntimeContext missing")
  return ctx
}

export function useMessageId(): string {
  return useContext(MessageIdContext)
}
