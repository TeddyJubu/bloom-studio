export type ChatSegment =
  | { kind: "prose"; text: string }
  | { kind: "ui"; code: string; streaming: boolean }

export interface UserAttachment { name: string; id: string; kind: string }

function attachmentTags(line: string): UserAttachment[] | null {
  const pattern = /\[Asset: ([^\[\]\|\r\n]+) \| id: ([^\[\]\|\r\n]+) \| kind: ([^\[\]\|\r\n]+)\]/g
  const attachments: UserAttachment[] = []
  let cursor = 0
  for (const match of line.matchAll(pattern)) {
    if (line.slice(cursor, match.index).trim()) return null
    attachments.push({ name: match[1].trim(), id: match[2], kind: match[3] })
    cursor = match.index + match[0].length
  }
  return attachments.length && !line.slice(cursor).trim() ? attachments : null
}

export function splitUserMessage(raw: string): { text: string; attachments: UserAttachment[] } {
  const lineBreak = raw.lastIndexOf("\n")
  const line = raw.slice(lineBreak + 1).replace(/\r$/, "")
  const attachments = attachmentTags(line)
  if (!attachments) return { text: raw, attachments: [] }
  return {
    text: lineBreak < 0 ? "" : raw.slice(0, lineBreak).replace(/\r$/, ""),
    attachments,
  }
}

const OPENUI_OPEN = /^```openui(?:-lang)?\s*$/i
const FENCE_CLOSE = /^```\s*$/
const PARTIAL_OPEN_FENCE = /^`{1,3}(?:o(?:p(?:e(?:n(?:u(?:i(?:-l(?:a(?:n(?:g)?)?)?)?)?)?)?)?)?)?$/i
const UNFENCED_ROOT = /^root\s*=\s*ChatBlock\(/

/**
 * Splits mixed prose and ```openui-lang fenced blocks in document order,
 * preserving streaming OpenUI blocks before their closing fence arrives.
 */
export function parseChatSegments(raw: string, isStreaming = false): ChatSegment[] {
  if (!raw) return []
  const lines = raw.split(/\r?\n/)
  const segments: ChatSegment[] = []
  let proseLines: string[] = []
  let uiLines: string[] | null = null

  const flushProse = () => {
    const text = proseLines.join("\n").trim()
    proseLines = []
    if (text) segments.push({ kind: "prose", text })
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()

    if (uiLines !== null) {
      if (FENCE_CLOSE.test(trimmed)) {
        const code = uiLines.join("\n").trim()
        uiLines = null
        if (code) segments.push({ kind: "ui", code, streaming: false })
      } else {
        uiLines.push(line)
      }
      continue
    }

    if (OPENUI_OPEN.test(trimmed)) {
      flushProse()
      uiLines = []
      continue
    }

    // While streaming, hold back a trailing partial ```openui-lang opener line.
    if (isStreaming && i === lines.length - 1 && PARTIAL_OPEN_FENCE.test(trimmed)) {
      continue
    }

    proseLines.push(line)
  }

  if (uiLines !== null) {
    const code = uiLines.join("\n").trim()
    if (code) segments.push({ kind: "ui", code, streaming: isStreaming })
    return segments
  }

  if (segments.length === 0 && UNFENCED_ROOT.test(raw.trim())) {
    return [{ kind: "ui", code: raw.trim(), streaming: isStreaming }]
  }

  flushProse()
  return segments
}
