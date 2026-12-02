import { Pin } from "lucide-react"
import { Tooltip } from "@/components/arc/tooltip/tooltip"
import { Button } from "@/components/ui/button"

export function PinButton({ name, pinned, onToggle }: { name: string; pinned: boolean; onToggle: () => void }) {
  return (
    <Tooltip content={pinned ? "Unpin" : "Pin to the sidebar"}>
      <Button variant="ghost" size="icon-sm" className="pin-button quiet" aria-label={`Pin ${name}`} aria-pressed={pinned} onClick={onToggle}>
      <Pin className={pinned ? "fill-current" : undefined} />
    </Button>
    </Tooltip>
  )
}
