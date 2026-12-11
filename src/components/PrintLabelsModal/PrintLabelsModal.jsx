import { useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Sparkles, Download, FileText, Image as ImageIcon, Info, Printer, QrCode, Smartphone, Tag, X } from "lucide-react";
import { LABEL_LAYOUTS, barcodeOk, buildLabelsDocument, downloadLabelsImage, downloadLabelsPdf, normalizeCode, printLabels, saveNewItemCode } from "../../utils/itemCodes";
import { loadBrandLogo } from "../../utils/labelLogo";
import { getEffectiveUserEmail } from "../../utils/teamUtils";
import NewAuthContext from "../../contexts/NewAuthContext";
import { tl } from "../../i18n";
import "./PrintLabelsModal.css";

const PRINTERS = {
  normal: {
    icon: FileText,
    title: "Normal printer",
    sub: "Inkjet or laser, A4 sticker paper",
    sizes: ["a4_24", "a4_40"],
  },
  label: {
    icon: Tag,
    title: "Label printer (USB)",
    sub: "Thermal label roll on this computer",
    sizes: ["roll_50x25", "roll_40x30"],
  },
  app: {
    icon: Smartphone,
    title: "Label printer app",
    sub: "Niimbot, Xprinter… (Bluetooth)",
    sizes: ["roll_50x25", "roll_40x30"],
  },
};

const PREFS_KEY = "ft_label_print_prefs";
const loadPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
  } catch {
    return {};
  }
};

/**
 * Popup to print QR code / barcode labels.
 * entries = [{ item, copies }] — item needs name, price, sku, barcode.
 * onCodesMade([{ id, barcode }]) — told when the popup makes codes for items that had none.
 */
export default function PrintLabelsModal({ open, onClose, entries: rawEntries = [], onCodesMade }) {
  const [made, setMade] = useState({}); // item id -> new code made here
  const [making, setMaking] = useState(false);
  const itemId = (it) => it?.id ?? it?._id;
  const entries = rawEntries.map((e) => {
    const c = made[itemId(e.item)];
    return c && !normalizeCode(e.item?.barcode) ? { ...e, item: { ...e.item, barcode: c } } : e;
  });
  const [saved] = useState(loadPrefs); // last used choices
  const [printer, setPrinter] = useState(saved.printer in PRINTERS ? saved.printer : "normal");
  const [size, setSize] = useState(saved.size in LABEL_LAYOUTS ? saved.size : "a4_24");
  const [type, setType] = useState(saved.type === "barcode" ? "barcode" : "qr");
  const [showLogo, setShowLogo] = useState(saved.showLogo ?? true);
  const [showName, setShowName] = useState(saved.showName ?? true);
  const [showPrice, setShowPrice] = useState(saved.showPrice ?? true);
  const [showCode, setShowCode] = useState(saved.showCode ?? true);
  const [showSku, setShowSku] = useState(saved.showSku ?? false);
  const [copies, setCopies] = useState(1); // one item
  const [perItem, setPerItem] = useState({}); // many items: key -> number of labels
  const [allCount, setAllCount] = useState(1);

  // the brand logo, made ready to draw (null = still loading)
  const { user } = useContext(NewAuthContext) ?? {};
  const [logo, setLogo] = useState(null);
  useEffect(() => {
    if (!open) return;
    const email = getEffectiveUserEmail(user);
    let alive = true;
    (email ? loadBrandLogo(email) : Promise.resolve({ url: "", data: null })).then((l) => alive && setLogo(l));
    return () => {
      alive = false;
    };
  }, [open, user]);
  const logoLoading = showLogo && !logo; // holds the buttons so no label goes out without it

  // close and start fresh next time
  const close = () => {
    setCopies(1);
    setPerItem({});
    setAllCount(1);
    setError("");
    setMade({});
    onClose?.();
  };
  const [working, setWorking] = useState(false); // false | "print" | "pdf" | "image"
  const [dlMenu, setDlMenu] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  const single = entries.length === 1;
  const sizes = PRINTERS[printer].sizes;
  const layout = sizes.includes(size) ? size : sizes[0];
  const L = LABEL_LAYOUTS[layout];

  const keyOf = (e, i) => String(e.item?.id ?? e.item?._id ?? i);
  const countFor = (e, i) => perItem[keyOf(e, i)] ?? (Number(e.copies) || 1);
  const clampCount = (v) => Math.min(200, Math.max(1, Number(v) || 1));
  const usable = entries
    .map((e, i) => ({ item: e.item, copies: single ? copies : countFor(e, i) }))
    .filter((e) => normalizeCode(e.item?.barcode) && (type !== "barcode" || barcodeOk(e.item.barcode)));
  const noCode = entries.filter((e) => !normalizeCode(e.item?.barcode)).length;
  const badBarcode = type === "barcode" ? entries.filter((e) => normalizeCode(e.item?.barcode) && !barcodeOk(e.item.barcode)).length : 0;
  const total = usable.reduce((n, e) => n + (Number(e.copies) || 1), 0);
  const options = { layout, type, showName, showPrice, showCode, showSku, logo: (showLogo && logo?.data) || "" };

  // remember the choices for next time
  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ printer, size: layout, type, showLogo, showName, showPrice, showCode, showSku }));
  }, [printer, layout, type, showLogo, showName, showPrice, showCode, showSku]);

  // live preview of the first label, drawn exactly like the print
  const first = usable[0]?.item;
  const previewKey = JSON.stringify([first?.barcode, first?.name, first?.price, first?.sku, options]);
  useEffect(() => {
    let alive = true;
    if (!open || !first) return;
    buildLabelsDocument([{ item: first, copies: 1 }], options)
      .then((html) => alive && setPreview(html))
      .catch(() => alive && setPreview(""));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, previewKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  // give items with no code a new code, save it, and use it right away
  const makeCodes = async (list) => {
    const todo = list.filter((e) => itemId(e.item) && !normalizeCode(e.item?.barcode));
    if (!todo.length || making) return;
    setMaking(true);
    setError("");
    const done = [];
    try {
      for (const e of todo) {
        const id = itemId(e.item);
        const barcode = await saveNewItemCode(id);
        done.push({ id, barcode });
        setMade((m) => ({ ...m, [id]: barcode }));
      }
    } catch (err) {
      setError(`${tl("Could not make all codes")}${done.length ? ` (${done.length} ${tl("done")})` : ""}: ${err.message}`);
    } finally {
      setMaking(false);
      if (done.length) onCodesMade?.(done);
    }
  };
  const missing = entries.filter((e) => !normalizeCode(e.item?.barcode));
  const canMake = missing.some((e) => itemId(e.item));

  const pxPerMm = 3.78;
  const scale = Math.min(2.6, 300 / (L.w * pxPerMm));

  // mode: "print" (printer screen), "pdf" (one PDF file) or "image" (one picture with all labels)
  const run = async (mode = "print") => {
    if (!usable.length || working || logoLoading) return;
    setDlMenu(false);
    setWorking(mode);
    setError("");
    try {
      if (mode === "pdf") {
        await downloadLabelsPdf(usable, options);
        close();
      } else if (mode === "image") {
        await downloadLabelsImage(usable, options);
        close();
      } else {
        await printLabels(usable, options);
        close();
      }
    } catch (e) {
      setError(e?.message || tl("Could not print."));
    } finally {
      setWorking(false);
    }
  };

  const notice =
    printer === "normal"
      ? tl("Use A4 sticker paper. In the print screen set Scale to 100% (Actual size) and Margins to Default. Print one test page on plain paper first to check the labels line up.")
      : printer === "label"
        ? `${tl("In the print screen choose your label printer and set the paper size to")} ${L.w} × ${L.h} mm. ${tl("Set Scale to 100% and Margins to None. One label prints per page.")}`
        : tl("Download the labels as a PDF (one label per page) or one picture, then open it in your label printer's app (Niimbot, Xprinter…) and print at the same label size.");

  return createPortal(
    <div className="plm-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="plm" role="dialog" aria-modal="true" aria-label={tl("Print labels")}>
        <div className="plm-head">
          <div className="plm-head-icon">
            <Printer size={18} />
          </div>
          <div>
            <h2>{tl("Print labels")}</h2>
            <p>
              {single ? entries[0]?.item?.name : `${entries.length} ${tl("items")}`}
              {total > 0 && ` · ${total} ${total === 1 ? tl("label") : tl("labels")}`}
            </p>
          </div>
          <button type="button" className="plm-close" onClick={close} aria-label={tl("Close")}>
            <X size={20} />
          </button>
        </div>

        <div className="plm-body">
          {/* 1. Printer */}
          <section>
            <h3>{tl("1. Printer")}</h3>
            <div className="plm-printers">
              {Object.entries(PRINTERS).map(([key, p]) => {
                const Icon = p.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`plm-printer ${printer === key ? "on" : ""}`}
                    onClick={() => {
                      setPrinter(key);
                      if (!PRINTERS[key].sizes.includes(size)) setSize(PRINTERS[key].sizes[0]);
                    }}
                  >
                    <Icon size={20} />
                    <strong>{tl(p.title)}</strong>
                    <span>{tl(p.sub)}</span>
                  </button>
                );
              })}
            </div>
            <label className="plm-field">
              <span>{tl("Label size")}</span>
              <select value={layout} onChange={(e) => setSize(e.target.value)}>
                {sizes.map((k) => (
                  <option key={k} value={k}>
                    {tl(LABEL_LAYOUTS[k].name)}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* 2. Code type */}
          <section>
            <h3>{tl("2. Code")}</h3>
            <div className="plm-seg">
              <button type="button" className={type === "qr" ? "on" : ""} onClick={() => setType("qr")}>
                <QrCode size={16} /> {tl("QR code")}
              </button>
              <button type="button" className={type === "barcode" ? "on" : ""} onClick={() => setType("barcode")}>
                <span className="plm-bars" /> {tl("Barcode")}
              </button>
            </div>
          </section>

          {/* 3. What shows on the label */}
          <section>
            <h3>{tl("3. Show on the label")}</h3>
            <div className="plm-checks">
              <label><input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} /> {tl("Brand logo")}</label>
              <label><input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} /> {tl("Item name")}</label>
              <label><input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> {tl("Price")}</label>
              <label><input type="checkbox" checked={showCode} onChange={(e) => setShowCode(e.target.checked)} /> {tl("Code number")}</label>
              <label><input type="checkbox" checked={showSku} onChange={(e) => setShowSku(e.target.checked)} /> {tl("SKU")}</label>
            </div>
            {showLogo && logo && !logo.data && (
              <p className="plm-logo-note">
                {logo.url
                  ? tl("Your logo could not be loaded. Labels will print without it.")
                  : tl("Add your logo in Brand settings to show it on labels.")}
              </p>
            )}
            {single ? (
              <label className="plm-field plm-copies">
                <span>{tl("Number of labels")}</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={copies}
                  onChange={(e) => setCopies(clampCount(e.target.value))}
                />
              </label>
            ) : (
              <div className="plm-counts">
                <div className="plm-counts-all">
                  <span>{tl("Labels for every item")}</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={allCount}
                    onChange={(e) => setAllCount(clampCount(e.target.value))}
                  />
                  <button
                    type="button"
                    className="plm-btn small"
                    onClick={() => setPerItem(Object.fromEntries(entries.map((e, i) => [keyOf(e, i), allCount])))}
                  >
                    {tl("Apply to all")}
                  </button>
                </div>
                <div className="plm-counts-list">
                  {entries.map((e, i) => {
                    const k = keyOf(e, i);
                    const hasCode = !!normalizeCode(e.item?.barcode);
                    return (
                      <div key={k} className={`plm-count-row ${hasCode ? "" : "off"}`}>
                        <span className="plm-count-name" title={e.item?.name}>
                          {e.item?.name || tl("Item")}
                          {!hasCode && <em>{tl("no code")}</em>}
                          {!hasCode && itemId(e.item) && (
                            <button type="button" className="plm-make-one" disabled={making} onClick={() => makeCodes([e])}>
                              <Sparkles size={12} /> {tl("Make code")}
                            </button>
                          )}
                        </span>
                        <div className="plm-stepper">
                          <button
                            type="button"
                            aria-label={tl("Fewer")}
                            disabled={!hasCode || countFor(e, i) <= 1}
                            onClick={() => setPerItem((p) => ({ ...p, [k]: clampCount(countFor(e, i) - 1) }))}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={200}
                            disabled={!hasCode}
                            value={countFor(e, i)}
                            onChange={(ev) => setPerItem((p) => ({ ...p, [k]: clampCount(ev.target.value) }))}
                          />
                          <button
                            type="button"
                            aria-label={tl("More")}
                            disabled={!hasCode || countFor(e, i) >= 200}
                            onClick={() => setPerItem((p) => ({ ...p, [k]: clampCount(countFor(e, i) + 1) }))}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Preview */}
          <section>
            <h3>{tl("Preview")}</h3>
            <div className="plm-preview">
              {first && preview ? (
                <div className="plm-paper" style={{ width: L.w * pxPerMm * scale, height: L.h * pxPerMm * scale }}>
                  <iframe
                    title={tl("Label preview")}
                    srcDoc={preview}
                    style={{ width: L.w * pxPerMm + 2, height: L.h * pxPerMm + 2, transform: `scale(${scale})` }}
                    tabIndex={-1}
                  />
                </div>
              ) : (
                <p>{tl("No label to show.")}</p>
              )}
              <span className="plm-size">{L.w} × {L.h} mm</span>
            </div>
          </section>

          {(noCode > 0 || badBarcode > 0) && (
            <div className="plm-warn">
              {noCode > 0 && (
                <div className="plm-warn-row">
                  <p>
                    {noCode} {noCode === 1 ? tl("item has no code yet and will be skipped.") : tl("items have no code yet and will be skipped.")}
                  </p>
                  {canMake && (
                    <button type="button" className="plm-btn small primary" disabled={making} onClick={() => makeCodes(missing)}>
                      <Sparkles size={14} />
                      {making ? tl("Making…") : noCode === 1 ? tl("Make code") : tl("Make codes for them")}
                    </button>
                  )}
                </div>
              )}
              {badBarcode > 0 && <p>{badBarcode} {tl("code(s) have special characters and can only print as a QR code.")}</p>}
            </div>
          )}
          {error && <div className="plm-error">{error}</div>}
        </div>

        {/* Notice */}
        <div className="plm-notice">
          <Info size={16} />
          <p>{notice}</p>
        </div>

        <div className="plm-foot">
          <button type="button" className="plm-btn" onClick={close}>
            {tl("Cancel")}
          </button>
          <div className="plm-dl">
            <button
              type="button"
              className={`plm-btn ${printer === "app" ? "primary" : ""}`}
              disabled={!usable.length || !!working || logoLoading}
              aria-haspopup="menu"
              aria-expanded={dlMenu}
              onClick={() => setDlMenu((v) => !v)}
            >
              <Download size={16} />
              {working === "pdf" || working === "image" ? tl("Preparing…") : tl("Download")}
              <ChevronDown size={15} />
            </button>
            {dlMenu && (
              <>
                <div className="plm-dl-backdrop" onClick={() => setDlMenu(false)} />
                <div className="plm-dl-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => run("pdf")}>
                    <FileText size={18} />
                    <span>
                      <strong>PDF</strong>
                      <small>{L.sheet ? tl("A4 pages, ready to print") : tl("One label per page")}</small>
                    </span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => run("image")}>
                    <ImageIcon size={18} />
                    <span>
                      <strong>{tl("Image (PNG)")}</strong>
                      <small>{tl("All labels in one picture")}</small>
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
          {printer !== "app" && (
            <button type="button" className="plm-btn primary" disabled={!usable.length || !!working || logoLoading} onClick={() => run("print")}>
              <Printer size={16} />
              {working === "print" ? tl("Preparing…") : tl("Print")}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
