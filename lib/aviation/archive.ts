import type { Dataset } from "./engine";
import type { Decision, Label } from "./pairs";
import type { Reviews } from "./review";
import { edges } from "./graph";
import { extract } from "./extract";

export type Feedback = {
  decision: Decision;
  time: string;
  action: string;
  label?: Label;
  note: string;
  engineer: string;
  aircraft: string[];
  type: string;
};
export type Snapshot = {
  workspace: string;
  data: Dataset;
  reviews: Reviews;
  feedback: Feedback[];
  audit: string[];
};
const tables = [
  "aircraft",
  "components",
  "records",
  "defects",
  "actions",
  "results",
  "feedback",
  "audit_log",
  "graph_edges",
];
function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("vult-exi-aviation", 1);
    req.onupgradeneeded = () =>
      tables.forEach((name) => req.result.createObjectStore(name));
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}
export async function archive(s: Snapshot) {
  const db = await connect();
  const id = new Date().toISOString() + " / " + crypto.randomUUID();
  const tx = db.transaction(tables, "readwrite");
  const write = (table: string, data: unknown) =>
    tx.objectStore(table).add(data, id);
  const rows = s.data.records;
  const facts = rows.map((r) => {
    const x = extract(r);
    return {
      id: r.report_id,
      aircraft: x.aircraft,
      component: x.component,
      position: x.position,
      symptom: x.symptom,
      ata: x.ata,
      action: x.action,
    };
  });
  write("records", { workspace: s.workspace, data: s.data });
  write("aircraft", [...new Set(facts.map((x) => x.aircraft).filter(Boolean))]);
  write("components", [
    ...new Set(facts.map((x) => x.component).filter(Boolean)),
  ]);
  write("defects", facts);
  write(
    "actions",
    facts.filter((x) => x.action),
  );
  write(
    "results",
    s.feedback.map((f) => f.decision),
  );
  write("feedback", { feedback: s.feedback, reviews: s.reviews });
  write("audit_log", s.audit);
  write("graph_edges", rows.flatMap(edges));
  db.close();
  return new Promise<string>((resolve, reject) => {
    tx.oncomplete = () => resolve(id);
    tx.onabort = () => reject(tx.error);
  });
}
export async function snapshots() {
  const db = await connect();
  const request = db.transaction("records").objectStore("records").getAllKeys();
  db.close();
  return new Promise<string[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result.map(String).reverse());
    request.onerror = () => reject(request.error);
  });
}
export async function restore(id: string) {
  const db = await connect();
  const tx = db.transaction(tables);
  const get = (name: string) => tx.objectStore(name).get(id);
  const data = get("records"),
    reviews = get("feedback"),
    audit = get("audit_log");
  db.close();
  return new Promise<Snapshot>((resolve, reject) => {
    tx.oncomplete = () =>
      data.result
        ? resolve({ ...data.result, ...reviews.result, audit: audit.result })
        : reject();
    tx.onabort = () => reject(tx.error);
  });
}
