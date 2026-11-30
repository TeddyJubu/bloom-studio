// Print a function or variable from the compiled reference build.
import { readFileSync, readdirSync } from "node:fs"
const dir = new URL("../../assets/", import.meta.url)
const src = readFileSync(new URL(readdirSync(dir).find((f) => /^index-.*\.js$/.test(f)), dir), "utf8")
const [name, chars = "1500"] = process.argv.slice(2)
const esc = name.replace(/[$]/g, "\\$&")
// App code is the last stretch of the bundle; React uses the same short names earlier.
for (const from of [460000, 220000, 0]) {
  const m = new RegExp(`function ${esc}\\(|[,; ]${esc}=`).exec(src.slice(from))
  if (m) { console.log(src.slice(from + m.index, from + m.index + Number(chars))); process.exit() }
}
process.exitCode = 1
