import { archive, type Snapshot } from "./archive";

// Only read the original object stores. Abort accidental database creation on fresh profiles.
async function legacy<T>(
  read: (db: IDBDatabase) => Promise<T>,
  empty: T,
): Promise<T> {
  if (typeof indexedDB === "undefined") return empty;
  const db = await new Promise<IDBDatabase | null>((resolve, reject) => {
    const req = indexedDB.open("vult-exi-aviation");
    req.onupgradeneeded = () => {
      req.transaction!.abort();
      resolve(null);
    };
    req.onblocked = () => reject(Error("Browser database is busy."));
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  if (!db) return empty;
  try {
    return await read(db);
  } finally {
    db.close();
  }
}
export function browserSnapshots() {
  return legacy<string[]>(
    (db) =>
      new Promise((resolve, reject) => {
        const req = db
          .transaction("records", "readonly")
          .objectStore("records")
          .getAllKeys();
        req.onsuccess = () => resolve(req.result.map(String).reverse());
        req.onerror = () => reject(req.error);
      }),
    [],
  );
}
export async function copyBrowserSnapshot(id: string) {
  const snapshot = await legacy<Snapshot | null>(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(
          ["records", "feedback", "audit_log"],
          "readonly",
        );
        const get = (name: string) => tx.objectStore(name).get(id);
        const data = get("records"),
          feedback = get("feedback"),
          audit = get("audit_log");
        tx.oncomplete = () =>
          data.result && feedback.result && audit.result
            ? resolve({
                ...data.result,
                ...feedback.result,
                audit: audit.result,
              })
            : reject(Error("Incomplete browser snapshot."));
        tx.onabort = () => reject(tx.error);
      }),
    null,
  );
  if (!snapshot) throw Error("Browser snapshot unavailable.");
  return archive(snapshot, "indexeddb:" + id);
}
