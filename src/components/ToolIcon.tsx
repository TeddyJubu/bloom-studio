import {
  ArrowLeftRight, Blend, Brush, Camera, Columns3, Combine, Eraser, Expand, FlipHorizontal2, Flower2, GalleryHorizontalEnd, Grid3x3, Image, ImageMinus, Layers, Layers2, LayoutGrid,
  Maximize2, Mountain, MoveHorizontal, Orbit, PaintBucket, Palette, PencilRuler, PenLine, PenTool, Scaling, ScanSearch, Scissors, Shirt, SlidersHorizontal, Sparkles, SquareDashed, Stamp, Type, WandSparkles, Zap, type LucideIcon,
} from "lucide-react"

const ICONS: Record<string, LucideIcon | undefined> = {
  "real-time": Zap, "text-to-image": Type, collage: LayoutGrid, "style-fusion": Blend, "style-extension": GalleryHorizontalEnd, redesign: WandSparkles,
  silhouette: MoveHorizontal, "back-view": FlipHorizontal2, "matching-set": Layers2, turnaround: Columns3, "multi-angle": Orbit, "white-background": SquareDashed, "sketch-print": Flower2, "sketch-fabric": PenLine, "fabric-swap": ArrowLeftRight,
  "pattern-maker": Grid3x3, "pattern-extractor": ScanSearch, "pattern-extension": Maximize2, "pattern-fusion": Combine, "pattern-modification": SlidersHorizontal, "pattern-texture": Layers,
  "image-editor": Brush, extractor: Scissors, "background-remover": ImageMinus, "background-changer": Image, extender: Expand, upscaler: Scaling, "smart-recolor": PaintBucket, "magic-eraser": Eraser, "watermark-removal": Stamp,
  illustration: Palette, "try-on": Shirt, campaign: Mountain, catalog: Camera, "dress-to-sketch": PenTool, "sketch-clean": PencilRuler, "sketch-to-dress": Sparkles,
}
export function ToolIcon({ id }: { id: string }) {
  const Icon = ICONS[id] ?? Sparkles
  return <Icon aria-hidden />
}
