import type { Asset, HistoryItem } from "./types"

interface Stores { library: Asset; history: HistoryItem }

let opening: Promise<IDBDatabase> | undefined
function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("image-studio", 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore("library", { keyPath: "item.id" })
      req.result.createObjectStore("history", { keyPath: "item.id" })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((e) => { opening = undefined; throw e })
  return opening
}
async function run<T>(stores: (keyof Stores)[], mode: IDBTransactionMode, fn: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const tx = (await open()).transaction(stores, mode)
  const req = fn(tx)
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req?.result)
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

export async function put<S extends keyof Stores>(store: S, item: Stores[S]) {
  await run([store], "readwrite", (tx) => { tx.objectStore(store).put({ item, savedAt: Date.now() }) })
  // Ask the browser not to evict paid-for images when disk space is low.
  void navigator.storage?.persist?.()
}
export async function deleteItem<S extends keyof Stores>(store: S, id: string) {
  await run([store], "readwrite", (tx) => { tx.objectStore(store).delete(id) })
}
/** Oldest first. */
export async function all<S extends keyof Stores>(store: S): Promise<Stores[S][]> {
  const rows = (await run<{ item: Stores[S]; savedAt: number }[]>([store], "readonly", (tx) => tx.objectStore(store).getAll())) ?? []
  return rows.sort((a, b) => a.savedAt - b.savedAt).map((r) => r.item)
}
export async function clear() {
  await run(["library", "history"], "readwrite", (tx) => { tx.objectStore("library").clear(); tx.objectStore("history").clear() })
}
