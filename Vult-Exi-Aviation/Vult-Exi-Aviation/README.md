# Vult-Exi | AI Aviation Maintenance Intelligence

An offline research prototype for investigating recurring descriptions in aircraft maintenance records. It organizes evidence for people reviewing possible inspection follow-ups. A flag is a reviewer decision to examine a group. It carries no operational priority.

**This software has no operational validation. Do not use it to diagnose faults, establish airworthiness, select repairs, set inspection intervals, defer work, or clear aircraft for dispatch.** Any individual report can require attention regardless of the number of similar reports. Use approved maintenance procedures and qualified personnel.

## Open the demo

Open **Vult-Exi-Aviation.html** in a current desktop browser. No installation, internet access or API key is needed. Use synthetic or authorized, de-identified test data only. The records, IDs and review examples in this package are fictional.

1. In the default 30-day view, open **VX-204 / Cabin temperature display**. Four descriptions occur on four dates over a 16-day span. Open **Match evidence** to see the words contributing to the suggested symptom.
2. Check **Unclassified** for a negated lighting report and an unfamiliar description. Check individual records in **Report log**. A group on only one date remains in All, even if it has multiple records.
3. Open **Fleet patterns** to compare the cabin temperature display reports across two aircraft. Select a bar to return to that aircraft's evidence.
4. Use **Flag for review** and **Review notes** to identify follow-up candidates. Flagged groups move to the top. Reviewer assessments do not alter the model or its raw candidate counts.
5. Choose **Export review** before closing or replacing the data. The JSON contains the full active window regardless of text filters, all session assessments, and the underlying records referenced by assessments. Handle exports as sensitive data. There is no automatic save, database or JSON re-import in this version.

The sample contains 25 records across five aircraft. The default window contains 21 records and four candidate recurrence groups. These are test fixture counts only. Changing the window can produce different groups. A review stays attached to the exact set of source IDs, so selecting the original window retrieves the corresponding assessment.

## Development on Windows, macOS or Linux

Extract the ZIP first. In the folder containing package.json, use Node.js 20+ with npm. No runtime or development packages need installation.

```sh
npm test
npm run lint
npm run build
npm run dev
```

Open http://127.0.0.1:3030/ and stop the server with Ctrl+C. The optional server binds only to loopback. The HTML runs the same model locally even when served. The build script recreates the HTML from src/ and examples/. Edit those files, then rebuild. The lint command checks JavaScript syntax. The test suite includes a DOM adapter for workflow logic. It does not check browser rendering.

## Input format

Import UTF-8 CSV, at most 2 MB and 5,000 rows. Download the sample from the import dialog or use examples/synthetic-reports.csv. Extra columns and malformed rows stop the import so the existing dataset remains intact.

| Column | Format |
| --- | --- |
| report_id | Unique record ID such as MR-1084. Letters, digits, dots, slash, hyphen and underscore. Begin with a letter or digit. |
| date | YYYY-MM-DD calendar date. Windows end on the newest supplied date, including that date. Check for accidental future dates. |
| aircraft | Stable pseudonymous aircraft identifier with the same format as report_id. |
| ata | Two digits for the supplied ATA chapter. Preserve leading zeros. Only the format is checked. |
| component | Consistent component name including position or unit if relevant. Case and extra whitespace are ignored when matching. |
| description | English description of one observed symptom. Use quotes for commas, line breaks or embedded double quotes. |
| action | Optional original log note. Displayed with evidence and excluded from classification. |

Aircraft and report IDs are normalized to uppercase. An exact duplicate ID and record generates a warning and counts once. Conflicting records with the same ID reject the import. Different IDs may refer to one event. Distinct dates reduce some duplicate inflation but do not establish event independence.

## Implementation and API

- src/model.js fits a multinomial naive Bayes text classifier on 60 short synthetic phrases, ten per class. It uses English token counts, equal priors and Laplace smoothing. Unknown, negated and some mixed or low-margin descriptions go to manual review. The 2.5 likelihood-ratio cutoff is an illustrative heuristic. No calibrated probabilities or measured real-world accuracy are available.
- src/engine.js parses CSV, validates records and computes same-aircraft groups and cross-aircraft patterns. Candidate recurrence requires at least two distinct dates with matching aircraft, ATA chapter, normalized component and predicted symptom. Sorting uses reviewer flags, distinct date count and newest date. The fleet comparison omits the aircraft key and requires at least two aircraft. Counts have no exposure denominator.
- src/app.js handles the queue, source log, flags, reviewer notes and JSON export. src/airframe.js draws an illustrative profile. The drawing does not identify model, location or condition.
- server.js implements an optional POST /api/scan with application/json. The aviation payload is incompatible with the old Solidity endpoint. Supply days of 7, 30, 90 or 0 for all. The default is 30.

```json
{
  "days": 30,
  "reports": [
    {"report_id":"MR-1","date":"2026-06-14","aircraft":"VX-204","ata":"21","component":"Cabin temperature display","description":"Display flickers intermittently."},
    {"report_id":"MR-2","date":"2026-06-30","aircraft":"VX-204","ata":"21","component":"Cabin temperature display","description":"Readout briefly disappears and returns."}
  ]
}
```

A successful response contains reports, groups, fleet, start, end, warnings and model version. Syntax errors return 400, oversized requests 413, unsupported media types 415, and invalid datasets 422. No source code, AI keys or external model endpoints are involved.

## Migrating the existing Vult-Exi project

This package was built from the supplied project description and README. It is separate from the original source tree. Preserve the old scanner in version control and introduce the new workflow on a separate branch. The migration goal is a single aviation-focused product. Keep the old API available during the transition if it has active users.

**Implementation request for Codex in the existing repository**

> Inspect the existing project and working tree before modifying files. Preserve local changes and the original Solidity version. Use the extracted Vult-Exi-Aviation folder as a tested reference. Keep the Vult-Exi brand, existing framework and reusable UI. Port the local classifier, CSV validation, repeat grouping, fleet comparison, evidence view, review flags, notes and JSON export. Use a versioned endpoint such as /api/aviation/scan if the old /api/scan is still used. Keep report text local by default. Exclude the Solidity parser, scoring formula, vulnerability labels and remote AI calls from the aviation path. Keep all source reports accessible. Show uncertainty and research limitations. Preserve the provided sample counts, run existing tests plus the new tests, and verify the navigation and import/export workflow on desktop and mobile. Return a concise summary of changed files, test results and limitations. Do not delete unrelated files, publish changes or add extra documentation files.

## Next evaluation

Start with de-identified, permitted records and independent expert judgments of which entries describe related events. Split by aircraft and time to reduce leakage. Evaluate class precision and recall, pairwise grouping precision and recall, unclassified fraction and error cases involving shorthand, negation, duplicated log entries and different physical positions. Compare with a component-only baseline. The synthetic tests demonstrate implementation behavior only.

The FAA's [Service Difficulty Reports](https://www.faa.gov/av-info/download_SDR) are a possible source for retrospective research. They need field mapping and quality checks before import. Do not assume each row represents a unique confirmed failure or that it includes stable aircraft identifiers. The [FAA reliability program guidance](https://www.faa.gov/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentid/1035253) gives context for the separate task of operational reliability analysis. This prototype has no regulatory approval or endorsement.
