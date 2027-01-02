"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import {
  analyzeDataset,
  windows,
  type Dataset,
  type Days,
  type Group,
} from "../../lib/aviation/engine";
import { exportReview, groupId, type Reviews } from "../../lib/aviation/review";
import { version } from "../../lib/aviation/model";
import Investigation from "./Investigation";
import Research from "./Research";
import Graph from "./Graph";
import Analytics from "./Analytics";
import { ReviewPair, History } from "./Feedback";
import { archive, type Feedback } from "../../lib/aviation/archive";
import Exports from "./Exports";
import Comparison from "./Comparison";
import Brand from "./Brand";
import Dashboard from "./Dashboard";
import AnalysisView from "./Analysis";
import ImportReports from "./ImportReports";
import { Fleet, ReportLog } from "./Records";
import { Icon } from "./Icon";
import {
  count,
  date,
  Modal,
  sections,
  type Navigate,
  type View,
} from "./common";

type Page = {
  pair?: string[];
  view: View;
  group?: Group;
  aircraft?: string;
  ata?: string;
};

export default function Workspace({ demo }: { demo: Dataset }) {
  const [imported, setData] = useState<Dataset>();
  const [workspace, identity] = useState("demo");
  const [feedback, record] = useState<Feedback[]>([]);
  const [audit, log] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const data = imported ?? demo;
  const [days, setDays] = useState<Days>(30);
  const [reviews, save] = useState<Reviews>(new Map());
  const [storage, setStorage] = useState("");
  const pending = useRef(Promise.resolve());
  const [page, change] = useState<Page>({ view: "dashboard" });
  const [menu, toggle] = useState(false);
  const [modal, show] = useState<
    "csv" | "report" | "restore" | "warnings" | null
  >(null);
  const [message, notify] = useState("");
  const [error, fail] = useState("");
  const analysis = useMemo(() => analyzeDataset(data, days), [data, days]);
  const tails = useMemo(
    () => [...new Set(analysis.reports.map((r) => r.aircraft).filter(Boolean))],
    [analysis],
  );
  const { view } = page;
  const flags = analysis.groups.filter(
    (g) => reviews.get(groupId(g))?.flag,
  ).length;

  useEffect(() => {
    function readLocation() {
      const section = window.location.hash.slice(1);
      const view = Object.keys(sections).find((key) => key === section) as
        View | undefined;
      change({ view: view ?? "dashboard" });
      toggle(false);
      show(null);
    }
    readLocation();
    window.addEventListener("hashchange", readLocation);
    return () => window.removeEventListener("hashchange", readLocation);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => notify(""), 3800);
    return () => clearTimeout(timeout);
  }, [message]);

  const go: Navigate = (view, options) => {
    if (location.hash !== "#" + view)
      window.history.pushState(null, "", "#" + view);
    change({ view, ...options });
    toggle(false);
    window.scrollTo(0, 0);
  };

  // Queue writes in edit order. A failed save leaves the in-memory workspace intact.
  const skipSave = useRef(false);
  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    if (!imported && !feedback.length && !reviews.size) {
      setStorage("");
      return;
    }
    const state = { workspace, data, reviews, feedback, audit };
    let current = true;
    setStorage("Saving to PostgreSQL...");
    pending.current = pending.current.then(async () => {
      try {
        await archive(state);
        if (current) setStorage("Saved to PostgreSQL");
      } catch (e) {
        if (current)
          setStorage(
            "Unsaved. " +
              (e instanceof Error ? e.message : "Server unavailable.") +
              " Retry in Reports and Exports or export JSON.",
          );
      }
    });
    return () => {
      current = false;
    };
  }, [workspace, data, imported, reviews, feedback, audit]);
  useEffect(() => {
    if (!storage.startsWith("Saving") && !storage.startsWith("Unsaved")) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [storage]);

  function install(next?: Dataset, added?: string) {
    if (!added || !imported) {
      identity(next ? crypto.randomUUID() : "demo");
      record([]);
      log([
        new Date().toISOString() +
          " Loaded " +
          (next?.records[0].source || "synthetic example"),
      ]);
    } else log((old) => [...old, new Date().toISOString() + " Added " + added]);
    const range = next ? 0 : 30;
    // Only manual appends to the current imported dataset retain previous assessments.
    if (!added || !imported) save(new Map());
    setData(next);
    // A replacement can have the same row count and IDs but different evidence.
    // Remount view-local filters and selections on every successful install.
    setRevision((value) => value + 1);
    show(null);
    fail("");
    setDays(range);
    if (next) {
      const group = added
        ? analyzeDataset(next, range).groups.find((g) =>
            g.items.some((r) => r.report_id === added),
          )
        : undefined;
      go(added ? "analysis" : "reports", { group });
      notify(count(next.records.length, "report") + " loaded");
    } else {
      go("dashboard");
      notify("Synthetic data restored");
    }
  }

  function download() {
    fail("");
    try {
      const output = {
        ...exportReview(
          imported ? "imported" : "synthetic",
          data,
          analysis,
          reviews,
        ),
        workspace,
        feedback,
        audit,
        records: data.records,
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(output, null, 2)], {
          type: "application/json",
        }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "vult-exi-review-" + analysis.end + ".json";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      fail(
        "Export failed. Your reports and assessments are still in this tab.",
      );
    }
  }

  const titles = { ...sections, dashboard: "Overview" };
  return (
    <div
      className="workstation"
      onKeyDown={(event) => {
        if (event.key === "Escape") toggle(false);
      }}
    >
      <a
        className="skip"
        href="#content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="line">
          <Brand />
          <button
            className="mobile"
            aria-controls="navigation"
            aria-expanded={menu}
            aria-label="Toggle navigation"
            onClick={() => toggle(!menu)}
          >
            <Icon name={menu ? "close" : "menu"} />
          </button>
        </div>
        <nav id="navigation" aria-label="Workspace" data-open={menu}>
          {(Object.keys(sections) as View[]).map((id) => (
            <button
              key={id}
              aria-current={view === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon name={id} />
              {sections[id]}
              {id === "review" && flags > 0 && (
                <b aria-label={count(flags, "flag")}>{flags}</b>
              )}
            </button>
          ))}
        </nav>
        <div className="side-note">
          <strong>
            <Icon name="info" size={16} />
            Research prototype
          </strong>
          <p>
            Qualified human review required. No airworthiness or dispatch
            decisions.
          </p>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <span>Vult-Exi Aviation</span>
          <b className={imported ? "dataset imported" : "dataset"}>
            {imported ? "Imported data" : "Synthetic data"}
          </b>
          <button onClick={() => show("csv")}>
            <Icon name="up" size={16} /> Import records
          </button>
          <button className="primary" onClick={download}>
            <Icon name="down" size={16} /> Export review
          </button>
        </header>
        <main key={revision} id="content" tabIndex={-1}>
          <header className="page-title line">
            <h1>{titles[view]}</h1>
            {view !== "settings" && (
              <div className="range">
                {(view === "analysis" || view === "reports") && (
                  <button className="primary" onClick={() => show("report")}>
                    <Icon name="plus" /> Add report
                  </button>
                )}
                <span>
                  <Icon name="calendar" size={16} />
                  {date(
                    analysis.start,
                    analysis.start.slice(0, 4) !== analysis.end.slice(0, 4),
                  )}{" "}
                  – {date(analysis.end, true)}
                </span>
                <select
                  aria-label="Time window"
                  value={days}
                  onChange={(e) => {
                    setDays(Number(e.target.value) as Days);
                    change({ view });
                  }}
                >
                  {windows.map((n) => (
                    <option key={n} value={n}>
                      {n ? n + " days" : "All dates"}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </header>
          {storage && <small role="status">{storage}</small>}
          {error && <p role="alert">{error}</p>}
          {data.warnings.length > 0 && (
            <button className="warning" onClick={() => show("warnings")}>
              {count(data.warnings.length, "duplicate record")} ignored · View
              warnings
            </button>
          )}
          {view === "dashboard" && (
            <Dashboard {...{ analysis, reviews, go, tails }} />
          )}
          {(view === "analysis" ||
            view === "recurring" ||
            view === "review") && (
            <AnalysisView
              key={view + days + (page.group?.key ?? "")}
              {...{ analysis, reviews, view }}
              save={(next) => {
                save(next);
                log((old) => [
                  ...old,
                  new Date().toISOString() +
                    " Assessment " +
                    JSON.stringify(
                      [...next].filter(
                        ([id, value]) => reviews.get(id) !== value,
                      ),
                    ),
                ]);
              }}
              initial={page.group}
            />
          )}
          {view === "fleet" && <Fleet key={days} {...{ analysis, go }} />}
          {view === "history" && !tails.length && (
            <p>No identified aircraft history.</p>
          )}
          {((view === "history" && tails.length > 0) || view === "reports") && (
            <ReportLog
              key={view + days + (page.ata ?? "") + (page.aircraft ?? "")}
              {...{ analysis, go, tails }}
              aircraft={
                view === "history" ? (page.aircraft ?? tails[0]) : undefined
              }
              chapter={page.ata}
            />
          )}
          {view === "explain" && (
            <section className="panel lab">
              <h2>How a pair is classified</h2>
              <p>
                Compare only reports on distinct dates. Stop at the first
                matching rule.
              </p>
              <ol>
                <li>
                  1. The same source event identifier indicates a duplicate.
                </li>
                <li>
                  2. Missing aircraft, component, position or symptom leads to
                  abstention.
                </li>
                <li>
                  3. A conflicting value or negated wording makes the pair
                  unrelated.
                </li>
                <li>
                  4. An earlier open or deferred defect indicates continuity.
                </li>
                <li>
                  5. A documented corrective action and a return within 30 days
                  indicate potential recurrence.
                </li>
                <li>6. Otherwise, abstain.</li>
              </ol>
              <p>
                Search ranks describe retrieval order. The rule engine uses the
                evidence below. Neither rank nor rule output estimates
                operational risk.
              </p>
            </section>
          )}
          {(view === "investigate" || view === "explain") && (
            <Investigation
              key={days}
              records={analysis.reports}
              initial={page.pair}
              controls={(d, a, b) => (
                <ReviewPair
                  key={JSON.stringify([d.old, d.current])}
                  d={d}
                  a={a}
                  b={b}
                  events={feedback}
                  save={(f) => {
                    record((old) => [...old, f]);
                    log((old) => [
                      ...old,
                      f.time +
                        " " +
                        f.engineer +
                        " " +
                        f.action +
                        " " +
                        d.old +
                        " / " +
                        d.current,
                    ]);
                    notify("Review recorded");
                  }}
                />
              )}
            />
          )}
          {view === "search" && (
            <Research
              key={days}
              records={analysis.reports}
              open={(pair) => go("investigate", { pair })}
            />
          )}
          {view === "graph" && (
            <Graph
              key={days}
              records={analysis.reports}
              open={(id) => go("investigate", { pair: [id] })}
            />
          )}
          {view === "analytics" && (
            <Analytics
              records={analysis.reports}
              open={(pair) => go("investigate", { pair })}
            />
          )}
          {view === "feedback" && (
            <section className="panel lab">
              <button onClick={() => go("investigate")}>Review a pair</button>
              <History
                events={feedback}
                open={(pair) => {
                  setDays(0);
                  go("investigate", { pair });
                }}
              />
            </section>
          )}
          {view === "comparison" && (
            <Comparison events={feedback} workspace={workspace} />
          )}
          {view === "exports" && (
            <Exports
              snapshot={{ workspace, data, reviews, feedback, audit }}
              onSaved={() => setStorage("Saved to PostgreSQL")}
              analysis={analysis}
              download={download}
              load={(s) => {
                skipSave.current = true;
                setStorage("Loaded from PostgreSQL");
                install(s.data);
                identity(s.workspace);
                record(s.feedback);
                save(s.reviews);
                log([
                  ...s.audit,
                  new Date().toISOString() + " Restored snapshot",
                ]);
              }}
            />
          )}
          {view === "settings" && (
            <section className="panel settings">
              <h2>Session data</h2>
              <p>
                {imported ? "Imported" : "Synthetic"} ·{" "}
                {count(data.records.length, "report")} ·{" "}
                {count(reviews.size, "saved assessment")}
              </p>
              <p>
                Imports and reviews save to PostgreSQL. Open saved copies or
                migrate earlier browser data in Reports and Exports. JSON
                includes the full dataset, all saved assessments and their
                source records, even outside the window. Handle exports as
                sensitive information.
              </p>
              <button onClick={() => show("restore")}>
                Restore synthetic data
              </button>
              <h2>Local text model</h2>
              <p>
                <code>{version}</code> uses multinomial naive Bayes trained on
                60 synthetic phrases across six symptoms. Only the English
                description is classified. Abbreviations, multiple symptoms and
                negation can mislead it. Uncertain reports stay separate. There
                are no calibrated probabilities or real-world accuracy
                estimates.
              </p>
              <h2>How to interpret patterns</h2>
              <p>
                Time windows end on the newest supplied date. Repeat candidates
                share an aircraft, ATA chapter, component and suggested symptom
                on multiple dates. Fleet patterns compare these descriptions
                across aircraft. Single reports may still matter. A flag records
                a reviewer choice and carries no operational priority.
              </p>
              <p>
                Research use only. This system cannot diagnose faults, prescribe
                repairs, set inspection intervals, establish airworthiness or
                authorize dispatch.
              </p>
            </section>
          )}
          <footer>
            Research only · Report counts do not measure failure probability.
            Qualified human review required. Check save status before closing.
          </footer>
        </main>
      </div>
      {(modal === "csv" || modal === "report") && (
        <ImportReports
          mode={modal}
          current={imported}
          install={install}
          close={() => show(null)}
        />
      )}
      {modal === "warnings" && (
        <Modal title="Duplicate reports" close={() => show(null)}>
          {data.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </Modal>
      )}
      {modal === "restore" && (
        <Modal title="Restore synthetic data?" close={() => show(null)}>
          <p>
            This replaces all current records, flags and assessments. Export
            first to keep a copy.
          </p>
          <button className="primary" onClick={() => install()}>
            Replace and restore
          </button>
        </Modal>
      )}
      <div className="toast" role="status">
        {message}
      </div>
    </div>
  );
}
