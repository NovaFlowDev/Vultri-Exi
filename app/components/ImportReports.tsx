import { useRef, useState } from "react";
import { csv, fields, MAX_BYTES, normalize, ValidationError, type Dataset } from "../../lib/aviation/engine";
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

export default function ImportReports({ mode, close, current, install }: Props) {
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const fileMode = mode === "csv";
  return (
    <Modal title={fileMode ? "Import maintenance reports" : "Add maintenance report"} close={close}>
      <p>
        Use synthetic or authorized, de-identified data only. Your entries stay in this tab until you export.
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
              if (!(file instanceof File) || !file.size) throw new ValidationError("Select a non-empty CSV.");
              if (file.size > MAX_BYTES) throw new ValidationError("Choose a CSV up to 2 MB.");
              const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
              if (form.current) install(normalize(csv(text)));
            } else {
              const row = normalize([Object.fromEntries(input)]).records[0];
              const data = normalize([...(current?.records ?? []), row]);
              data.warnings.unshift(...(current?.warnings ?? []));
              install(data, row.report_id);
            }
          } catch (cause) {
            fail(
              cause instanceof ValidationError
                ? cause.message
                : "Could not read the file. Check that it is UTF-8 CSV.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {fileMode ? (
          <>
            <p>
              UTF-8 CSV · 2 MB · 5,000 reports maximum. Use YYYY-MM-DD and two-digit ATA chapters. The action
              column is optional.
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
              Choose CSV
              <input name="csv" type="file" required accept=".csv,text/csv" />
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
                    required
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
            This replaces the current dataset, flags and notes. Export first to keep a copy.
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
