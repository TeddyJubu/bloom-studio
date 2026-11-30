export function accepts(file: { name: string; type: string }, accept: string[]) {
  return accept.some((a) => a.startsWith(".") ? file.name.toLowerCase().endsWith(a)
    : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a)
}

export function pickFile<F extends { name: string; type: string }>(files: Iterable<F>, accept: string[]) {
  return [...files].find((f) => accepts(f, accept))
}

/** Text copied from apps such as spreadsheets carries a picture of itself: in a text field, that stays a text paste. */
export function pastedFile<F extends { name: string; type: string }>(files: Iterable<F>, accept: string[], inTextField: boolean, hasText: boolean) {
  return inTextField && hasText ? undefined : pickFile(files, accept)
}
