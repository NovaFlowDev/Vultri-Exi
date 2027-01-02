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
  load,
  download,
  analysis,
}: {
  snapshot: Snapshot;
  load: (s: Snapshot) => void;
  download: () => void;
  analysis: Analysis;
}) {
  const [list, set] = useState<string[]>([]);
  const [status, message] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    snapshots()
      .then(set)
      .catch(() => message("Local archive unavailable."));
  }, []);
  return (
    <section className="panel lab">
      <div className="no-print lab">
        <h2>Local archive</h2>
        <p>
          Save a separate copy in this browser, including the full dataset and
          feedback. Browser storage can be cleared. Export sensitive records
          only to authorized locations.
        </p>
        <div className="line">
          <button
            disabled={busy}
            onClick={async () => {
              wait(true);
              message("Saving…");
              try {
                const id = await archive(snapshot);
                set([id, ...list]);
                message("Saved locally.");
              } catch {
                message(
                  "Archive failed. Check browser storage and export JSON.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            Save snapshot
          </button>
          <button onClick={download}>Export review JSON</button>
          <button className="primary" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </div>
        <p role="status">{status}</p>
        <details>
          <summary>Saved snapshots ({list.length})</summary>
          {list.map((id) => (
            <button
              key={id}
              onClick={async () => {
                if (
                  !confirm(
                    "Load this snapshot in place of the current tab? Unsaved work will be lost.",
                  )
                )
                  return;
                try {
                  load(await restore(id));
                } catch {
                  message("Could not open snapshot.");
                }
              }}
            >
              {id}
            </button>
          ))}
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
