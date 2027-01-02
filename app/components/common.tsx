import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
import type { Analysis, Group } from "../../lib/aviation/engine";

export const sections = {
  dashboard: "Overview",
  investigate: "Defect Investigation",
  explain: "Explainable AI",
  analysis: "Maintenance Analysis",
  history: "Aircraft History",
  recurring: "Similar Descriptions",
  fleet: "Aircraft Fleet",
  review: "Review Queue",
  reports: "Maintenance Records",
  search: "Semantic Search",
  graph: "Knowledge Graph",
  analytics: "Analytics",
  feedback: "Engineer Feedback",
  comparison: "Model Comparison",
  exports: "Reports and Exports",
  settings: "Settings",
};
export type View = keyof typeof sections;
export type Navigate = (
  view: View,
  options?: { pair?: string[]; group?: Group; aircraft?: string; ata?: string },
) => void;

export function date(value: string, year = false) {
  if (!value) return "Unknown";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

export function count(n: number, noun: string) {
  return n + " " + noun + (n === 1 ? "" : "s");
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="modal-title">
      <header className="line">
        <h2 id="modal-title">{title}</h2>
        <button aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function Search({
  query,
  search,
}: {
  query: string;
  search: (q: string) => void;
}) {
  return (
    <label className="search">
      <Icon name="search" />
      <input
        type="search"
        aria-label="Search reports"
        placeholder="Search aircraft, component, text or ID"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
    </label>
  );
}

export function Chapter({
  analysis,
  ata,
  set,
}: {
  analysis: Analysis;
  ata: string;
  set: (ata: string) => void;
}) {
  return (
    <select
      aria-label="ATA chapter"
      value={ata}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">All ATA</option>
      {[...new Set(analysis.reports.map((r) => r.ata))].sort().map((a) => (
        <option key={a} value={a}>
          ATA {a}
        </option>
      ))}
    </select>
  );
}

export function Aircraft({
  tails,
  tail,
  set,
}: {
  tails: string[];
  tail: string;
  set: (id: string) => void;
}) {
  return (
    <select
      className="aircraft-select"
      aria-label="Aircraft"
      value={tail}
      onChange={(e) => set(e.target.value)}
    >
      {tails.map((id) => (
        <option key={id}>{id}</option>
      ))}
    </select>
  );
}
