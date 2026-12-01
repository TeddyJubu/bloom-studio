import { Fragment } from "react"

function renderInline(text: string) {
  const nodes: React.ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let key = 0

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0
    if (index > last) nodes.push(text.slice(last, index))
    const token = match[0]
    if (token.startsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-medium text-foreground">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key++} className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground">
          {token.slice(1, -1)}
        </code>,
      )
    }
    last = index + token.length
  }

  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function ProseBlock({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/)
  return (
    <div className="flex flex-col gap-2 text-sm leading-relaxed text-foreground">
      {blocks.map((block, idx) => {
        const trimmed = block.trim()
        if (!trimmed) return null

        if (trimmed.startsWith("```")) {
          const lines = trimmed.split("\n")
          const body = lines.slice(1, lines.at(-1)?.trim() === "```" ? -1 : undefined).join("\n")
          return (
            <pre key={idx} className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-[12px] text-foreground">
              <code>{body}</code>
            </pre>
          )
        }

        const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed)
        if (headingMatch) {
          return (
            <h3 key={idx} className="text-sm font-medium text-foreground">
              {renderInline(headingMatch[2])}
            </h3>
          )
        }

        const lines = trimmed.split("\n")
        const isBullet = lines.every((l) => /^[-*]\s+/.test(l.trim()))
        if (isBullet) {
          return (
            <ul key={idx} className="flex list-disc flex-col gap-1 pl-5 text-sm text-charcoal">
              {lines.map((l, i) => (
                <li key={i}>{renderInline(l.trim().replace(/^[-*]\s+/, ""))}</li>
              ))}
            </ul>
          )
        }

        const isOrdered = lines.every((l) => /^\d+\.\s+/.test(l.trim()))
        if (isOrdered) {
          return (
            <ol key={idx} className="flex list-decimal flex-col gap-1 pl-5 text-sm text-charcoal">
              {lines.map((l, i) => (
                <li key={i}>{renderInline(l.trim().replace(/^\d+\.\s+/, ""))}</li>
              ))}
            </ol>
          )
        }

        return (
          <p key={idx} className="whitespace-pre-wrap text-sm text-foreground">
            {lines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {renderInline(line)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}
