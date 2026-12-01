import {
  ArrowLeftRight, Blend, Brush, Camera, Columns3, Eraser, Expand, FlipHorizontal2, Flower2, GalleryHorizontalEnd, Grid3x3, Image, Layers2, LayoutGrid,
  Mountain, MoveHorizontal, Orbit, Palette, PencilRuler, PenLine, PenTool, Scaling, Scissors, Shirt, Sparkles, SquareDashed, Type, WandSparkles, Zap, type LucideIcon,
} from "lucide-react"

const ICONS: Record<string, LucideIcon | undefined> = {
  "real-time": Zap, "text-to-image": Type, collage: LayoutGrid, "style-fusion": Blend, "style-extension": GalleryHorizontalEnd, redesign: WandSparkles,
  silhouette: MoveHorizontal, "back-view": FlipHorizontal2, "matching-set": Layers2, turnaround: Columns3, "multi-angle": Orbit, "white-background": SquareDashed, "sketch-print": Flower2, "sketch-fabric": PenLine, "fabric-swap": ArrowLeftRight,
  "pattern-maker": Grid3x3, "image-editor": Brush, extractor: Scissors, "background-remover": Eraser, "background-changer": Image, extender: Expand, upscaler: Scaling,
  illustration: Palette, "try-on": Shirt, campaign: Mountain, catalog: Camera, "dress-to-sketch": PenTool, "sketch-clean": PencilRuler, "sketch-to-dress": Sparkles,
}
export function ToolIcon({ id }: { id: string }) {
  const Icon = ICONS[id] ?? Sparkles
  return <Icon aria-hidden />
}
