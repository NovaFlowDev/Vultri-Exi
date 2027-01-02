import { useState, useRef } from "react";
import type { Analysis, Group } from "../../lib/aviation/engine";
import {
  assess,
  filterGroups,
  groupId,
  labels,
  type Assessment,
  type Filter,
  type Reviews,
} from "../../lib/aviation/review";
import { Chapter, count, date, Modal, Search } from "./common";
import { Icon } from "./Icon";

type Props = {
  analysis: Analysis;
  initial?: Group;
  view: "analysis" | "review" | "recurring";
  reviews: Reviews;
  save: (next: Reviews) => void;
};

export default function AnalysisView({ analysis, initial, view, reviews, save }: Props) {
  const [query, search] = useState("");
  const [ata, setAta] = useState("");
  const [selected, select] = useState(initial?.key);
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, more] = useState(50);
  const detail = useRef<HTMLDivElement>(null);
  const groups = analysis.groups.filter((g) => {
    if (view === "recurring") return g.kind === "repeat";
    if (view === "review") return !g.family || reviews.has(groupId(g));
    return true;
  });
  const list = filterGroups(groups, reviews, filter, query, ata);
  const active = list.find((g) => g.key === selected) ?? list[0];
  const visible = list.slice(0, limit);
  if (active && !visible.includes(active)) visible.unshift(active);
  const filters: [Filter, string][] = [
    ["all", "All"],
    ["flag", "Flagged"],
  ];
  if (view !== "recurring") filters.push(["manual", "Unclassified"]);
  if (view === "analysis") filters.push(["repeat", "Repeats"]);
  const [modal, show] = useState<"notes" | "evidence" | null>(null);

  return (
    <>
      {view === "review" && (
        <p className="hint">
          Unclassified reports and groups with a flag or saved assessment in this window. Each review applies
          to its exact set of report IDs.
        </p>
      )}
      {view === "recurring" && (
        <p className="hint">
          Candidates share an aircraft, ATA chapter, component and suggested symptom on two or more distinct
          dates. These are inferred matches.
        </p>
      )}
      <div className="split">
        <section className="panel records-panel">
          <header className="tools">
            <Search query={query} search={search} />
            <Chapter analysis={analysis} ata={ata} set={setAta} />
            <div className="filters">
              {filters.map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={filter === id}
                  onClick={() => {
                    setFilter(id);
                    select(undefined);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </header>
          <div className="group-list" role="region" aria-label="Report groups" tabIndex={0}>
            {visible.map((g) => {
              const mark = reviews.get(groupId(g));
              return (
                <button
                  key={g.key}
                  aria-pressed={g.key === active.key}
                  onClick={() => {
                    select(g.key);
                    if (window.matchMedia("(max-width: 900px)").matches)
                      detail.current?.scrollIntoView({ block: "start" });
                  }}
                >
                  <span className="line">
                    <span className="identity">
                      <span className="tail">{g.aircraft}</span> ATA {g.ata}
                    </span>
                    <small>
                      {mark?.flag && <Icon name="review" size={14} />}
                      {count(g.dates.length, "date")}
                    </small>
                  </span>
                  <strong>{g.component}</strong>
                  <span className="line">
                    <span className={g.family ? "inference" : "amber"}>{g.family ?? "Unclassified"}</span>
                    <time>{date(g.dates[0])}</time>
                  </span>
                </button>
              );
            })}
            {!list.length && <p className="empty">No groups in this view.</p>}
            {list.length > visible.length && (
              <button className="link" onClick={() => more(limit + 50)}>
                Show more groups
              </button>
            )}
          </div>
        </section>
        <div ref={detail}>
          {active ? (
            <Evidence
              key={active.key}
              group={active}
              decision={reviews.get(groupId(active))}
              modal={modal}
              show={show}
              update={(patch) => save(assess(active, analysis, patch, reviews))}
            />
          ) : (
            <p className="panel empty">Select a report group to review its evidence.</p>
          )}
        </div>
      </div>
    </>
  );
}

function Evidence({
  group: g,
  decision,
  update,
  modal,
  show,
}: {
  group: Group;
  decision?: Assessment;
  update: (patch: Partial<Pick<Assessment, "label" | "flag" | "note">>) => void;
  modal: "evidence" | "notes" | null;
  show: (modal: "evidence" | "notes" | null) => void;
}) {
  const [limit, more] = useState(30);
  return (
    <section className="panel evidence" aria-label="Report evidence" tabIndex={0}>
      <div className="inset">
        <div className="line">
          <span className="identity">
            <span className="tail">{g.aircraft}</span> ATA {g.ata}
          </span>
          <span className="badge" data-kind={g.kind}>
            {g.kind === "repeat" ? "Repeat candidate" : g.kind === "manual" ? "Unclassified" : "One date"}
          </span>
        </div>
        <h2>{g.component}</h2>
        <p className={g.family ? "inference" : "amber"}>
          {g.family ? "Suggested symptom · " + g.family : g.items[0].reason}
        </p>
        <div className="line">
          <span>
            {count(g.items.length, "report")} · {g.dates.length} distinct{" "}
            {g.dates.length === 1 ? "date" : "dates"} · {g.span}d span
          </span>
          <button className="link" onClick={() => show("evidence")}>
            {g.family ? "Match evidence" : "Why unclassified?"}
            <Icon name="info" size={15} />
          </button>
        </div>
      </div>
      <div className="review-bar">
        <div>
          <small>Human assessment</small>
          <strong className="assessment" data-label={decision?.label ?? "Pending"}>
            {decision?.label ?? "Pending"}
          </strong>
        </div>
        <button onClick={() => show("notes")}>Review notes</button>
        <button
          className="primary"
          aria-pressed={decision?.flag ?? false}
          onClick={() => update({ flag: !decision?.flag })}
        >
          <Icon name="review" />
          {decision?.flag ? "Flagged" : "Flag for review"}
        </button>
        {decision?.note && <p className="source-text">{decision.note}</p>}
      </div>
      <div className="timeline">
        {g.items.slice(0, limit).map((r, i) => (
          <article key={r.report_id}>
            <div>
              <time>{date(r.date, true)}</time>
              <small>
                {i
                  ? r.date === g.items[i - 1].date
                    ? "Same date"
                    : count((Date.parse(g.items[i - 1].date) - Date.parse(r.date)) / 86400000, "day") +
                      " earlier"
                  : "Latest"}
              </small>
            </div>
            <div>
              <strong className="mono">{r.report_id}</strong>
              <p className="source-text">{r.description}</p>
              {r.action && (
                <details>
                  <summary>Log note</summary>
                  <p className="source-text">{r.action}</p>
                </details>
              )}
            </div>
          </article>
        ))}
        {g.items.length > limit && (
          <button className="link inset" onClick={() => more(limit + 30)}>
            Show more evidence
          </button>
        )}
      </div>
      {modal === "evidence" && (
        <Modal title="Match evidence" close={() => show(null)}>
          <p>
            {g.family
              ? "Words contributing to the suggested symptom “" +
                g.family +
                "”. Similar wording alone cannot establish a shared cause."
              : g.items[0].reason + ". This entry stays separate for manual review."}
          </p>
          {g.items.map((r) => (
            <article className="terms" key={r.report_id}>
              <strong className="mono">{r.report_id}</strong>
              <p className="source-text">{r.description}</p>
              {r.terms.map((term) => (
                <code key={term}>{term}</code>
              ))}
            </article>
          ))}
        </Modal>
      )}
      {modal === "notes" && (
        <Modal title="Review notes" close={() => show(null)}>
          <p>
            {g.aircraft} · {g.component} · {count(g.items.length, "report")}
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              update({
                label: fields.get("label") as Assessment["label"],
                note: String(fields.get("note")).trim(),
              });
              show(null);
            }}
          >
            <label>
              Reviewer assessment
              <select name="label" defaultValue={decision?.label ?? "Pending"}>
                {labels.map((label) => (
                  <option key={label}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Notes
              <textarea name="note" rows={5} maxLength={1600} defaultValue={decision?.note} />
            </label>
            <p>Applies only to these report IDs. Check the PostgreSQL save status before closing.</p>
            <button className="primary">Save assessment</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
