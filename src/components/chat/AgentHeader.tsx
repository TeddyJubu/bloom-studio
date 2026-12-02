import type { ReactNode } from "react"

type ServerStatus = "online" | "checking" | "offline"
type Props = { avatar: (size: number) => ReactNode; status: ServerStatus; connected: boolean; action?: ReactNode }

const STATUS_WORD = { online: "Online", checking: "Checking…", offline: "Offline" } as const

/** The agent page's header: Sunday, and one split capsule for the server status and the fal.ai mode. */
export function AgentHeader({ avatar, status, connected, action }: Props) {
  const modeNote = connected ? "fal.ai key set" : "Add a fal.ai key for paid runs"
  return (
    <header className="agent-head">
      {avatar(52)}
      <div className="min-w-0 flex-1">
        <h2 className="text-heading font-extrabold">Sunday</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Plan fashion workflows, review the estimate, and approve image steps before they run.
        </p>
      </div>
      <div className="agent-capsule" role="status">
        {/* The colour says the state; the word says it to everyone else. */}
        <span><span aria-hidden className="agent-dot" data-status={status} />{STATUS_WORD[status]}</span>
        <span title={modeNote}>
          {connected ? "Full mode" : "Demo mode"}
          <span className="sr-only">: {modeNote}</span>
        </span>
      </div>
      {action}
    </header>
  )
}
