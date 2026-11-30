export function accepts(file: { name: string; type: string }, accept: string[]) {
  return accept.some((a) => a.startsWith(".") ? file.name.toLowerCase().endsWith(a)
    : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a)
}
