import { lazy, Suspense, type ComponentProps } from "react"
import type { BotAvatar as Bot } from "bot-avatars"

// The animated avatar is a library of its own: loaded after the first paint, with a plain circle in its place until then.
const Loaded = lazy(() => import("bot-avatars").then((m) => ({ default: m.BotAvatar })))

/** BotAvatar from bot-avatars, loaded on demand. */
export function BotAvatar(props: ComponentProps<typeof Bot>) {
  const size = props.size ?? 48
  return (
    <Suspense fallback={<span aria-hidden className="agent-bot-placeholder" style={{ width: size, height: size }} />}>
      <Loaded {...props} />
    </Suspense>
  )
}
