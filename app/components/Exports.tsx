import {
  browserSnapshots,
  copyBrowserSnapshot,
} from "../../lib/aviation/legacy";
import { fromExport } from "../../lib/aviation/snapshot";
import { useState, useEffect } from "react";
import {
  archive,
  snapshots,
  restore,
  type Snapshot,
} from "../../lib/aviation/archive";
import { History } from "./Feedback";
import type { Analysis } from "../../lib/aviation/engine";

export default function Exports({
  snapshot,
  onSaved,
  load,
  download,
  analysis,
}: {
  snapshot: Snapshot;
  onSaved: () => void;
  load: (s: Snapshot) => void;
  download: () => void;
  analysis: Analysis;
}) {
  const [list, set] = useState<string[]>([]);
  const [status, message] = useState("");
  const [busy, wait] = useState(false);
  const [legacy, showLegacy] = useState<string[]>([]);
  useEffect(() => {
    snapshots()
      .then(set)
      .catch(() =>
        message("PostgreSQL unavailable. Check the server connection."),
      );
    browserSnapshots()
      .then(showLegacy)
      .catch(() => message("Could not read the browser archive."));
  }, []);
  async function persist(work: () => Promise<string>, label: string) {
    wait(true);
    message("Saving to PostgreSQL...");
    try {
      const id = await work();
      set((old) => [id, ...old.filter((x) => x !== id)]);
      message(label + " " + id);
    } catch (e) {
      message(
        (e instanceof Error ? e.message : "Could not save snapshot.") +
          " Original data retained.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel lab">
      <div className="no-print lab">
        <h2>PostgreSQL archive</h2>
        <p>
          Imports and review edits save automatically. Save a separate copy here
          at any time. Anyone with access to this local app can read saved
          records.
        </p>
        <div className="line">
          <button
            disabled={busy}
            onClick={() =>
              persist(async () => {
                const id = await archive(snapshot);
                onSaved();
                return id;
              }, "Saved snapshot")
            }
          >
            Save snapshot
          </button>
          <button onClick={download}>Export review JSON</button>
          <button className="primary" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
        <p role="status">{status}</p>
        <details open>
          <summary>PostgreSQL snapshots ({list.length})</summary>
          <button
            disabled={busy}
            onClick={() =>
              snapshots()
                .then((ids) => {
                  set(ids);
                  message("Archive refreshed.");
                })
                .catch(() => message("PostgreSQL unavailable."))
            }
          >
            Refresh list
          </button>
          {list.map((id) => (
            <div key={id}>
              <button
                disabled={busy}
                onClick={async () => {
                  if (
                    !confirm(
                      "Load this snapshot in place of the current tab? Unsaved work will be lost.",
                    )
                  )
                    return;
                  wait(true);
                  try {
                    load(await restore(id));
                  } catch {
                    message("Could not open snapshot.");
                  } finally {
                    wait(false);
                  }
                }}
              >
                Open {id}
              </button>
            </div>
          ))}
        </details>
        <details open={legacy.length > 0}>
          <summary>Copy existing data to PostgreSQL</summary>
          <p>
            Browser copies stay intact. Repeating a copy of the same snapshot is
            safe. Open the resulting server snapshot to verify it.
          </p>
          {!legacy.length && (
            <p>
              No browser snapshots found here. Use the original browser,
              profile, host and port, or select a full review JSON export.
            </p>
          )}
          {legacy.map((id) => (
            <div key={id}>
              <button
                disabled={busy}
                onClick={() =>
                  persist(
                    () => copyBrowserSnapshot(id),
                    "Copied browser snapshot to",
                  )
                }
              >
                Copy {id}
              </button>
            </div>
          ))}
          <label>
            Copy a full review JSON export, including feedback
            <input
              type="file"
              disabled={busy}
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file)
                  void persist(async () => {
                    let data: Snapshot;
                    try {
                      data = fromExport(JSON.parse(await file.text()));
                    } catch {
                      throw Error("Select a valid full review JSON export.");
                    }
                    return archive(data, "review-export");
                  }, "Copied review to");
              }}
            />
          </label>
        </details>
      </div>
      <h2>Vult-Exi Aviation · Historical research report</h2>
      <p>
        Research only. No repair, dispatch or airworthiness decisions.{" "}
        {analysis.model} · {analysis.reports.length} reports in window ·{" "}
        {snapshot.feedback.length} reviews across all dates.
      </p>
      <History events={snapshot.feedback} />
      <h2>Audit trail</h2>
      {snapshot.audit.map((line, i) => (
        <small key={i}>{line}</small>
      ))}
      <h2>Original records · active window</h2>
      {analysis.reports.map((r) => (
        <article key={r.report_id}>
          <small>
            {r.source} · {r.type} · {r.report_id} · {r.date}
          </small>
          <b>
            {r.aircraft} · {r.component} · {r.ata}
          </b>
          <p className="source">{r.description}</p>
          <p className="source">{r.action}</p>
        </article>
      ))}
    </section>
  );
}
