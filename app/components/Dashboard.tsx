import { useState } from "react";
import type { Analysis } from "../../lib/aviation/engine";
import { filterGroups, groupId, type Reviews } from "../../lib/aviation/review";
import Airframe from "./Airframe";
import { Aircraft, count, date, type Navigate, type View } from "./common";
import { Icon } from "./Icon";

type Props = {
  analysis: Analysis;
  reviews: Reviews;
  go: Navigate;
  tails: string[];
};

export default function Dashboard({ analysis, reviews, go, tails }: Props) {
  const [selected, select] = useState(tails[0]);
  const tail = tails.includes(selected) ? selected : tails[0];
  const { reports, groups, fleet } = analysis;
  const repeats = filterGroups(groups, reviews, "repeat", "", "");
  const unknown = groups.filter((g) => !g.family).length;
  const flagged = groups.filter((g) => reviews.get(groupId(g))?.flag).length;
  const metrics: [View, string, number, string][] = [
    [
      "reports",
      "Reports in window",
      reports.length,
      "of " + analysis.uniqueRecords + " loaded",
    ],
    ["history", "Aircraft", tails.length, "distinct identifiers"],
    ["recurring", "Repeat candidates", repeats.length, "on multiple dates"],
    ["fleet", "Fleet patterns", fleet.length, "across aircraft"],
  ];
  const chapters = new Map<string, number>();
  for (const r of reports) chapters.set(r.ata, (chapters.get(r.ata) || 0) + 1);
  const history = reports.filter((r) => r.aircraft === tail);
  const aircraftGroups = groups.filter((g) => g.aircraft === tail);
  return (
    <>
      <div className="metrics">
        {metrics.map(([view, title, number, text]) => (
          <button
            className="panel metric"
            data-view={view}
            key={view}
            onClick={() => go(view)}
          >
            <span className="metric-icon">
              <Icon name={view} size={19} />
            </span>
            <span className="metric-body">
              <span>{title}</span>
              <strong>{number}</strong>
              <small>{text}</small>
            </span>
          </button>
        ))}
      </div>
      <div
        className="overview"
        role="region"
        aria-label="Fleet overview panels"
        tabIndex={0}
      >
        <section className="panel">
          <header className="line">
            <h2>Similar descriptions</h2>
            <button className="link" onClick={() => go("recurring")}>
              View all <Icon name="arrow" size={16} />
            </button>
          </header>
          {repeats.length ? (
            <div className="table-scroll">
              <table className="repeat-table">
                <thead>
                  <tr>
                    <th>Aircraft</th>
                    <th>Component / suggested symptom</th>
                    <th>Reports</th>
                    <th>Span</th>
                    <th>Latest</th>
                  </tr>
                </thead>
                <tbody>
                  {repeats.slice(0, 5).map((g) => (
                    <tr key={g.key}>
                      <td>
                        <span className="tail">{g.aircraft}</span>
                        <small>ATA {g.ata}</small>
                      </td>
                      <td>
                        <button
                          className="row-link"
                          onClick={() => go("analysis", { group: g })}
                        >
                          {reviews.get(groupId(g))?.flag && (
                            <Icon name="review" size={14} />
                          )}
                          {g.component}
                        </button>
                        <small className="inference">{g.family}</small>
                      </td>
                      <td data-label="Reports">
                        <b className="badge">{g.items.length}</b>
                      </td>
                      <td data-label="Span">{g.span}d</td>
                      <td data-label="Latest">{date(g.dates[0])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">No repeat candidates in this window.</p>
          )}
          <p className="inset muted">
            Matching wording on distinct dates suggests a pattern. Individual
            events may differ.
          </p>
        </section>

        {tail ? (
          <section className="panel profile">
            <header className="line">
              <h2>Aircraft overview</h2>
              <Aircraft tails={tails} tail={tail} set={select} />
            </header>
            <div className="drawing">
              <Airframe tail={tail} />
              <small>Illustrative profile</small>
            </div>
            <div className="inset">
              <div className="line">
                <strong className="tail">{tail}</strong>
                <span>{count(history.length, "report")}</span>
              </div>
              <p>Latest entry · {date(history[0]?.date, true)}</p>
              <p>
                {count(
                  aircraftGroups.filter((g) => g.kind === "repeat").length,
                  "repeat candidate",
                )}{" "}
                · {aircraftGroups.filter((g) => !g.family).length} unclassified
              </p>
              <button
                className="link"
                onClick={() => go("history", { aircraft: tail })}
              >
                Open aircraft history <Icon name="arrow" />
              </button>
            </div>
          </section>
        ) : (
          <section className="panel lab">
            No identified aircraft in this dataset.
          </section>
        )}

        <section className="panel">
          <header className="line">
            <h2>Reports by ATA chapter</h2>
            <small>Observed counts</small>
          </header>
          <div className="bars">
            {[...chapters]
              .sort((a, b) => b[1] - a[1])
              .map(([chapter, n]) => (
                <button
                  key={chapter}
                  onClick={() => go("reports", { ata: chapter })}
                >
                  ATA {chapter}
                  <span>
                    <i style={{ width: (n / reports.length) * 100 + "%" }} />
                  </span>
                  <b>{n}</b>
                </button>
              ))}
          </div>
        </section>
        <section className="panel">
          <header className="line">
            <h2>Human review</h2>
            <Icon name="review" />
          </header>
          <div className="inset">
            <div className="line">
              Flagged groups <b>{flagged}</b>
            </div>
            <div className="line">
              Unclassified reports <b className="amber">{unknown}</b>
            </div>
            <p>
              Flags reflect reviewer choices. A report may appear in both
              counts.
            </p>
            <button className="link" onClick={() => go("review")}>
              Open review queue <Icon name="arrow" />
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
