# Vult-Exi Aviation

Run the Next.js application on loopback with Node 24, npm and Python 3.12. This checkout has no login or server database. Authorized local historical research only. Keep it off public interfaces. No repair, dispatch or airworthiness decisions.

## Setup on Windows

```powershell
npm ci
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r research/requirements.txt
python -c "from huggingface_hub import snapshot_download; snapshot_download('sentence-transformers/all-MiniLM-L6-v2',local_dir='.research-models/encoder',allow_patterns=['*.json','*.txt','model.safetensors'],token=False)"
npm run dev
```

The model download is a one-time setup. The PDF and embedding routes invoke Python locally. The server also supports packages under .research-python. Missing model files or Python errors cause an explicit BM25-only fallback. No uploaded reports go to the model provider.

Run `npm test`, `npm run lint` and `npm run build` for verification. The app opens with the existing synthetic CSV. All dates use calendar-day resolution.

## Inputs and evidence

Use Import records and choose the matching format. The default source type is synthetic. Choose real only for authorized real data. Add report assigns manual provenance.

- Standard UTF-8 CSV requires report_id, date, aircraft, ata, component and description headers. Optional action, position, status and event_id fields supply additional evidence. Use empty values for unknowns and YYYY-MM-DD for known dates. Standard CSV is limited to 2 MB. JSON accepts an array of records or an export with a records array. Restore browser snapshots to recover review state.
- [FAA SDR](https://www.faa.gov/av-info/download_SDR) uses DifficultyDate, RegistryNNumber, ComponentName or PartName, ComponentLocation or PartLocation, OperatorControlNumber and Discrepancy. Yearly headers are validated. JASCCode is not treated as an explicit ATA chapter. File row IDs distinguish reports from event IDs.
- [Annotated Maintenance Logbook](https://zenodo.org/records/20779601) by Ameneh Naghdipour, v3, CC BY 4.0. Maps problem and action text, problem part, location and identifier. No inferred tail histories.
- The [NASA catalog](https://data.nasa.gov/dataset/aviation-safety-reporting-system-maintenance-reports) links to [turbojet upsets](https://asrs.arc.nasa.gov/docs/rpsts/upsets.pdf). Choose ASRS for de-identified reports. Narrative ACNs exclude the synopsis index. Month-only dates stay undated. Other text PDFs import as a document, up to 12 MB and 500 pages. Extraction can change layout. Keep the source PDF for verification.
- Raw description and action strings are preserved after decoding. Highlights use zero-based, half-open UTF-16 offsets per field. English abbreviations and patterns have limited coverage. Check the evidence. Unknown or undated reports remain available in Maintenance Records and the graph.

## Research workflow

Semantic Search ranks earlier reports inside the active window. Select All dates to include all dated predecessors. The local MiniLM model truncates long inputs. BM25 and cosine ranks merge at k = 60. Inspect returned pairs in Defect Investigation. The older symptom grouping views are exploratory. They do not label recurrence. Analytics uses exact component and symptom clusters and consecutive comparable events. Monthly anomalies exclude unobserved months.

Use Reports and Exports to save a browser-local IndexedDB snapshot before refreshing. Each save appends a separate copy across aircraft, components, records, defects, actions, results, feedback, audit_log and graph_edges. Large public files may exceed browser memory or quota. Stored data and exports are sensitive. Review identifiers are self-reported. The local audit history is not tamper-proof. PDF printing includes active-window originals and all pair reviews. JSON includes every source record.

## Supervised evaluation

Only use verified engineer feedback. Duplicate reviews count once per pair, using the latest decision. Rejection alone supplies no class. The offline evaluator requires 200 real labelled pairs per class with known aircraft. Aircraft linked across pairs stay together during group splitting. No disjoint split covering every class means no evaluation.

With the research environment activated, run `python research/train.py review.json > comparison.json` on the exported review, then load the UTF-8 output in Model Comparison. The script evaluates logistic regression with linear SHAP and an additive InterpretML EBM with native term contributions. It does not replace rule decisions or persist trained weights.

