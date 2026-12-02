import { useEffect, useMemo, useRef, useState } from "react";
import { X, Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, ArrowLeft } from "lucide-react";
import { useDisplayCurrency } from "../../utils/useDisplayCurrency";
import { readSpreadsheet, tableFromRows } from "./readSpreadsheet";
import { IMPORT_TYPES, autoMap, buildRecords, toCsv } from "./importTypes";
import "./ImportWizard.css";

/**
 * Bulk import from CSV / Excel: choose a file → match columns → check → import.
 *
 * Props:
 *  - type: "clients" | "inventory" | "orders" | "invoices"
 *  - existing: the records already on the page (to spot duplicates)
 *  - clients: the business's clients (orders link to them by phone/email)
 *  - onClose(), onDone() — onDone reloads the page's list
 */
const CONCURRENCY = 4;
const SAVED_KEY = (t) => `ft_import_mapping_${t}`;

const downloadText = (name, text) => {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

export default function ImportWizard({ type: typeKey, existing = [], clients: clientsProp, onClose, onDone }) {
  const type = IMPORT_TYPES[typeKey];
  const { toNaira, symbol, currency } = useDisplayCurrency();
  const fileInput = useRef(null);

  const [step, setStep] = useState("file"); // file → map → review → importing → done
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState("");
  const [sheets, setSheets] = useState([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [mapping, setMapping] = useState({});
  const [duplicateMode, setDuplicateMode] = useState("skip"); // skip | add
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState([]);
  const doneCalled = useRef(false);

  // Orders link to existing clients by phone/email: load the client list if the page didn't pass it
  const [loadedClients, setLoadedClients] = useState([]);
  useEffect(() => {
    if (clientsProp || typeKey !== "orders") return;
    fetch(`${import.meta.env.VITE_BACKEND_URL}/api/client/list`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("authToken")}` },
    })
      .then((r) => r.json())
      .then((d) => setLoadedClients(d.success ? (d.data || []).map((c) => ({ ...c, id: c.id || c._id })) : []))
      .catch(() => {});
  }, [clientsProp, typeKey]);
  const clients = clientsProp || loadedClients;

  const table = useMemo(() => tableFromRows(sheets[sheetIndex]?.rows || []), [sheets, sheetIndex]);

  const loadSavedMapping = () => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_KEY(typeKey)) || "{}");
    } catch {
      return {};
    }
  };

  const openFile = async (file) => {
    if (!file) return;
    setError("");
    try {
      const { sheets: read } = await readSpreadsheet(file);
      const first = read.findIndex((s) => s.rows.some((r) => r.some((c) => String(c).trim())));
      if (first < 0) throw new Error("This file is empty.");
      setSheets(read);
      setSheetIndex(first);
      setFileName(file.name);
      const t = tableFromRows(read[first].rows);
      if (!t.rows.length) throw new Error("Only a heading row was found. Add your data under the headings.");
      setMapping(autoMap(type, t.headers, loadSavedMapping()));
      setStep("map");
    } catch (e) {
      setError(e.message || "Couldn't read this file.");
    }
  };

  const changeSheet = (i) => {
    setSheetIndex(i);
    const t = tableFromRows(sheets[i].rows);
    setMapping(autoMap(type, t.headers, loadSavedMapping()));
  };

  const missingRequired = type.fields.filter((f) => f.required && (mapping[f.key] == null || mapping[f.key] === ""));

  // Checked once the import starts: the page reloads its list afterwards, and the new
  // records must not then count as "already exist" in the summary
  const [frozenRecords, setFrozenRecords] = useState(null);
  const liveRecords = useMemo(
    () => (step === "review" ? buildRecords(type, table.rows, mapping, { existing, clients }) : []),
    [step, type, table, mapping, existing, clients]
  );
  const records = frozenRecords || liveRecords;
  const ready = records.filter((r) => !r.errors.length && (!r.duplicate || duplicateMode === "add"));
  const withErrors = records.filter((r) => r.errors.length);
  const duplicates = records.filter((r) => !r.errors.length && r.duplicate);

  const goReview = () => {
    // Remember this mapping (by heading text) for the next file of this kind
    try {
      const byHeader = {};
      Object.entries(mapping).forEach(([k, i]) => {
        if (i != null && i !== "") byHeader[k] = table.headers[i];
      });
      localStorage.setItem(SAVED_KEY(typeKey), JSON.stringify(byHeader));
    } catch {
      /* ignore */
    }
    setStep("review");
  };

  const runImport = async () => {
    const toSave = ready;
    setFrozenRecords(records);
    setStep("importing");
    setProgress({ done: 0, total: toSave.length });
    const token = localStorage.getItem("authToken");
    const ctx = { token, toNaira: (v) => toNaira(String(v ?? 0)) ?? 0, clients, existing };
    const out = [];
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < toSave.length) {
        const rec = toSave[next++];
        try {
          await type.save(rec.values, ctx);
          out.push({ rec, ok: true });
        } catch (e) {
          out.push({ rec, ok: false, error: e.message || "Failed" });
        }
        done += 1;
        setProgress({ done, total: toSave.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, toSave.length) }, worker));
    setResults(out);
    setStep("done");
  };

  // The page reloads its list only when the wizard closes (some pages show a loading
  // screen while reloading, which would close the results too early)
  const closeWizard = () => {
    if (!doneCalled.current && results.some((r) => r.ok)) {
      doneCalled.current = true;
      onDone && onDone();
    }
    onClose();
  };

  const failedRows = () => {
    const failedSet = new Map();
    withErrors.forEach((r) => r.rows.forEach((n) => failedSet.set(n, r.errors.join("; "))));
    results.filter((r) => !r.ok).forEach((r) => r.rec.rows.forEach((n) => failedSet.set(n, r.error)));
    if (duplicateMode === "skip") duplicates.forEach((r) => r.rows.forEach((n) => failedSet.set(n, `Skipped: already exists (${type.duplicateLabel})`)));
    const lines = [[...table.headers, "Problem"]];
    [...failedSet.entries()]
      .sort((a, b) => a[0] - b[0])
      .forEach(([n, why]) => lines.push([...(table.rows[n - 2] || []), why]));
    return lines;
  };

  const sample = (colIndex) => {
    if (colIndex == null || colIndex === "") return "";
    const v = table.rows.find((r) => String(r[colIndex] || "").trim())?.[colIndex];
    return v ? String(v).slice(0, 40) : "";
  };

  const savedCount = results.filter((r) => r.ok).length;
  const failedCount = results.filter((r) => !r.ok).length;
  const previewFields = type.fields.filter((f) => mapping[f.key] != null && mapping[f.key] !== "").slice(0, 5);

  return (
    <div className="biw_overlay" role="dialog" aria-modal="true" aria-label={`Import ${type.title}`}>
      <div className="biw_modal">
        <div className="biw_head">
          <div>
            <h2>Import {type.title.toLowerCase()}</h2>
            <p className="biw_steps">
              {["Choose file", "Match columns", "Check", "Import"].map((s, i) => {
                const idx = { file: 0, map: 1, review: 2, importing: 3, done: 3 }[step];
                return (
                  <span key={s} className={i === idx ? "is-on" : i < idx ? "is-done" : ""}>
                    {i + 1}. {s}
                  </span>
                );
              })}
            </p>
          </div>
          <button className="biw_close" onClick={closeWizard} aria-label="Close" disabled={step === "importing"}>
            <X size={20} />
          </button>
        </div>

        <div className="biw_body">
          {step === "file" && (
            <>
              <div
                className={`biw_drop${dragOver ? " is-over" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  openFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={32} />
                <strong>Drop your file here, or click to choose</strong>
                <span>CSV or Excel (.xlsx) · first row must be the column headings</span>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  hidden
                  onChange={(e) => {
                    openFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              {error && <p className="biw_error">{error}</p>}
              <div className="biw_template">
                <FileSpreadsheet size={18} />
                <span>Starting from scratch? Download a template with the right columns.</span>
                <button type="button" onClick={() => downloadText(`fashiontally-${type.key}-template.csv`, toCsv(type.template))}>
                  <Download size={15} /> Template
                </button>
              </div>
              {(type.fields.some((f) => f.type === "money") && currency !== "NGN") && (
                <p className="biw_note">Prices are read in {currency} ({symbol}), your display currency, and saved in Naira.</p>
              )}
            </>
          )}

          {step === "map" && (
            <>
              <div className="biw_fileline">
                <FileSpreadsheet size={18} />
                <strong>{fileName}</strong>
                <span>· {table.rows.length} row{table.rows.length === 1 ? "" : "s"}</span>
                {sheets.length > 1 && (
                  <select value={sheetIndex} onChange={(e) => changeSheet(Number(e.target.value))}>
                    {sheets.map((s, i) => (
                      <option key={s.name + i} value={i}>
                        Sheet: {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <p className="biw_note">
                Match each FashionTally field to a column in your file. We guessed from the headings; change any that are wrong.
                {type.groupBy && " Lines with the same invoice number become one invoice with several items."}
              </p>
              <div className="biw_maptable">
                <div className="biw_maprow biw_maphead">
                  <span>FashionTally field</span>
                  <span>Column in your file</span>
                  <span>Example</span>
                </div>
                {type.fields.map((f) => (
                  <div key={f.key} className={`biw_maprow${f.required && (mapping[f.key] == null || mapping[f.key] === "") ? " is-missing" : ""}`}>
                    <span>
                      {f.label}
                      {f.required && <em> *</em>}
                    </span>
                    <select
                      value={mapping[f.key] ?? ""}
                      onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value === "" ? null : Number(e.target.value) }))}
                    >
                      <option value="">— Don't import —</option>
                      {table.headers.map((h, i) => (
                        <option key={h + i} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                    <span className="biw_sample">{sample(mapping[f.key])}</span>
                  </div>
                ))}
              </div>
              {missingRequired.length > 0 && (
                <p className="biw_error">Match the required fields: {missingRequired.map((f) => f.label).join(", ")}</p>
              )}
            </>
          )}

          {(step === "review" || step === "importing") && (
            <>
              <div className="biw_summary">
                <div className="is-ok">
                  <strong>{ready.length}</strong>
                  <span>ready to import</span>
                </div>
                <div className={withErrors.length ? "is-bad" : ""}>
                  <strong>{withErrors.length}</strong>
                  <span>with problems (skipped)</span>
                </div>
                <div className={duplicates.length ? "is-warn" : ""}>
                  <strong>{duplicates.length}</strong>
                  <span>already exist</span>
                </div>
              </div>

              {duplicates.length > 0 && step === "review" && (
                <div className="biw_dupes">
                  <span>
                    {duplicates.length} {type.singular}
                    {duplicates.length === 1 ? "" : "s"} already in FashionTally ({type.duplicateLabel}):
                  </span>
                  <label>
                    <input type="radio" checked={duplicateMode === "skip"} onChange={() => setDuplicateMode("skip")} /> Skip them
                  </label>
                  <label>
                    <input type="radio" checked={duplicateMode === "add"} onChange={() => setDuplicateMode("add")} /> Add them anyway
                  </label>
                </div>
              )}

              {step === "importing" ? (
                <div className="biw_progress">
                  <div className="biw_bar">
                    <span style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
                  </div>
                  <p>
                    Importing {progress.done} of {progress.total}… keep this window open.
                  </p>
                </div>
              ) : (
                <div className="biw_preview">
                  <table>
                    <thead>
                      <tr>
                        <th>Row</th>
                        {previewFields.map((f) => (
                          <th key={f.key}>{f.label}</th>
                        ))}
                        {type.groupBy && <th>Items</th>}
                        <th>Check</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.slice(0, 50).map((r) => (
                        <tr key={r.rows.join("-")} className={r.errors.length ? "is-bad" : r.duplicate ? "is-warn" : ""}>
                          <td>{r.rows.length > 1 ? `${r.rows[0]}–${r.rows[r.rows.length - 1]}` : r.rows[0]}</td>
                          {previewFields.map((f) => (
                            <td key={f.key}>{r.values[f.key] == null ? "" : String(r.values[f.key])}</td>
                          ))}
                          {type.groupBy && <td>{r.values.items?.length || 0}</td>}
                          <td className="biw_check">
                            {r.errors.length ? (
                              <span className="bad">{r.errors.join("; ")}</span>
                            ) : r.duplicate ? (
                              <span className="warn">Already exists</span>
                            ) : (
                              <span className="ok">OK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {records.length > 50 && <p className="biw_note">Showing the first 50 of {records.length}.</p>}
                </div>
              )}
            </>
          )}

          {step === "done" && (
            <div className="biw_done">
              {savedCount > 0 ? <CheckCircle2 size={44} className="ok" /> : <AlertTriangle size={44} className="warn" />}
              <h3>
                {savedCount} {type.singular}
                {savedCount === 1 ? "" : "s"} imported
              </h3>
              <p>
                {failedCount > 0 && `${failedCount} failed while saving. `}
                {withErrors.length > 0 && `${withErrors.length} had problems in the file. `}
                {duplicates.length > 0 && duplicateMode === "skip" && `${duplicates.length} skipped because they already exist.`}
              </p>
              {results.some((r) => !r.ok) && (
                <ul className="biw_faillist">
                  {results
                    .filter((r) => !r.ok)
                    .slice(0, 8)
                    .map((r) => (
                      <li key={r.rec.rows.join("-")}>
                        Row {r.rec.rows[0]}: {r.error}
                      </li>
                    ))}
                </ul>
              )}
              {(failedCount > 0 || withErrors.length > 0 || (duplicates.length > 0 && duplicateMode === "skip")) && (
                <button type="button" className="biw_btn ghost" onClick={() => downloadText(`fashiontally-${type.key}-not-imported.csv`, toCsv(failedRows()))}>
                  <Download size={15} /> Download rows not imported
                </button>
              )}
            </div>
          )}
        </div>

        <div className="biw_foot">
          {step === "map" && (
            <>
              <button className="biw_btn ghost" onClick={() => setStep("file")}>
                <ArrowLeft size={15} /> Other file
              </button>
              <button className="biw_btn" disabled={missingRequired.length > 0} onClick={goReview}>
                Check {table.rows.length} row{table.rows.length === 1 ? "" : "s"}
              </button>
            </>
          )}
          {step === "review" && (
            <>
              <button className="biw_btn ghost" onClick={() => setStep("map")}>
                <ArrowLeft size={15} /> Back to columns
              </button>
              <button className="biw_btn" disabled={!ready.length} onClick={runImport}>
                Import {ready.length} {type.singular}
                {ready.length === 1 ? "" : "s"}
              </button>
            </>
          )}
          {step === "done" && (
            <button className="biw_btn" onClick={closeWizard}>
              Close
            </button>
          )}
          {step === "file" && (
            <button className="biw_btn ghost" onClick={onClose}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
