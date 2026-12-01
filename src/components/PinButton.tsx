import { Pin } from "lucide-react"
import { Button } from "@/components/ui/button"

export function PinButton({ name, pinned, onToggle }: { name: string; pinned: boolean; onToggle: () => void }) {
  return (
    <Button variant="outline" size="icon-sm" aria-label={`Pin ${name}`} aria-pressed={pinned} title={pinned ? "Unpin" : "Pin to the sidebar"} onClick={onToggle}>
      <Pin className={pinned ? "fill-current" : undefined} />
    </Button>
  )
}
