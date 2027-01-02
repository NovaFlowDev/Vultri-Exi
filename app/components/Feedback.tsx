import type { Feedback } from "../../lib/aviation/archive";
import { classes, type Label, type Decision } from "../../lib/aviation/pairs";
import type { Report } from "../../lib/aviation/engine";
import { extract } from "../../lib/aviation/extract";

export function ReviewPair({
  d,
  a,
  b,
  save,
  events,
}: {
  d: Decision;
  a: Report;
  b: Report;
  save: (f: Feedback) => void;
  events: Feedback[];
}) {
  return (
    <form
      className="lab"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const input = new FormData(form);
        const action = (e.nativeEvent as SubmitEvent).submitter!.textContent!;
        const label =
          action === "Accept"
            ? d.label
            : action === "Reject"
              ? undefined
              : (input.get("label") as Label);
        if ((action === "Modify" || action === "Manual class") && !label) {
          form.reportValidity();
          return;
        }
        save({
          decision: d,
          time: new Date().toISOString(),
          action,
          label,
          engineer: String(input.get("engineer")).trim(),
          note: String(input.get("note")),
          aircraft: [extract(a).aircraft, extract(b).aircraft],
          type: a.type === "real" && b.type === "real" ? "real" : "excluded",
        });
        form.reset();
      }}
    >
      <h2>Engineer feedback</h2>
      <label>
        Engineer identifier (self-reported)
        <input name="engineer" required pattern=".*\S.*" maxLength={80} />
      </label>
      <label>
        Notes
        <textarea name="note" maxLength={3000} />
      </label>
      <label>
        Class for modification or manual review
        <select name="label" required defaultValue="">
          <option value="">Choose a class</option>
          {classes.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <div className="line">
        {["Accept", "Reject", "Modify", "Manual class"].map((action, i) => (
          <button
            key={action}
            className={i === 0 ? "primary" : ""}
            onClick={(e) => {
              e.currentTarget.form!.querySelector("select")!.required = i >= 2;
            }}
          >
            {action}
          </button>
        ))}
      </div>
      <h2>Decision history</h2>
      <History
        events={events.filter(
          (f) => f.decision.old === d.old && f.decision.current === d.current,
        )}
      />
    </form>
  );
}
export function History({
  events,
  open,
}: {
  events: Feedback[];
  open?: (ids: string[]) => void;
}) {
  return (
    <>
      {!events.length && <p>No reviews recorded.</p>}
      {events
        .slice()
        .reverse()
        .map(({ time, engineer, action, label, note, decision: d }, i) => (
          <article key={time + i}>
            <small>
              {time} · {engineer} · {d.version}
            </small>
            <b>
              {d.old} → {d.current} · {d.label}
            </b>
            <p>
              {action} {label} · {note}
            </p>
            <p>
              Support · {d.support.join(", ") || "None"} | Conflicts ·{" "}
              {d.conflict.join(", ") || "None"} | Missing ·{" "}
              {d.missing.join(", ") || "None"}
            </p>
            <p>{d.counterfactual}</p>
            {open && (
              <button onClick={() => open([d.current, d.old])}>
                Reopen evidence
              </button>
            )}
          </article>
        ))}
    </>
  );
}
