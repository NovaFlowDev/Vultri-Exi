import { useRef, useState } from "react";
import { readReports } from "../../lib/aviation/import";
import {
  fields,
  normalize,
  ValidationError,
  type Dataset,
} from "../../lib/aviation/engine";
import { Modal } from "./common";

const names = {
  report_id: "Report ID",
  aircraft: "Aircraft",
  date: "Date",
  ata: "ATA chapter",
  component: "Component",
  description: "Report description",
  action: "Log note (optional)",
};

type Props = {
  mode: "csv" | "report";
  close: () => void;
  current?: Dataset;
  install: (data: Dataset, added?: string) => void;
};

export default function ImportReports({
  mode,
  close,
  current,
  install,
}: Props) {
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const fileMode = mode === "csv";
  return (
    <Modal
      title={fileMode ? "Import maintenance reports" : "Add maintenance report"}
      close={close}
    >
      <p>
        Use synthetic or authorized, de-identified data only. PDF text is
        extracted on the local server. Verify layout against the original.
      </p>
      <form
        ref={form}
        onSubmit={async (event) => {
          event.preventDefault();
          const input = new FormData(event.currentTarget);
          setBusy(true);
          fail("");
          try {
            if (fileMode) {
              const file = input.get("csv");
              if (!(file instanceof File) || !file.size)
                throw new ValidationError("Select a non-empty file.");
              const format = String(input.get("format"));
              if (file.size > 80000000)
                throw new ValidationError("Maximum file size 80 MB.");
              let text: string;
              if (format === "PDF" || format === "ASRS") {
                const res = await fetch("/api/pdf", {
                  method: "POST",
                  body: file,
                });
                if (!res.ok)
                  throw new ValidationError(
                    "PDF extraction failed. Use a text PDF under 12 MB and check pypdf.",
                  );
                text = await res.text();
              } else
                text = new TextDecoder("utf-8", { fatal: true }).decode(
                  await file.arrayBuffer(),
                );
              if (form.current && (!current || window.confirm("Replace unsaved records and reviews in this tab? Saved snapshots are retained.")))
                install(
                  readReports(
                    text,
                    format,
                    file.name,
                    input.get("type") === "real" ? "real" : "synthetic",
                  ),
                );
            } else {
              const row = normalize(
                [
                  {
                    ...Object.fromEntries(input),
                    type: "manual",
                    source: "Manual entry",
                  },
                ],
                true,
              ).records[0];
              const data = normalize([...(current?.records ?? []), row], true);
              data.warnings.unshift(...(current?.warnings ?? []));
              install(data, row.report_id);
            }
          } catch (cause) {
            fail(
              cause instanceof ValidationError
                ? cause.message
                : "Could not read the file. Check the format and encoding.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {fileMode ? (
          <>
            <p>
              CSV or JSON · 2 MB · 5,000 standard CSV rows. Use YYYY-MM-DD and
              two-digit ATA chapters. Optional columns include action, position, status and event_id. External datasets allow up to 80 MB.
            </p>
            <div className="terms">
              {fields.map((f) => (
                <code key={f}>{f}</code>
              ))}
            </div>
            <a href="/synthetic-reports.csv" download className="link">
              Download example CSV
            </a>
            <label>
              Format
              <select name="format">
                {["CSV", "JSON", "PDF", "FAA", "Zenodo", "ASRS"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Source type
              <select name="type">
                <option>synthetic</option>
                <option>real</option>
              </select>
            </label>
            <p>
              FAA and Zenodo use original CSV headers. NASA links to upset
              incidents. Choose ASRS for anonymous PDFs. No aircraft history.
              Generic PDFs import as one document.
            </p>
            <label>
              File
              <input name="csv" type="file" required accept=".csv,.json,.pdf" />
            </label>
          </>
        ) : (
          <div className="fields">
            {fields.map((f) => (
              <label key={f}>
                {names[f]}
                {f === "description" || f === "action" ? (
                  <textarea
                    name={f}
                    required={f === "description"}
                    rows={3}
                    maxLength={f === "description" ? 1800 : 1400}
                  />
                ) : (
                  <input
                    name={f}
                    required={f === "report_id"}
                    type={f === "date" ? "date" : "text"}
                    placeholder={f === "ata" ? "e.g. 21" : undefined}
                    maxLength={f === "component" ? 110 : f === "ata" ? 2 : 48}
                  />
                )}
              </label>
            ))}
          </div>
        )}
        {(fileMode || !current) && (
          <p className="amber">
            This replaces the current dataset, flags and notes. Export first to
            keep a copy.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy
            ? "Validating…"
            : fileMode
              ? "Replace reports"
              : current
                ? "Add and analyze"
                : "Start new dataset"}
        </button>
      </form>
    </Modal>
  );
}
