import { Download, Images, SearchX } from "lucide-react"
import { DropdownMenu } from "@/components/arc/dropdown-menu/dropdown-menu"
import { EmptyState } from "@/components/arc/empty-state/empty-state"
import { Button, buttonVariants } from "@/components/ui/button"
import { Count } from "@/components/ui/count"
import { slotFor } from "@/components/slots"
import type { ArchiveEntry } from "@/lib/archive"
import { imageExtension } from "@/lib/download"
import { checkRights } from "@/lib/rights"
import { TOOLBOX, type Tool } from "@/lib/tools"
import { cn } from "@/lib/utils"

interface Props {
  entry?: ArchiveEntry
  onUse: (entry: ArchiveEntry, tool: Tool) => void
  onOpenTools: () => void
  query: string
  savedCount: number
  error: string | null
  onRetry: () => void
}

export function HistoryArchive({ entry, onUse, onOpenTools, query, savedCount, error, onRetry }: Props) {
  const asset = entry?.asset
  const rights = asset ? checkRights(asset) : undefined
  const compatibleTools =
    asset && rights?.allowed
      ? TOOLBOX.filter((tool) => slotFor(tool, asset.kind) && (!tool.only || tool.only.includes(asset.rights.basis)))
      : []

  return (
    <section className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-y-auto pt-1">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-heading font-w450">History</h2>
          <p className="mt-1 text-sm text-muted-foreground">Every image made in Tools and Agent.</p>
        </div>
        <span className="stamp text-muted-foreground">
          <Count value={savedCount} /> saved {savedCount === 1 ? "result" : "results"}
        </span>
      </header>
      {error && (
        <div role="alert" className="agent-notice">
          <span aria-hidden className="agent-dot" data-status="offline" />
          <p className="min-w-0 flex-1 text-foreground">{error}</p>
          <Button type="button" variant="ghost" size="sm" className="agent-reconnect" onClick={onRetry}>Retry</Button>
        </div>
      )}

      {entry ? (
        <figure className="mx-auto flex min-h-[12rem] w-full min-w-0 flex-1 flex-col px-1">
          <div className="history-frame flex min-h-[12rem] min-w-0 max-h-[65svh] flex-1 items-center justify-center overflow-hidden p-2">
            <img
              key={entry.id}
              src={entry.src}
              alt={entry.title}
              className="h-full w-full max-h-full max-w-full object-contain"
            />
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-sm font-medium text-foreground">{entry.title}</h3>
              <p className="mt-0.5 stamp text-muted-foreground">{entry.detail}</p>
              {entry.asset?.rights.credit && (
                <p className="mt-1 stamp text-muted-foreground">Credit: {entry.asset.rights.credit}</p>
              )}
              {rights && !rights.allowed && (
                <p className="mt-1 text-xs text-muted-foreground">{rights.reason}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                data-slot="button"
                href={entry.src}
                download={`${entry.title}.${imageExtension(entry.src)}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                <Download />
                Download
              </a>
              {compatibleTools.length > 0 && (
                <DropdownMenu label="Use in a tool" items={compatibleTools.map((tool) => ({ label: tool.name, onSelect: () => onUse(entry, tool) }))} />
              )}
            </div>
          </figcaption>
        </figure>
      ) : (
        <div role="status" className="my-auto w-full">
          <EmptyState
            icon={query.trim() ? <SearchX /> : <Images />}
            title={query.trim() ? `No results for “${query.trim()}”.` : "Nothing saved yet."}
            description={query.trim()
              ? "Try another search, or open Tools to make something new."
              : "Images from Tools and Agent appear here. Start with a tool or ask Agent to create an image."}
            action={<Button variant={query.trim() ? "outline" : "default"} onClick={onOpenTools}>Open Tools</Button>}
          />
        </div>
      )}
    </section>
  )
}
