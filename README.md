# Vult-Exi Aviation

**Explainable AI for aircraft maintenance defect analysis and recurrence detection.**

> **Safety notice**
>
> This is a research tool for past maintenance records. It is not certified or approved for operational use. It does not make repair, inspection, dispatch or airworthiness decisions. Qualified personnel and approved maintenance data remain the authority.

Welcome, airline maintenance engineers, reliability teams, software developers and researchers. We invite you to try the [synthetic records](public/synthetic-reports.csv) and tell us where the evidence is useful, where it is ambiguous and what you would need for a retrospective study.

## Why compare maintenance records?

Two entries can describe a similar symptom in different words. Even when the aircraft and component match, the reports may describe separate events, an open defect or a symptom that returned after corrective action. Vult-Exi Aviation puts the original wording beside the evidence for each classification.

**Synthetic example.** On 27 June, report MR-1081 describes an intermittent blank cabin temperature display on VX-204. Three days later, MR-1084 says the readout briefly disappears. The overview groups the descriptions together. The pair rules return **insufficient evidence** because the position and symptom fields remain unknown. You can reproduce this comparison in **Defect Investigation**.

## Product Tour

### 1. Review the fleet overview

The 30-day view shows 21 of 25 synthetic reports, five aircraft identifiers and four repeat candidates.

![Overview with similar descriptions, a VX-204 aircraft profile, counts by ATA chapter and human review totals](docs/screenshots/overview.png)

### 2. Find the investigation tools

The sidebar highlights Defect Investigation and lists Aircraft History, Semantic Search, Knowledge Graph and Engineer Feedback.

<img src="docs/screenshots/navigation.png" width="205" alt="Dark navigation sidebar with Defect Investigation selected and a Research prototype label at the bottom">

### 3. Compare two reports

The two VX-204 entries appear side by side, with unknown fields and an “insufficient evidence · Abstained” result.

![Defect Investigation comparing MR-1081 on 27 June with MR-1084 on 30 June, with the word display highlighted in the earlier report](docs/screenshots/investigation.png)

## From import to engineer review

1. **Import records.** Choose the source format and mark the data as synthetic or real. You can also enter a report manually. The app keeps the original description and action text alongside extracted fields.
2. **Find earlier reports.** In **Semantic Search**, choose a reference report. Search considers only earlier dates in the selected window. Choose **All dates** to include older history.
3. **Inspect the evidence.** Open a pair in **Defect Investigation**. Check highlighted terms, abbreviation expansions, the time interval and the supporting, conflicting or missing evidence. The explanation shows which rule applied and what change could alter the result.
4. **Record a research judgement.** Accept, reject or modify the suggested class, or assign a manual class. Add an engineer identifier and notes. The review history keeps the rule output separate from the engineer’s judgement.
5. **Revisit the work.** Imports and review edits save to PostgreSQL. Wait for **Saved to PostgreSQL** before closing. The app reopens on the synthetic example. Use **Reports and Exports** to restore a snapshot, export review JSON or open the browser print dialog.

**Aircraft History** shows reports for an identified aircraft. **Knowledge Graph** links events and extracted terms to source reports. **Analytics** shows monthly counts, component and symptom frequencies, missing fields and intervals between potential recurrences. Counts alone do not establish failure rates.

## What the software does

| Method | Role |
| --- | --- |
| English patterns and abbreviation lists | Extract fields and keep text offsets for highlighting. Unrecognised values remain unknown. |
| Multinomial naive Bayes | Suggests symptom groups using six categories learned from synthetic phrases. These groups are exploratory. |
| BM25 and a pretrained language model | BM25 ranks keyword matches. A local [MiniLM sentence encoder](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) ranks similarity in meaning. Reciprocal rank fusion combines the rankings. Search falls back to BM25 if the encoder is unavailable. |
| Ordered rules | Classify a pair using recorded evidence. Search rank is not a probability of recurrence. |

The [pair rules](lib/aviation/pairs.ts) stop at the first applicable condition.

1. Matching event IDs from the same source indicate a **duplicate**.
2. Missing aircraft, component, position or symptom leads to **insufficient evidence**.
3. Negated wording or a mismatch in those fields gives **unrelated**.
4. An earlier open or deferred defect gives **continuing**.
5. A recorded corrective action followed by a matching report within 30 days gives **potentially recurring**.
6. Otherwise, the rules abstain with **insufficient evidence**.

**Not trained yet.** No trained logistic regression or Explainable Boosting Machine (EBM) for recurrence is supplied. The [offline evaluation script](research/train.py) requires at least 200 distinct engineer-labelled real pairs per class, known aircraft and separate aircraft groups for training and testing. It supports linear SHAP for logistic regression and native term contributions for the EBM. No accuracy claim is made.

## Run locally on Windows

The app uses Next.js 15, React 19, TypeScript and PostgreSQL. Python provides PDF extraction with pypdf and semantic search with Sentence Transformers. The tested setup uses Windows PowerShell, Node.js 24 with npm 11, and PostgreSQL 18 installed in its default Windows location. Python 3.12 is optional for the basic demo and required for PDF extraction and MiniLM search.

Download or clone the repository. Open PowerShell in the project root. Use a fresh checkout for installation.

### 1. Install the app and check the tests

```powershell
npm.cmd ci
npm.cmd test
```

### 2. Start the local database

```powershell
npm.cmd run db:local
```

The helper starts a separate PostgreSQL cluster on loopback port 55438. Run it again after a reboot. If you already configured a dedicated PostgreSQL server, skip the helper and follow the [database notes](AVIATION.md#postgresql-and-browser-migration).

### 3. Add PDF and language-model support if needed

Run these commands in the same PowerShell window. The first installation downloads Python packages and the model weights. The encoder then runs locally on the CPU.

```powershell
python -m venv .venv
$env:Path = "$PWD\.venv\Scripts;$env:Path"
python -m pip install -r research/requirements.txt
python -c "from huggingface_hub import snapshot_download; snapshot_download('sentence-transformers/all-MiniLM-L6-v2', local_dir='.research-models/encoder', allow_patterns=['*.json','*.txt','model.safetensors'], token=False)"
```

In future PowerShell sessions, repeat the line that adds the virtual environment to the session path before starting the app.

### 4. Start the app

```powershell
npm.cmd run dev
```

Open the **Local** URL printed in the terminal. The port may vary. In **Overview**, look for the VX-204 cabin temperature display. Open **Defect Investigation** and select MR-1081 as the earlier event and MR-1084 as the reference event. Press **Ctrl+C** in the terminal to stop the app.

## Supported inputs

| Input | What to supply |
| --- | --- |
| UTF-8 CSV | Include the headers `report_id`, `date`, `aircraft`, `ata`, `component` and `description`. Optional headers are `action`, `position`, `status` and `event_id`. Standard CSV files are limited to 2 MB. |
| JSON | Use an array of report objects or an object with a `records` array. Use the same field names as CSV and supply field values as strings. |
| Text PDF | Use an unencrypted PDF with selectable text, up to 12 MB and 500 pages. A generic PDF imports as one document. The ASRS adapter separates recognised narratives. There is no OCR. |
| Manual entry | Supply a report ID and description. Enter other fields only when documented. |

For standard CSV and JSON, supply a unique report ID and a non-empty description. Leave unknown values blank. Use `YYYY-MM-DD` for dates and two digits for an ATA chapter. Future dates are rejected. Same-day and undated records cannot establish an earlier event.

To move a previous browser snapshot or full review JSON export, use **Reports and Exports → Copy existing data to PostgreSQL**. Ordinary record import does not restore review history. See the [migration guide](AVIATION.md#postgresql-and-browser-migration).

## Public data sources

Download source files separately and select the matching import format. Check the source terms before sharing data.

| Source and credit | Import and reuse notes |
| --- | --- |
| [Annotated Maintenance Logbook, version 3](https://zenodo.org/records/20779601), annotated by Ameneh Naghdipour | Select **Zenodo** for the original CSV. The adapter leaves aircraft history unknown. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) requires attribution, a licence link and an indication of changes. |
| [Service Difficulty Reports](https://www.faa.gov/av-info/download_SDR), US Federal Aviation Administration | Select **FAA** for a yearly CSV. The importer checks headers and uses the difficulty date. The download page does not state a dataset-specific licence. |
| [Aviation Safety Reporting System](https://data.nasa.gov/dataset/aviation-safety-reporting-system-maintenance-reports), NASA | The maintenance catalogue entry links to a [turbojet upset incident PDF](https://asrs.arc.nasa.gov/docs/rpsts/upsets.pdf). Select **ASRS**. These de-identified narratives cannot establish aircraft history. The catalogue lists no licence. |

## Current limitations

- **Local use only.** There is no login. Anyone with access to the local app can read the shared archive. Engineer identifiers are self-reported. Use only synthetic or authorised, de-identified data.
- The installation check reported four npm dependency vulnerabilities, including one rated critical. Review them before considering a pilot. Keep the app off public networks.
- English vocabulary and negation handling are limited. PDF extraction can change layout. Check the original source before accepting a classification.
- Automated tests and local endpoint checks cover only part of the workflow. Mobile layout, printed PDF appearance and the complete **Model Comparison** workflow with real engineer labels remain unverified.

## Get involved

**Report a problem.** Open a GitHub issue with the app version or commit, operating system, steps to reproduce, expected behaviour and actual result. Use a small synthetic example. Never post private reports, credentials or identifying details.

**Contribute.** Discuss the change in an issue, work on a branch and submit a focused pull request. Include a synthetic test case and the test results. Examples where the rules should abstain are especially useful.

**Propose a pilot study.** Email  ambitiousace01@gmail.com with a retrospective research question, the fields available, how records would be de-identified and how engineers would review disagreements. Please leave maintenance records out of the initial email.

## Software licence

The project software uses the [MIT Licence](LICENSE). The [MiniLM model card](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) lists Apache 2.0. Third-party data and libraries retain their own terms.

