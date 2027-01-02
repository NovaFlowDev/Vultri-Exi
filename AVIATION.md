# Vult-Exi Aviation

Run the Next.js application on loopback with Node 24, npm and Python 3.12. PostgreSQL stores the shared archive. The application has no login. Authorized local historical research only. Keep it off public interfaces. No repair, dispatch or airworthiness decisions.

## Setup on Windows

```powershell
npm ci
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r research/requirements.txt
python -c "from huggingface_hub import snapshot_download; snapshot_download('sentence-transformers/all-MiniLM-L6-v2',local_dir='.research-models/encoder',allow_patterns=['*.json','*.txt','model.safetensors'],token=False)"
npm run db:local
npm run dev
```

The model download is a one-time setup. The PDF and embedding routes invoke Python locally. The server also supports packages under .research-python. Missing model files or Python errors cause an explicit BM25-only fallback. No uploaded reports go to the model provider.

Run `npm test`, `npm run lint` and `npm run build` for verification. The app opens with the existing synthetic CSV. All dates use calendar-day resolution.

## Inputs and evidence

Use Import records and choose the matching format. The default source type is synthetic. Choose real only for authorized real data. Add report assigns manual provenance.

- Standard UTF-8 CSV requires report_id, date, aircraft, ata, component and description headers. Optional action, position, status and event_id fields supply additional evidence. Use empty values for unknowns and YYYY-MM-DD for known dates. Standard CSV is limited to 2 MB. JSON accepts an array of records or an export with a records array. For a complete review export, use the migration control below to preserve review state.
- [FAA SDR](https://www.faa.gov/av-info/download_SDR) uses DifficultyDate, RegistryNNumber, ComponentName or PartName, ComponentLocation or PartLocation, OperatorControlNumber and Discrepancy. Yearly headers are validated. JASCCode is not treated as an explicit ATA chapter. File row IDs distinguish reports from event IDs.
- [Annotated Maintenance Logbook](https://zenodo.org/records/20779601) by Ameneh Naghdipour, v3, CC BY 4.0. Maps problem and action text, problem part, location and identifier. No inferred tail histories.
- The [NASA catalog](https://data.nasa.gov/dataset/aviation-safety-reporting-system-maintenance-reports) links to [turbojet upsets](https://asrs.arc.nasa.gov/docs/rpsts/upsets.pdf). Choose ASRS for de-identified reports. Narrative ACNs exclude the synopsis index. Month-only dates stay undated. Other text PDFs import as a document, up to 12 MB and 500 pages. Extraction can change layout. Keep the source PDF for verification.
- Raw description and action strings are preserved after decoding. Highlights use zero-based, half-open UTF-16 offsets per field. English abbreviations and patterns have limited coverage. Check the evidence. Unknown or undated reports remain available in Maintenance Records and the graph.

## Research workflow

Semantic Search ranks earlier reports inside the active window. Select All dates to include all dated predecessors. The local MiniLM model truncates long inputs. BM25 and cosine ranks merge at k = 60. Inspect returned pairs in Defect Investigation. The older symptom grouping views are exploratory. They do not label recurrence. Analytics uses exact component and symptom clusters and consecutive comparable events. Monthly anomalies exclude unobserved months.

## PostgreSQL and browser migration

The server uses DATABASE_URL first, then standard PostgreSQL client settings when PGHOST or PGDATABASE is present. Supply these through the server environment only. Use a dedicated database and a role allowed to create the aviation schema and its tables. The first request initializes the schema transactionally. No deletion or reset operation is provided. All local app users share the same archive. Keep the app bound to loopback and do not forward it through a proxy.

For Windows with PostgreSQL 18 installed at the default location, npm run db:local starts a separate cluster at 127.0.0.1 on port 55438. Run it again after a reboot. It stores data and private connection files under %LOCALAPPDATA%/Vult-Exi Aviation/postgres-18. Keep that directory private and back up the database. It leaves the Windows PostgreSQL service untouched. Skip this command when using a configured server.

Imports, manual additions, assessments and feedback automatically save new versions. Wait for Saved to PostgreSQL before closing. After refreshing, open Reports and Exports and select the saved version. The initial overview still uses the synthetic example. A manual save also appends a snapshot. Identical record sets share evidence rows across versions. Each transaction stores records, aircraft, components, defects, actions, graph_edges, results, feedback and audit_log with dataset and snapshot metadata. The server accepts up to 128 MiB of serialized snapshot data. If saving fails, keep the tab open, export JSON and retry when the server is available.

1. Open the app using the original browser profile, scheme, host and port. Localhost and 127.0.0.1 have separate browser storage.
2. Open Reports and Exports and expand Copy existing data to PostgreSQL. Select Copy beside the desired browser snapshot. Repeat for each snapshot. This is a read-only operation on IndexedDB. If using another browser, choose a full review JSON export here instead. Ordinary record import does not restore reviews.
3. Open the resulting PostgreSQL snapshot and verify the reports, review notes and audit trail. Identical migration retries return the same server snapshot. Originals stay in the browser or file. Previously unsaved tabs must be exported before reloading.

For a live integration test set PGDATABASE to vult_exi_aviation_test, set the remaining PG connection variables for an isolated test database, leave DATABASE_URL unset and run npm test with AVIATION_TEST_PG=1. The test appends synthetic snapshots. Ordinary npm test runs without a live database.

## Supervised evaluation

Only use verified engineer feedback. Duplicate reviews count once per pair, using the latest decision. Rejection alone supplies no class. The offline evaluator requires 200 real labelled pairs per class with known aircraft. Aircraft linked across pairs stay together during group splitting. No disjoint split covering every class means no evaluation.

With the research environment activated, run `python research/train.py review.json > comparison.json` on the exported review, then load the UTF-8 output in Model Comparison. The script evaluates logistic regression with linear SHAP and an additive InterpretML EBM with native term contributions. It does not replace rule decisions or persist trained weights.

