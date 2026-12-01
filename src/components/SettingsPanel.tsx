import type { ReactNode } from "react"
import { Dices, Lock, LockOpen, Plus } from "lucide-react"
import { Avatar } from "@/components/arc/avatar/avatar"
import { Slider } from "@/components/arc/slider/slider"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { RadioCard, RadioGroup } from "@/components/ui/radio"
import { Segmented } from "@/components/ui/segmented"
import { Separator } from "@/components/ui/separator"
import { Tab, TabPanel, Tabs, TabsList } from "@/components/ui/tabs"
import { RATIOS, STYLES } from "@/lib/data"
import type { Settings } from "@/lib/types"

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b p-4 last:border-b-0">
      <div className="flex items-center justify-between">
        <h2 className="stamp">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

interface Props {
  settings: Settings
  previewSrc: string
  seedLocked: boolean
  onChange: (change: Partial<Settings>) => void
  onToggleSeedLock: () => void
  onRandomizeSeed: () => void
}

export function SettingsPanel({ settings, previewSrc, seedLocked, onChange, onToggleSeedLock, onRandomizeSeed }: Props) {
  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex gap-1">
          <Avatar size="sm" name="N T" />
          <Avatar size="sm" name="S K" />
        </div>
        <Button variant="outline" size="sm">Share</Button>
      </div>
      <Separator />
      <Tabs defaultValue="generate" className="flex min-h-0 flex-1 flex-col">
        <div className="p-3">
          <TabsList fill aria-label="Panel">
            <Tab value="generate">Generate</Tab>
            <Tab value="edit">Edit</Tab>
          </TabsList>
        </div>
        <Separator />
        <TabPanel value="generate" className="scroll-fade overflow-y-auto">
          <Section title="Aspect ratio">
            <Segmented label="Aspect ratio" value={settings.ratio} onValueChange={(ratio) => onChange({ ratio })}
              className="[&_button]:h-12 [&_button]:px-0 [&_button>span:last-child]:flex-col-reverse"
              options={RATIOS.map((r) => ({ value: r.value, label: r.value, accessory: <span aria-hidden className="rounded-[3px] border-[1.5px] border-current" style={{ width: r.glyph[0], height: r.glyph[1] }} /> }))} />
          </Section>
          <Section title="Style" action={<Button variant="ghost" size="icon-xs" aria-label="Add style"><Plus /></Button>}>
            <RadioGroup aria-label="Style" value={settings.style} onValueChange={(style) => onChange({ style })} className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <RadioCard key={s.value} value={s.value} className="relative aspect-[1.15] overflow-hidden rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:ring-2 data-checked:ring-foreground data-checked:ring-offset-2 data-checked:ring-offset-card">
                  <img src={previewSrc} alt="" className="size-full object-cover object-[50%_35%]" style={{ filter: s.filter }} />
                  <span className="absolute bottom-1.5 left-1.5 photo-tag stamp">{s.label}</span>
                </RadioCard>
              ))}
            </RadioGroup>
          </Section>
          <Section title="Images">
            <Segmented label="Number of images" value={String(settings.count)} onValueChange={(v) => onChange({ count: Number(v) })} options={["1", "2", "3", "4"].map((n) => ({ value: n, label: n }))} />
            <Slider className="[&>div:first-child>span:first-child]:stamp" label="Prompt strength" min={1} max={12} step={0.5} format={(v) => v.toFixed(1)} value={settings.strength} onValueChange={(strength) => onChange({ strength })} />
          </Section>
          <Section title="Seed">
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Dices className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input label="Seed" hideLabel inputMode="numeric" value={settings.seed} onChange={(e) => onChange({ seed: e.currentTarget.value.replace(/\D/g, "") })} className="pl-8 font-mono tabular-nums" />
              </div>
              <Button variant="outline" size="icon" aria-label="New random seed" onClick={onRandomizeSeed} disabled={seedLocked}><Dices /></Button>
              <Button variant="outline" size="icon" aria-label={seedLocked ? "Unlock seed" : "Lock seed"} aria-pressed={seedLocked} onClick={onToggleSeedLock}>
                {seedLocked ? <Lock /> : <LockOpen />}
              </Button>
            </div>
          </Section>
        </TabPanel>
        <TabPanel value="edit" className="p-4 text-xs text-muted-foreground">
          Pick the brush or eraser in the toolbar to paint over part of the image, then describe the change.
        </TabPanel>
      </Tabs>
    </Card>
  )
}
