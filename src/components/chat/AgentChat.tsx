import { Renderer, type ActionEvent } from "@openuidev/react-lang"
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollToEnd,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area"
import { Textarea } from "@ui-sdk/react/textarea"
import { ClientError, SessionFailedError, TurnFailedError } from "eve/client"
import { activeTurn, showsActivity } from "eve/events"
import { signInEnding, useEveAgent, type EveMessage, type EveMessagePart } from "eve/react"
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  ChevronDown,
  Download,
  Hourglass,
  LoaderCircle,
  Lock,
  Plus,
  RotateCcw,
  Square,
  TriangleAlert,
  Wrench,
  X,
} from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { AddAssetDialog } from "@/components/AddAssetDialog"
import { LibrarySheet } from "@/components/LibrarySheet"
import { AssetActions } from "@/components/AssetActions"
import BlurText from "@/components/reactbits/BlurText"
import BounceCards from "@/components/reactbits/BounceCards"
import { Button, buttonVariants } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog"
import { NoiseBackground } from "@/components/ui/noise-background"
import { useIsPhone } from "@/components/ui/sheet"
import { DropdownMenu } from "@/components/arc/dropdown-menu/dropdown-menu"
import { Status } from "@/components/ui/status"
import { Working } from "@/components/ui/working"
import {
  ConversationBubble,
  ConversationContent,
  ConversationReply,
  ConversationTool,
  ENTER,
  useReducedMotion,
} from "@/components/ui/conversation"
import { BotAvatar } from "./LazyBotAvatar"
import {
  buildAgentClientContext,
  formatPlanResultMessage,
  isPlanResultMessage,
  mergeAssets,
} from "@/lib/chat/context"
import { executePlan, pickOption, restorePlanRun, stopWaiting, type PlanRunState, type StepDraft, type StyleOption } from "@/lib/chat/runner"
import { parseChatSegments, splitUserMessage } from "@/lib/chat/segments"
import { claimWaitingRun, clearSavedEveSession, putPlanRun, readAgentUrl, readSavedSession, saveEveSession } from "@/lib/chat/store"
import { hasFal } from "@/lib/api-keys"
import { imageExtension } from "@/lib/download"
import { checkRights } from "@/lib/rights"
import { TOOLBOX } from "@/lib/tools"
import type { Asset, Kind } from "@/lib/types"
import { cn } from "@/lib/utils"
import { ChatRuntimeContext, MessageIdContext, type StudioActivityRef } from "./context"
import { chatLibrary, SKY_GLOW } from "./library"
import { ProseBlock } from "./ProseBlock"
import { AgentHeader } from "./AgentHeader"

const UPLOAD_MENU: { kind: Kind; label: string }[] = [
  { kind: "dress", label: "Add garment design" },
  { kind: "model", label: "Add avatar" },
  { kind: "sketch", label: "Add sketch" },
  { kind: "fabric", label: "Add fabric or print" },
  { kind: "look", label: "Add photo" },
]

const UPLOAD_KINDS = UPLOAD_MENU.map((item) => item.kind)

const STARTERS = [
  { prompt: "Put Emerald slip on Ava", requiresFal: false },
  { prompt: "Turn my sketch into a dress and try it on", requiresFal: true },
  { prompt: "Change the background of an outfit to a sunlit street", requiresFal: true },
  { prompt: "Render Wrap dress flat in Lilac gingham fabric", requiresFal: false },
  { prompt: "Design a sage silk bias-cut slip dress and generate its flat sketch", requiresFal: true },
  { prompt: "What garments, avatars, and tools are ready in the studio?", requiresFal: false },
]

/** Real results of the tools, like the gallery's card pictures. */
const SHOWCASE = ["covers/redesign.jpg", "covers/campaign.jpg", "covers/collage.jpg", "covers/background-changer.jpg", "covers/fusion.jpg"]

/** Rings instead of the fan's own drop shadows. */
const FLAT_CARDS = { "--bounce-cards-shadow": "var(--studio-ring-hover)", "--bounce-cards-shadow-active": "0 0 0 1px var(--color-graphite)" } as React.CSSProperties

const KIND_LABEL: Record<Kind, string> = {
  dress: "Design",
  model: "Avatar",
  sketch: "Sketch",
  look: "Photo",
  fabric: "Fabric",
}

interface Props {
  library: readonly Asset[]
  chatAssets: readonly Asset[]
  planRuns: Record<string, PlanRunState>
  activityRef: StudioActivityRef
  setPlanRuns: React.Dispatch<React.SetStateAction<Record<string, PlanRunState>>>
  runsLoaded: boolean
  connected: boolean
  isSaved: (asset: Asset) => boolean
  onSaveAsset: (asset: Asset) => void
  onKeepResult: (asset: Asset) => Promise<void>
  onRegisterChatAssets: (assets: Asset[]) => void
  onAddAsset: (asset: Asset) => void
  onUseOnModel?: (asset: Asset) => void
  onOpenTool: (toolId: string, draft?: StepDraft, resolvedInputs?: Record<string, string>) => void
  onLoadPexels?: () => Promise<void>
  onEditRights: (asset: Asset) => void
  onRemoveAsset: (asset: Asset) => Promise<void>
  assetActionsDisabled: boolean
  onActivityChange: () => void
  draftAddition?: Asset | null
  onConsumeDraftAddition?: () => void
  serverStatus: "checking" | "online" | "offline"
  onCheckServer: () => void
  onOpenSettings?: () => void
  resetNonce: number
}

function formatEveError(error: Error | undefined, offline: boolean): { message: string; detail?: string } | null {
  if (!error) return null
  if (TurnFailedError.is(error) || SessionFailedError.is(error)) {
    const hints = [error.info?.hint, error.info?.id ? `Support ID: ${error.info.id}` : undefined].filter(Boolean).join(" · ")
    return { message: error.message, detail: hints || undefined }
  }
  if (ClientError.is(error)) {
    return { message: error.message }
  }
  // Unreachable: while offline the banner above the chat already says so, with Reconnect and the setup steps.
  if (/fetch|network|ECONNREFUSED|Failed to fetch/i.test(error.message)) return offline ? null : { message: "Couldn't reach Sunday." }
  return { message: error.message }
}

const TAKEN = "This plan was continued or stopped in another tab. Reload to see it."

// The agent's face: one shape and colour everywhere it appears.
const AGENT_BOT = { type: "circle", color: "#f97316", ink: "#141416", saturation: 1 } as const

const isAgentResuming = (status: string) => status === "resuming"
const isAgentBusy = (status: string) => status === "busy" || isAgentResuming(status)

function ReasoningPart({ part }: { part: Extract<EveMessagePart, { type: "reasoning" }> }) {
  const [open, setOpen] = useState(false)
  const streaming = part.state === "streaming"
  if (!part.text.trim()) return null
  return (
    <div className="agent-reasoning" data-open={open || undefined}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="agent-reasoning-trigger"
      >
        <ChevronDown className="size-3.5 transition-transform" aria-hidden />
        <span>{streaming ? "Thinking…" : "Reasoning"}</span>
      </button>
      <div className="agent-reasoning-collapse" aria-hidden={!open || undefined} inert={!open ? true : undefined}>
        <div className="agent-reasoning-collapse-inner">
          <div className="agent-reasoning-panel">
            <p className="whitespace-pre-wrap text-xs text-muted-foreground">{part.text}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

type ToolPart = Extract<EveMessagePart, { type: "tool" }>

// What a tool-call pill shows for each call state: spinner or not, which icon, which words.
function toolView(part: ToolPart): { pending: boolean; icon: ReactNode; label: string } {
  const icon = (Icon: typeof Check) => <Icon className="size-4" aria-hidden />
  switch (part.state) {
    case "completed": return { pending: false, icon: icon(Check), label: part.label }
    case "failed": return { pending: false, icon: icon(TriangleAlert), label: `${part.label} · failed` }
    case "rejected":
    case "cancelled": return { pending: false, icon: icon(X), label: `${part.label} · ${part.state}` }
    // Waiting on the person, not working: no spinner.
    case "approval":
    case "blocked": return { pending: false, icon: icon(Hourglass), label: `${part.label} · waiting` }
    default: return { pending: true, icon: icon(Wrench), label: part.label }
  }
}

function AssistantMessage({
  message,
  onAction,
}: {
  message: EveMessage
  onAction: (event: ActionEvent) => void
}) {
  const isTurnStreaming = message.metadata?.status === "streaming"
  const still = useReducedMotion()
  // Dots until the turn has something to show; then the header spinner takes over.
  const thinking = isTurnStreaming && !message.parts.some((p) =>
    p.type === "text" || p.type === "reasoning" ? p.text.trim() !== "" : p.type === "interaction" || (p.type === "tool" && showsActivity(p)))

  return (
    <MessageIdContext.Provider value={message.id}>
      <article className="agent-msg-enter flex flex-col gap-3">
        <header className="flex items-center gap-2">
          <BotAvatar {...AGENT_BOT} size={24} state={isTurnStreaming ? "working" : "default"} interactive={false} />
          <span className="stamp text-muted-foreground">Studio agent</span>
          {isTurnStreaming && !thinking && <Working label="Working" />}
        </header>

        {thinking && (
          <ConversationBubble variant="muted">
            <ConversationReply thinking />
          </ConversationBubble>
        )}

        {message.parts.map((part, idx) => {
          const key = ("id" in part && part.id) || `${message.id}-part-${idx}`

          if (part.type === "reasoning") {
            return <ReasoningPart key={key} part={part} />
          }

          if (part.type === "text") {
            const streaming = part.state === "streaming"
            const segments = parseChatSegments(part.text, streaming)
            if (segments.length === 0) return null
            return (
              // ponytail: enter animation only, no layout — streaming text resizes every token and layout would squash it.
              <motion.div key={key} className="flex flex-col gap-3" initial={still ? false : ENTER.initial} animate={ENTER.animate} transition={ENTER.transition}>
                {segments.map((seg, sIdx) =>
                  seg.kind === "prose" ? (
                    <ProseBlock key={`${key}-p-${sIdx}`} text={seg.text} />
                  ) : (
                    <Renderer
                      key={`${key}-ui-${sIdx}`}
                      library={chatLibrary}
                      response={seg.code}
                      isStreaming={seg.streaming}
                      onAction={onAction}
                    />
                  ),
                )}
              </motion.div>
            )
          }

          if (part.type === "tool") {
            if (!showsActivity(part)) return null
            const view = toolView(part)
            return (
              <ConversationBubble key={part.callId} variant="muted">
                <ConversationTool icon={view.icon} pending={view.pending}>{view.label}</ConversationTool>
              </ConversationBubble>
            )
          }

          if (part.type === "interaction") {
            const ended = part.outcome !== undefined ? signInEnding(part.outcome) : null
            return (
              <div key={key} className="rounded-lg bg-card p-3 text-xs ring-1 ring-border">
                <span className="stamp text-muted-foreground">{part.request.kind}</span>
                <p className="mt-1 text-foreground">
                  {ended ? `Ended (${ended})` : part.request.prompt ?? "Input requested"}
                </p>
              </div>
            )
          }

          return null
        })}
      </article>
    </MessageIdContext.Provider>
  )
}

export function AgentChat({
  library,
  chatAssets,
  planRuns,
  activityRef,
  setPlanRuns,
  runsLoaded,
  connected,
  isSaved,
  onSaveAsset,
  onKeepResult,
  onRegisterChatAssets,
  onAddAsset,
  onUseOnModel,
  onOpenTool,
  onLoadPexels,
  onEditRights,
  onRemoveAsset,
  assetActionsDisabled,
  onActivityChange,
  draftAddition,
  onConsumeDraftAddition,
  serverStatus,
  onCheckServer,
  onOpenSettings,
  resetNonce,
}: Props) {
  const [saved] = useState(readSavedSession)
  const [agentUrl] = useState(readAgentUrl)
  const [composer, setComposer] = useState("")
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState(false)
  const [pendingSuggestion, setPendingSuggestion] = useState<string | null>(null)
  const [attachedAssets, setAttachedAssets] = useState<Asset[]>([])
  const [uploadKind, setUploadKind] = useState<Kind | null>(null)
  // Phones have no library beside the chat: "From library" opens it as a sheet.
  const phone = useIsPhone()
  const [libraryOpen, setLibraryOpen] = useState(false)
  const attach = (asset: Asset) => setAttachedAssets((prev) => (prev.some((a) => a.id === asset.id) ? prev : [...prev, asset]))
  const [inspected, setInspected] = useState<Asset | null>(null)
  const [planDrafts, setPlanDrafts] = useState<Record<string, StepDraft[]>>({})
  const [sessionResetNotice, setSessionResetNotice] = useState(false)
  const [sendPulse, setSendPulse] = useState(0)
  const still = useReducedMotion()

  const sendingRef = useRef(false)
  const reportSendsRef = useRef(0)
  const composerFormRef = useRef<HTMLFormElement>(null)
  const activePlans = useRef(new Map<string, { stop: boolean }>())
  const [stopping, setStopping] = useState<ReadonlySet<string>>(new Set())
  const resettingRef = useRef(false)
  const sessionRef = useRef(saved.session?.sessionId)
  /** Paused runs whose latest state isn't in the browser's storage. */
  const unsavedRef = useRef(new Set<string>())
  const planRunsRef = useRef(planRuns)
  planRunsRef.current = planRuns
  /** Updates the ref at once too, so a pick or stop before the next render can't act on an old state. */
  const showRun = useCallback((run: PlanRunState) => {
    planRunsRef.current = { ...planRunsRef.current, [run.key]: run }
    setPlanRuns((prev) => ({ ...prev, [run.key]: run }))
  }, [setPlanRuns])
  const allAssets = useMemo(() => mergeAssets(library, chatAssets), [library, chatAssets])
  const assetsById = useMemo(() => new Map(allAssets.map((a) => [a.id, a])), [allAssets])

  // Keep fresh refs so prepareSend always reads latest browser assets without remounting.
  const contextInputRef = useRef({ connected, library, chatAssets, planRuns, sessionId: saved.session?.sessionId })

  const agent = useEveAgent({
    baseUrl: agentUrl,
    initialSession: saved.session,
    initialEvents: saved.events,
    resume: saved.session !== undefined,
    prepareSend: (input) => {
      const latest = contextInputRef.current
      const ctx = buildAgentClientContext({
        connected: latest.connected,
        library: latest.library,
        chatAssets: latest.chatAssets,
        recentPlans: latest.sessionId
          ? Object.values(latest.planRuns).filter((run) => run.sessionId === latest.sessionId)
          : [],
      })
      return {
        ...input,
        clientContext: ctx as unknown as Record<string, never>,
      }
    },
    onError: (err) => {
      if (ClientError.is(err) && (err.code === "session_expired" || err.code === "session_not_active" || err.code === "session_stranded")) {
        resettingRef.current = true
        sessionRef.current = undefined
        clearSavedEveSession()
        setSessionResetNotice(true)
        try {
          agent.newSession()
        } finally {
          resettingRef.current = false
        }
      }
      onCheckServer()
    },
  })

  const sessionId = agent.session?.sessionId
  sessionRef.current = sessionId
  const latestSnapshotRef = useRef({ status: agent.status, view: agent.view })
  latestSnapshotRef.current = { status: agent.status, view: agent.view }
  const syncSendingActivity = useCallback(() => {
    activityRef.current.sending = sendingRef.current ||
      reportSendsRef.current > 0 ||
      isAgentBusy(latestSnapshotRef.current.status) ||
      activeTurn(latestSnapshotRef.current.view) !== undefined
  }, [activityRef])
  contextInputRef.current = { connected, library, chatAssets, planRuns, sessionId }

  useEffect(() => {
    saveEveSession(agent.session, agent.events)
  }, [agent.session, agent.events])

  const resetSession = useCallback(async () => {
    if (
      resettingRef.current ||
      sendingRef.current ||
      activityRef.current.sending ||
      activityRef.current.plans > 0
    ) return
    resettingRef.current = true
    sessionRef.current = undefined
    try {
      try {
        if (agent.session) await agent.end()
      } catch {
        // Session may already be offline/ended.
      }
      clearSavedEveSession()
      setPlanDrafts({})
      setAttachedAssets([])
      setSessionResetNotice(false)
      // The draft stays (drafts are never lost); the old send error doesn't.
      setSendError(false)
      agent.newSession()
    } finally {
      resettingRef.current = false
    }
  }, [activityRef, agent])

  const prevResetNonceRef = useRef(resetNonce)
  useEffect(() => {
    if (prevResetNonceRef.current === resetNonce) return
    prevResetNonceRef.current = resetNonce
    void resetSession()
  }, [resetNonce, resetSession])

  // Attach assets clicked from the AgentSidebar.
  useEffect(() => {
    if (!draftAddition) return
    setAttachedAssets((prev) => (prev.some((a) => a.id === draftAddition.id) ? prev : [...prev, draftAddition]))
    onConsumeDraftAddition?.()
  }, [draftAddition, onConsumeDraftAddition])

  useEffect(() => {
    setAttachedAssets((current) => current.filter((asset) =>
      allAssets.some((item) => item.id === asset.id && item.rights === asset.rights),
    ))
  }, [allAssets])

  const suggest = useCallback((text: string) => {
    if (composer.trim()) setPendingSuggestion(text)
    else {
      setComposer(text)
      setPendingSuggestion(null)
    }
    composerFormRef.current?.querySelector("textarea")?.focus()
  }, [composer])

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim()
      if (!trimmed && attachedAssets.length === 0) return
      if (
        serverStatus === "offline" ||
        sendingRef.current ||
        resettingRef.current ||
        activityRef.current.sending ||
        activityRef.current.deleting ||
        activityRef.current.mutating ||
        isAgentBusy(latestSnapshotRef.current.status) ||
        activeTurn(latestSnapshotRef.current.view) !== undefined
      ) return
      setSessionResetNotice(false)

      const sentAssets = attachedAssets
      const sentSessionId = sessionRef.current
      const refs = sentAssets
        .map((a) => `[Asset: ${a.name.replace(/[\[\]|\r\n]/g, " ")} | id: ${a.id} | kind: ${a.kind}]`)
        .join(" ")
      const fullText = [trimmed, refs].filter(Boolean).join("\n")
      sendingRef.current = true
      syncSendingActivity()
      onActivityChange()
      setSending(true)
      setSendPulse((n) => n + 1)
      setSendError(false)

      try {
        await agent.send(fullText)
        if (resettingRef.current || (sentSessionId && sessionRef.current !== sentSessionId)) return
        setComposer((current) => current === rawText ? "" : current)
        setAttachedAssets((current) => current.filter((asset) => !sentAssets.some((sent) => sent.id === asset.id)))
      } catch {
        setSendError(true)
        onCheckServer()
      } finally {
        sendingRef.current = false
        syncSendingActivity()
        onActivityChange()
        setSending(false)
      }
    },
    [activityRef, agent, attachedAssets, onActivityChange, onCheckServer, serverStatus, syncSendingActivity],
  )

  const sendRawReport = useCallback(
    async (reportText: string, expectedSessionId: string) => {
      const snapshot = latestSnapshotRef.current
      const turnPolicy = activeTurn(snapshot.view) ? "queue" : undefined
      if (
        isAgentResuming(snapshot.status) ||
        resettingRef.current ||
        activityRef.current.deleting ||
        activityRef.current.mutating ||
        sessionRef.current !== expectedSessionId
      ) return
      reportSendsRef.current += 1
      syncSendingActivity()
      onActivityChange()
      try {
        await agent.send(reportText, turnPolicy ? { turnPolicy } : undefined)
      } catch {
        // Non-fatal: the completed plan and results remain visible in the card.
      } finally {
        reportSendsRef.current = Math.max(0, reportSendsRef.current - 1)
        syncSendingActivity()
        onActivityChange()
      }
    },
    [activityRef, agent, onActivityChange, syncSendingActivity],
  )

  const handleOpenUIAction = useCallback(
    (event: ActionEvent) => {
      if (event.type === "continue_conversation") {
        const prompt =
          (typeof event.params?.prompt === "string" && event.params.prompt) ||
          event.humanFriendlyMessage ||
          ""
        if (prompt.trim()) suggest(prompt)
      }
    },
    [suggest],
  )

  const launchPlan = useCallback(
    async ({
      key,
      planId,
      title,
      drafts,
      resume,
    }: {
      key: string
      planId: string
      title: string
      drafts: StepDraft[]
      resume?: PlanRunState
    }) => {
      if (
        !runsLoaded ||
        !sessionId ||
        resettingRef.current ||
        activityRef.current.deleting ||
        activityRef.current.mutating ||
        sessionRef.current !== sessionId ||
        activePlans.current.has(key)
      ) return
      if (resume && (resume.sessionId !== sessionId || resume.status !== "running")) return
      const runSessionId = sessionId
      const control = { stop: false }
      activePlans.current.set(key, control)
      activityRef.current.plans += 1
      onActivityChange()
      const latestMap = new Map(allAssets.map((a) => [a.id, a]))
      let latestObserved: PlanRunState | undefined
      let initialPersisted = false
      let final: PlanRunState | undefined

      try {
        if (resume) {
          if (unsavedRef.current.has(key)) {
            await putPlanRun(resume)
            unsavedRef.current.delete(key)
          } else if (!(await claimWaitingRun(resume))) throw Error(TAKEN)
        }
        final = await executePlan({
          key,
          planId,
          title,
          sessionId: runSessionId,
          drafts,
          assets: allAssets,
          // Keys can change in another tab while a run is paused.
          connected: resume ? hasFal() : connected,
          resume,
          shouldStop: () => control.stop,
          onUpdate: async (nextState) => {
            latestObserved = nextState
            await putPlanRun(nextState)
            initialPersisted = true
            showRun(nextState)
          },
          onAssetsProduced: async (produced, demo) => {
            produced.forEach((a) => latestMap.set(a.id, a))
            onRegisterChatAssets(produced)
            if (!demo) {
              for (const asset of [...produced].reverse()) {
                await onKeepResult(asset)
              }
            }
          },
        })
        // Stop was clicked while the pause was being saved.
        if (final.status === "waiting" && control.stop) {
          const stopped = stopWaiting(final)
          await putPlanRun(stopped)
          final = stopped
          showRun(stopped)
        }
      } catch (e) {
        if (latestObserved?.status === "waiting") {
          unsavedRef.current.add(key)
          final = { ...latestObserved, error: "The browser couldn't save this pause. Keep this tab open and pick, or save the image first." }
        } else if (resume && !initialPersisted) {
          const taken = (e as Error).message === TAKEN
          if (!taken) unsavedRef.current.add(key)
          const waitingIdx = resume.steps.findIndex((s) => s.status !== "completed")
          final = {
            ...resume,
            status: "waiting",
            finishedAt: undefined,
            error: taken ? TAKEN : "Couldn't save your choice. Try picking again.",
            steps: resume.steps.map((s, idx) => (idx === waitingIdx ? { ...s, status: "waiting" } : s)),
            drafts: (resume.drafts ?? drafts).map((d, idx) => {
              if (idx !== waitingIdx) return d
              const next: StepDraft = { ...d }
              delete next.picked
              return next
            }),
          }
        } else {
          const previous = latestObserved
            ? restorePlanRun(latestObserved)
            : {
                key,
                planId,
                title,
                status: "failed" as const,
                steps: [],
                createdAssetIds: [],
                sessionId: runSessionId,
                drafts: structuredClone([...drafts]),
                costLabel: "$0.00",
                startedAt: Date.now(),
              }
          final = {
            ...previous,
            status: "failed",
            finishedAt: Date.now(),
            error: initialPersisted
              ? "The browser couldn't save this run. Check fal.ai for any charges before trying it again."
              : "The run could not start because the browser could not save it.",
          }
        }
        showRun(final)
      } finally {
        activePlans.current.delete(key)
        activityRef.current.plans = Math.max(0, activityRef.current.plans - 1)
        onActivityChange()
        setStopping((prev) => {
          const next = new Set(prev)
          next.delete(key)
          return next
        })
      }

      if (final && final.status !== "waiting" && serverStatus === "online") {
        void sendRawReport(formatPlanResultMessage(final, latestMap), runSessionId)
      }
    },
    [
      allAssets,
      activityRef,
      connected,
      onKeepResult,
      onRegisterChatAssets,
      onActivityChange,
      runsLoaded,
      sendRawReport,
      serverStatus,
      sessionId,
      showRun,
    ],
  )

  const runPlan = useCallback(
    async (key: string, planId: string, title: string, drafts: StepDraft[]) => {
      await launchPlan({ key, planId, title, drafts })
    },
    [launchPlan],
  )

  const pickPlanOption = useCallback(
    async (key: string, option: StyleOption) => {
      if (
        !runsLoaded ||
        !sessionId ||
        resettingRef.current ||
        activityRef.current.deleting ||
        activityRef.current.mutating ||
        sessionRef.current !== sessionId ||
        activePlans.current.has(key)
      ) return
      const existing = planRunsRef.current[key]
      if (!existing || existing.sessionId !== sessionId) return
      const picked = pickOption(existing, option)
      if (!picked) return
      await launchPlan({
        key,
        planId: existing.planId,
        title: existing.title,
        drafts: picked.drafts ?? existing.drafts ?? [],
        resume: picked,
      })
    },
    [activityRef, launchPlan, runsLoaded, sessionId],
  )

  const stopPlan = useCallback(
    async (key: string) => {
      const control = activePlans.current.get(key)
      if (control) {
        if (control.stop) return
        control.stop = true
        setStopping((prev) => new Set(prev).add(key))
        return
      }
      if (
        !runsLoaded ||
        !sessionId ||
        resettingRef.current ||
        activityRef.current.deleting ||
        activityRef.current.mutating ||
        sessionRef.current !== sessionId
      ) return
      const existing = planRunsRef.current[key]
      if (!existing || existing.sessionId !== sessionId || existing.status !== "waiting") return

      const runSessionId = sessionId
      activePlans.current.set(key, { stop: true })
      activityRef.current.plans += 1
      onActivityChange()
      setStopping((prev) => new Set(prev).add(key))
      const stopped = stopWaiting(existing)
      let saved = false
      try {
        if (unsavedRef.current.has(key)) {
          await putPlanRun(stopped)
          unsavedRef.current.delete(key)
        } else if (!(await claimWaitingRun(stopped))) throw Error(TAKEN)
        saved = true
        showRun(stopped)
      } catch (e) {
        showRun({ ...existing, error: (e as Error).message === TAKEN ? TAKEN : "The browser couldn't save the stopped run. Try again." })
      } finally {
        activePlans.current.delete(key)
        activityRef.current.plans = Math.max(0, activityRef.current.plans - 1)
        onActivityChange()
        setStopping((prev) => {
          const next = new Set(prev)
          next.delete(key)
          return next
        })
      }

      if (saved && serverStatus === "online") {
        void sendRawReport(formatPlanResultMessage(stopped, new Map(allAssets.map((a) => [a.id, a]))), runSessionId)
      }
    },
    [activityRef, allAssets, onActivityChange, runsLoaded, sendRawReport, serverStatus, sessionId, showRun],
  )

  const setPlanDraft = useCallback((key: string, steps: StepDraft[]) => {
    setPlanDrafts((prev) => ({ ...prev, [key]: steps }))
  }, [])

  const runtimeValue = useMemo(
    () => ({
      assets: allAssets,
      assetsById,
      connected,
      sessionId,
      runsLoaded,
      stopping,
      planDrafts,
      planRuns,
      setPlanDraft,
      runPlan,
      pickPlanOption,
      stopPlan,
      onAddAsset,
      onSaveAsset,
      isSaved,
      onUseOnModel,
      onOpenTool,
      onInspectAsset: (asset: Asset) => setInspected(asset),
      onLoadPexels,
      onSendPrompt: suggest,
    }),
    [
      allAssets,
      assetsById,
      connected,
      sessionId,
      runsLoaded,
      stopping,
      planDrafts,
      planRuns,
      setPlanDraft,
      runPlan,
      pickPlanOption,
      stopPlan,
      onAddAsset,
      onSaveAsset,
      isSaved,
      onUseOnModel,
      onOpenTool,
      onLoadPexels,
      suggest,
    ],
  )

  const hasPausedPlan = Object.values(planRuns).some((run) => run.status === "waiting" && run.sessionId === sessionId)
  const turnOpen = activeTurn(agent.view) !== undefined
  const formattedError = formatEveError(agent.error, serverStatus === "offline")
  const busy = isAgentBusy(agent.status)
  // Typing stays allowed while Sunday is offline; sending waits for the health check to pass.
  const offline = serverStatus === "offline"
  // Reconnect shows its work: "Checking…" for at least 600 ms, then "checked just now" if Sunday is still away.
  const [reconnect, setReconnect] = useState<"idle" | "checking" | "checked">("idle")
  const reconnecting = reconnect === "checking" || (reconnect === "checked" && serverStatus === "checking")
  const reconnectNow = () => {
    setReconnect("checking")
    onCheckServer()
    window.setTimeout(() => setReconnect("checked"), 600)
  }
  syncSendingActivity()

  useEffect(() => { onActivityChange() }, [busy, onActivityChange, turnOpen])
  useEffect(() => { if (serverStatus === "online") setReconnect("idle") }, [serverStatus])

  return (
    <ChatRuntimeContext.Provider value={runtimeValue}>
      <div className="studio-pane agent-shell flex min-h-0 w-full flex-1 flex-col gap-3">
        <AgentHeader
          avatar={(size) => <BotAvatar {...AGENT_BOT} size={size} state={serverStatus === "offline" ? "sleeping" : busy || turnOpen ? "working" : "default"} />}
          status={serverStatus}
          connected={connected}
          action={agent.messages.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={sending || busy || turnOpen || activityRef.current.sending || activityRef.current.plans > 0 || hasPausedPlan || resettingRef.current}
            title={activityRef.current.plans > 0 ? "Stop or wait for active plan runs before starting a new chat." : hasPausedPlan ? "Pick an option or stop the paused plan first." : undefined}
            onClick={() => void resetSession()}
          >
            <RotateCcw />
            New chat
          </Button>
          )}
        />

        <AnimatePresence initial={false}>
          {(offline || reconnecting) && (
            <motion.div
              key="offline-notice"
              initial={still ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={still ? { opacity: 0 } : { opacity: 0, height: 0, y: -4 }}
              transition={{ duration: still ? 0.12 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="shrink-0 overflow-hidden"
            >
              <div role="status" className="agent-notice">
                <span aria-hidden className="agent-dot" data-status={reconnecting ? "checking" : "offline"} />
                <p className="min-w-0 flex-1 text-foreground">
                  Sunday is offline. Your drafts are safe.
                  {reconnect === "checked" && offline && <span className="agent-status-text text-muted-foreground"> Still offline · checked just now</span>}
                </p>
                <Button type="button" variant="ghost" size="sm" className="agent-reconnect" disabled={reconnecting} onClick={reconnectNow}>
                  {reconnecting ? <><LoaderCircle className="animate-spin" aria-hidden />Checking…</> : "Reconnect"}
                </Button>
                <details className="agent-notice-setup">
                  <summary>Setup steps</summary>
                  <p>
                    Run <code>npm run agent</code> in <code>studio/</code>, with <code>ANTHROPIC_API_KEY</code> in <code>.env.local</code>.
                  </p>
                </details>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {sessionResetNotice && (
          <p role="status" className="agent-notice">
            Previous server session expired — started a fresh conversation.
          </p>
        )}

        <ScrollArea stickToEnd={agent.messages.length > 0} className="agent-scroll min-h-0 flex-1">
          <ScrollAreaViewport role="log" aria-label="Conversation with Sunday" className="agent-viewport scroll-fade">
            <ScrollAreaContent className="mx-auto flex w-full max-w-[820px] flex-col gap-5 py-3 pr-3">
              {agent.messages.length === 0 ? (
                <div className="agent-welcome flex flex-col gap-4 rounded-(--radius-cards) bg-card p-5 shadow-(--studio-card)">
                  <div className="flex items-center justify-between gap-6">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="agent-eyebrow text-xs text-muted-foreground">
                        {serverStatus === "online" ? `${TOOLBOX.length} studio tools ready`
                          : serverStatus === "offline" ? "Tools unavailable while Sunday is offline"
                          : "Connecting to Sunday…"}
                      </span>
                      <h3 className="text-base font-medium text-foreground">
                        <BlurText text="What would you like to create?" trigger="load" delay={50} distance={10} blur={6} stepDuration={0.25} />
                      </h3>
                      <p className="text-xs text-charcoal">
                        Chat text and attachment details go to Claude. Connected image steps send their inputs to fal.ai only after you approve a plan.
                      </p>
                    </div>
                    <div aria-hidden className="agent-showcase shrink-0">
                      <BounceCards images={SHOWCASE} containerWidth={344} containerHeight={124} cardSize={100} spread={58} rotation={5}
                        pushDistance={14} animationDelay={0.1} bounciness={0.3} borderWidth={3} radius={14} style={FLAT_CARDS} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STARTERS.map((starter, index) => {
                      const needsKey = !connected && starter.requiresFal
                      return (
                        <button
                          key={starter.prompt}
                          type="button"
                          style={{ "--stagger-i": index } as CSSProperties}
                          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "agent-starter max-w-full justify-start whitespace-normal py-1.5 text-left text-xs leading-snug")}
                          disabled={agent.status === "resuming" || needsKey}
                          aria-describedby={needsKey ? "agent-starter-key-note" : undefined}
                          onClick={() => suggest(starter.prompt)}
                        >
                          {needsKey && <Lock className="size-3.5 shrink-0" aria-hidden />}
                          <span>{starter.prompt}</span>
                          {starter.requiresFal && connected && <span className="agent-starter-tag">Paid</span>}
                        </button>
                      )
                    })}
                  </div>
                  {!connected && (() => {
                    const locked = STARTERS.filter((s) => s.requiresFal).length
                    return (
                      <p id="agent-starter-key-note" className="agent-starter-note text-xs text-muted-foreground">
                        {locked} more {locked === 1 ? "starter needs" : "starters need"} a fal.ai key.{" "}
                        {onOpenSettings && (
                          <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={onOpenSettings}>
                            Add key
                          </button>
                        )}
                      </p>
                    )
                  })()}
                </div>
              ) : (
                agent.messages.map((msg) => {
                  if (msg.role === "user") {
                    const text = msg.parts
                      .filter((p): p is Extract<EveMessagePart, { type: "text" }> => p.type === "text")
                      .map((p) => p.text)
                      .join("\n")

                    if (isPlanResultMessage(text)) {
                      return null
                    }
                    const displayed = splitUserMessage(text)

                    return (
                      <ConversationBubble key={msg.id} align="end">
                        <ConversationContent animated className="agent-user-bubble flex flex-col gap-2">
                          {displayed.text && <p className="whitespace-pre-wrap">{displayed.text}</p>}
                          {displayed.attachments.length > 0 && (
                            <div role="list" aria-label="Attached images" className="flex flex-wrap gap-1.5">
                              {displayed.attachments.map((asset) => (
                                <span
                                  key={asset.id}
                                  role="listitem"
                                  className="rounded-md bg-pure-white/10 px-2 py-1 text-xs"
                                >
                                  Image: {asset.name} · {asset.kind}
                                </span>
                              ))}
                            </div>
                          )}
                        </ConversationContent>
                      </ConversationBubble>
                    )
                  }

                  return <AssistantMessage key={msg.id} message={msg} onAction={handleOpenUIAction} />
                })
              )}
            </ScrollAreaContent>
          </ScrollAreaViewport>
          {agent.messages.length > 0 && (
            <ScrollAreaScrollToEnd className="agent-scroll-end">
              <ArrowDown className="size-3.5" aria-hidden />
              Jump to latest
            </ScrollAreaScrollToEnd>
          )}
          <ScrollAreaScrollbar orientation="vertical" className="agent-scrollbar">
            <ScrollAreaThumb className="agent-thumb" />
          </ScrollAreaScrollbar>
        </ScrollArea>

        {formattedError && (
          <div role="alert" className="mx-auto flex w-full max-w-[820px] items-start gap-2 rounded-(--radius-control) bg-card p-3 text-xs text-foreground shadow-(--studio-ring)">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-charcoal" aria-hidden />
            <div className="min-w-0">
              <p className="font-medium">{formattedError.message}</p>
              {formattedError.detail && <p className="mt-1 text-charcoal">{formattedError.detail}</p>}
            </div>
          </div>
        )}

        <div className="agent-composer-wrap mx-auto w-full max-w-[820px] shrink-0">
          <form
            ref={composerFormRef}
            className="agent-composer flex flex-col"
            onSubmit={(e) => {
              e.preventDefault()
              void sendMessage(composer)
            }}
          >
            {pendingSuggestion && (
              <p role="status" className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-muted-foreground">
                Your draft is unchanged.
                <button
                  type="button"
                  className="underline underline-offset-2 hover:text-foreground"
                  onClick={() => {
                    setComposer((current) => current.trim() ? `${current}\n${pendingSuggestion}` : pendingSuggestion)
                    setPendingSuggestion(null)
                  }}
                >
                  Add suggestion to draft
                </button>
                <button type="button" className="underline underline-offset-2" onClick={() => setPendingSuggestion(null)}>
                  Dismiss
                </button>
              </p>
            )}
            {attachedAssets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 px-1">
                {attachedAssets.map((a) => (
                  <span
                    key={a.id}
                    className="agent-attach-chip inline-flex items-center gap-1.5 rounded-md bg-muted py-1 pr-1 pl-1.5 text-xs text-foreground"
                  >
                    <img src={a.src} alt="" className="size-4 rounded-sm object-cover object-top" />
                    <span className="max-w-36 truncate">{a.name}</span>
                    <button
                      type="button"
                      data-attach-remove=""
                      aria-label={`Remove ${a.name}`}
                      onClick={() => setAttachedAssets((list) => list.filter((x) => x.id !== a.id))}
                      className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <Textarea
              id="agent-message"
              aria-label="Message Sunday"
              autoResize
              submitShortcut="enter"
              value={composer}
              onValueChange={(value) => setComposer(value)}
              onSubmit={(value) => void sendMessage(value)}
              placeholder="Ask the agent to design, try on, swap fabric, or chain studio tools…"
              className="agent-textarea w-full resize-none border-0 bg-transparent px-2.5 pt-2 pb-1 text-base text-foreground outline-none placeholder:text-muted-foreground"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <DropdownMenu label="Add image" icon={<Plus className="size-4" />} items={[
                  ...(phone ? [{ label: "From library", onSelect: () => setLibraryOpen(true) }] : []),
                  ...UPLOAD_MENU.map((item, i) => ({ label: item.label, onSelect: () => setUploadKind(item.kind), separatorBefore: phone && i === 0 })),
                ]} />
                {turnOpen && (
                  <Button type="button" variant="outline" size="sm" onClick={() => void agent.cancel()}>
                    <Square className="size-3" />
                    Stop
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {offline ? (
                  <span id="agent-send-offline-hint" className="text-xs text-muted-foreground">Sunday is offline — press Reconnect to send</span>
                ) : (
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    {sending ? "Sending…" : agent.status === "resuming" ? "Resuming…" : busy || turnOpen ? "Working…" : <><kbd className="agent-kbd">↵</kbd> to send</>}
                  </span>
                )}
                {(() => {
                  const blocked = offline || sending || busy || turnOpen || activityRef.current.sending || activityRef.current.deleting || activityRef.current.mutating || (!composer.trim() && attachedAssets.length === 0)
                  const pulse = sendPulse === 0 ? undefined : sendPulse % 2 === 1 ? "a" : "b"
                  return (
                    // Glows only when there is something to send.
                    <span className="agent-send-wrap inline-flex rounded-(--radius-pills)" data-pulse={pulse}>
                      <NoiseBackground containerClassName={cn("agent-send", blocked && "glow-idle")} gradientColors={SKY_GLOW} animating={!blocked}>
                        <Button type="submit" size="icon" aria-label="Send message" aria-describedby={offline ? "agent-send-offline-hint" : undefined} disabled={blocked}>
                          {sending || busy || activityRef.current.sending ? <LoaderCircle className="animate-spin" /> : <ArrowUp />}
                        </Button>
                      </NoiseBackground>
                    </span>
                  )
                })()}
              </div>
              {sendError && (
                <div role="alert" className="flex w-full flex-wrap items-center justify-between gap-2 rounded-(--radius-control) bg-card p-2 text-xs text-foreground shadow-(--studio-ring)">
                  <span className="flex min-w-0 flex-1 items-start gap-2">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-charcoal" aria-hidden />
                    <span>Your message wasn't sent. Your draft and attachments are still here.</span>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={offline || sending || busy || turnOpen || activityRef.current.sending}
                    onClick={() => void sendMessage(composer)}
                  >
                    Try again
                  </Button>
                </div>
              )}
            </div>
          </form>
        </div>

        {phone && (
          <LibrarySheet
            open={libraryOpen}
            onOpenChange={setLibraryOpen}
            title="Add from library"
            description="Pick an image to add to your message."
            kinds={UPLOAD_KINDS}
            assets={allAssets}
            onPick={attach}
            onAdd={(asset) => { onAddAsset(asset); attach(asset) }}
          />
        )}

        {uploadKind && (
          <AddAssetDialog
            kind={uploadKind}
            open={true}
            hideTrigger
            onOpenChange={(open) => {
              if (!open) setUploadKind(null)
            }}
            onAdd={(asset) => {
              onAddAsset(asset)
              setAttachedAssets((prev) => [...prev, asset])
              setUploadKind(null)
            }}
          />
        )}

        <Dialog open={inspected !== null} onOpenChange={(open) => { if (!open) setInspected(null) }}>
          <DialogContent
            className="w-[min(calc(100vw-1.5rem),540px)]"
            title={inspected?.name ?? ""}
            description={inspected ? `${KIND_LABEL[inspected.kind]} · ${inspected.aiGenerated ? "AI-generated" : "Studio asset"}` : ""}
          >
            {inspected && (
              <>
                <div className="overflow-hidden rounded-xl bg-paper-white ring-1 ring-border">
                  <img
                    src={inspected.src}
                    alt={inspected.name}
                    className={cn(
                      "max-h-[60svh] w-full object-contain",
                      inspected.kind === "sketch" && "bg-white p-4",
                    )}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Status tone={checkRights(inspected).tone}>{checkRights(inspected).label}</Status>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onSaveAsset(inspected)}
                      disabled={isSaved(inspected)}
                    >
                      <BookmarkPlus />
                      {isSaved(inspected) ? "Saved" : "Save"}
                    </Button>
                    <a
                      data-slot="button"
                      href={inspected.src}
                      download={`${inspected.name}.${imageExtension(inspected.src)}`}
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    >
                      <Download />
                      Download
                    </a>
                    <AssetActions
                      asset={inspected}
                      disabled={assetActionsDisabled}
                      onEdit={onEditRights}
                      onRemove={async (asset) => {
                        await onRemoveAsset(asset)
                        setInspected(null)
                      }}
                    />
                    <DialogClose className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
                      Close
                    </DialogClose>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ChatRuntimeContext.Provider>
  )
}
