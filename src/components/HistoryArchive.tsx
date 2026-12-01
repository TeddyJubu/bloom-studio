import { Download } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu"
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
}

export function HistoryArchive({ entry, onUse, onOpenTools, query, savedCount }: Props) {
  const asset = entry?.asset
  const rights = asset ? checkRights(asset) : undefined
  const compatibleTools =
    asset && rights?.allowed ? TOOLBOX.filter((tool) => slotFor(tool, asset.kind)) : []

  return (
    <section className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-y-auto pt-1">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-heading font-w450">History</h2>
          <p className="mt-1 text-sm text-muted-foreground">Saved results from Tools and Agent.</p>
        </div>
        <span className="stamp text-muted-foreground">
          {savedCount} saved {savedCount === 1 ? "result" : "results"}
        </span>
      </header>

      {entry ? (
        <figure className="mx-auto flex min-h-[12rem] w-full min-w-0 flex-1 flex-col px-1">
          <div className="flex min-h-[12rem] min-w-0 max-h-[65svh] flex-1 items-center justify-center overflow-hidden rounded-lg bg-muted/40 p-2 ring-1 ring-foreground/5">
            <img
              src={entry.src}
              alt={entry.title}
              className="h-full w-full max-h-full max-w-full object-contain"
            />
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t py-3">
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-sm font-medium text-foreground">{entry.title}</h3>
              <p className="mt-0.5 stamp text-muted-foreground">{entry.detail}</p>
              {entry.sample && <p className="mt-1 stamp text-charcoal">Download only</p>}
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
                <Menu>
                  <MenuTrigger type="button" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                    Use in a tool
                  </MenuTrigger>
                  <MenuContent side="bottom" align="end">
                    {compatibleTools.map((tool) => (
                      <MenuItem key={tool.id} onClick={() => onUse(entry, tool)}>
                        {tool.name}
                      </MenuItem>
                    ))}
                  </MenuContent>
                </Menu>
              )}
            </div>
          </figcaption>
        </figure>
      ) : (
        <div role="status" className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-2 px-5 py-8">
          <h3 className="text-sm font-medium text-foreground">
            {query.trim() ? `No results for “${query.trim()}”.` : "Nothing saved yet."}
          </h3>
          <p className="text-sm text-muted-foreground">
            {query.trim()
              ? "Try another search, or open Tools to make something new."
              : "Saved results from Tools and Agent will appear here. Start with a tool or ask Agent to create an image."}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onOpenTools}>
            Open Tools
          </Button>
        </div>
      )}
    </section>
  )
}
