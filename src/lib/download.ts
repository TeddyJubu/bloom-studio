export function imageExtension(src: string) {
  const type = /^data:image\/([^;,]+)/i.exec(src)?.[1]?.toLowerCase()
  if (type) return ({ jpeg: "jpg", "svg+xml": "svg", "x-icon": "ico" } as Record<string, string>)[type] ?? type
  if (/^(?:\.?\/)?(?:images|fashion)\/.*\.png(?:[?#]|$)/i.test(src)) return "jpg"
  const ext = /\.(png|svg|jpe?g|webp|gif|avif)(?:[?#]|$)/i.exec(src)?.[1]?.toLowerCase()
  return ext === "jpeg" ? "jpg" : ext ?? "png"
}
