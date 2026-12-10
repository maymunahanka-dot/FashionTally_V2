import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check, FileText, Link2, Minus, Package, Plus, QrCode, RefreshCw, ShoppingBag,
} from "lucide-react";
import CreateInvoicePanel from "../../../../pannel_pages/CreateInvoicePanel";
import NewAuthContext from "../../../../contexts/NewAuthContext";
import CodeScanner from "../../../../components/CodeScanner/CodeScanner";
import SlideInMenu from "../../../../components/SlideInMenu/SlideInMenu";
import AddInventoryPanel from "../../../../pannel_pages/AddInventoryPanel";
import Loading from "../../../../components/Loading/Loading";
import {
  formatNaira, sameCode,
} from "../../../../utils/itemCodes";
import { tl } from "../../../../i18n";
import { useTranslation } from "react-i18next";
import "./ScanLabels.css";

const API = import.meta.env.VITE_BACKEND_URL;
const authHeader = () => ({ Authorization: `Bearer ${localStorage.getItem("authToken")}` });

const statusFor = (qty, reorder) => (qty <= 0 ? "Out of Stock" : qty <= (Number(reorder) || 0) ? "Low Stock" : "In Stock");

/** Save some fields of one stock item through the normal edit endpoint */
async function saveItem(id, fields) {
  const body = new FormData();
  body.append("data", JSON.stringify(fields));
  const res = await fetch(`${API}/api/inventory/edit/${id}`, { method: "PUT", headers: authHeader(), body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || tl("Could not save"));
  return data.data;
}

export default function ScanLabels() {
  useTranslation(); // re-render on language change
  const { user } = useContext(NewAuthContext);
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!user?.email) return setLoading(false);
    if (!silent) setLoading(true); // silent: refresh without hiding the page
    setLoadError("");
    try {
      const res = await fetch(`${API}/api/inventory/list`, { headers: authHeader() });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "");
      setItems((data.data || []).map((i) => ({ ...i, id: i.id || i._id })));
    } catch (e) {
      setLoadError(e.message || tl("Could not load your stock."));
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  useEffect(() => { load(); }, [load]);

  const replaceItem = (updated) => setItems((list) => list.map((i) => (i.id === updated.id ? { ...i, ...updated } : i)));

  // ───────────── Scan tab ─────────────
  const [scannedCode, setScannedCode] = useState(null);
  // Always read the item from the live stock list, so saves and new items show at once
  const found = scannedCode ? items.find((i) => sameCode(i.barcode, scannedCode)) || null : null;
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [linkId, setLinkId] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [saleQty, setSaleQty] = useState(1);
  const [invoiceFor, setInvoiceFor] = useState(null); // prefill for the invoice panel

  const onCode = (code) => {
    const item = items.find((i) => sameCode(i.barcode, code)) || null;
    setScannedCode(code);
    setSaleQty(1);
    setMsg("");
    setLinkId("");
    setHistory((h) => [{ code, name: item?.name || null, at: new Date() }, ...h.filter((x) => x.code !== code)].slice(0, 8));
  };

  const changeQty = async (delta, sale = false) => {
    const it = found;
    if (!it || busy) return;
    const qty = Math.max(0, (Number(it.quantity) || 0) + delta);
    setBusy(true);
    setMsg("");
    try {
      const saved = await saveItem(it.id, { quantity: qty, status: statusFor(qty, it.reorderPoint) });
      replaceItem({ ...it, ...saved, id: it.id });
      setMsg(
        sale
          ? `${tl("Sale recorded")}: ${-delta} ${tl("sold")}. ${qty} ${it.unit || ""} ${tl("left")}.`
          : delta < 0
            ? tl("Stock reduced by 1.")
            : tl("Stock increased by 1.")
      );
      if (sale) setSaleQty(1);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  // open a new invoice with this item already on it (stock goes down when the invoice is saved)
  const startInvoice = () => {
    if (!found) return;
    setMsg("");
    setInvoiceFor({
      prefillItems: [
        {
          inventoryItemId: found.id,
          inventoryItemName: found.name,
          description: found.name,
          category: found.category,
          quantity: saleQty,
          price: Number(found.price) || 0,
        },
      ],
    });
  };

  const linkToItem = async () => {
    const it = items.find((i) => i.id === linkId);
    if (!it || !scannedCode || busy) return;
    if (it.barcode && !window.confirm(tl("This item already has a code. Replace it with the scanned code?"))) return;
    setBusy(true);
    setMsg("");
    try {
      const saved = await saveItem(it.id, { barcode: scannedCode });
      replaceItem({ ...it, ...saved, id: it.id });
      setMsg(tl("Code saved. Next time this code is scanned, this item will show."));
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="scl">
      <div className="scl-head">
        <div>
          <h1 className="scl-title">{tl("Smart Scan")}</h1>
          <p className="scl-sub">{tl("Scan a QR code or barcode to see an item's price and stock, record a sale or create an invoice.")}</p>
        </div>
        <button type="button" className="scl-btn ghost" onClick={() => load(true)} title={tl("Refresh")}>
          <RefreshCw size={15} />
        </button>
      </div>

      {loadError && <div className="scl-alert error">{loadError}</div>}

      <div className="scl-scan">
          <div className="scl-card">
            <CodeScanner onCode={onCode} />
          </div>

          <div className="scl-result-col">
            {!scannedCode ? (
              <div className="scl-card scl-empty">
                <QrCode size={34} />
                <h3>{tl("Scan something")}</h3>
                <p>{tl("Use the camera, a barcode scanner, or a photo. The item's price and stock will show here.")}</p>
              </div>
            ) : found ? (
              <div className="scl-card scl-item">
                <div className="scl-item-top">
                  {found.imageUrl ? (
                    <img src={found.imageUrl} alt="" className="scl-item-img" />
                  ) : (
                    <div className="scl-item-img placeholder"><Package size={30} /></div>
                  )}
                  <div className="scl-item-info">
                    <span className="scl-found"><Check size={13} /> {tl("Item found")}</span>
                    <h2>{found.name}</h2>
                    <p className="scl-muted">{[found.category, found.color, found.sku && `SKU ${found.sku}`].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>

                <div className="scl-price">{formatNaira(found.price)}</div>
                <p className="scl-muted">{tl("per")} {found.unit || tl("unit")}</p>

                <div className="scl-stats">
                  <div>
                    <span>{tl("In stock")}</span>
                    <strong>{Number(found.quantity) || 0} {found.unit}</strong>
                  </div>
                  <div>
                    <span>{tl("Status")}</span>
                    <strong className={`scl-status ${String(found.status || "").toLowerCase().replace(/\s+/g, "-")}`}>
                      {tl(found.status || statusFor(Number(found.quantity) || 0, found.reorderPoint))}
                    </strong>
                  </div>
                  <div>
                    <span>{tl("Code")}</span>
                    <strong className="mono">{found.barcode}</strong>
                  </div>
                </div>

                {/* Sell */}
                {(() => {
                  const stock = Number(found.quantity) || 0;
                  const qtyOk = saleQty >= 1 && saleQty <= stock;
                  return (
                    <div className="scl-sell">
                      <div className="scl-sell-head">
                        <span>{tl("Sell this item")}</span>
                        <div className="scl-qty" role="group" aria-label={tl("Quantity")}>
                          <button type="button" aria-label={tl("Fewer")} disabled={saleQty <= 1} onClick={() => setSaleQty((q) => Math.max(1, q - 1))}>
                            <Minus size={14} />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, stock)}
                            value={saleQty}
                            onChange={(e) => setSaleQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                          />
                          <button type="button" aria-label={tl("More")} disabled={saleQty >= stock} onClick={() => setSaleQty((q) => Math.min(stock, q + 1))}>
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="scl-sell-total">
                        {saleQty} × {formatNaira(found.price)} = <strong>{formatNaira((Number(found.price) || 0) * saleQty)}</strong>
                      </div>
                      {stock <= 0 ? (
                        <p className="scl-sell-warn">{tl("Out of stock. Add stock before selling.")}</p>
                      ) : !qtyOk ? (
                        <p className="scl-sell-warn">{`${tl("Only")} ${stock} ${found.unit || ""} ${tl("in stock.")}`}</p>
                      ) : null}
                      <div className="scl-sell-btns">
                        <button type="button" className="scl-btn primary" disabled={busy || !qtyOk} onClick={() => changeQty(-saleQty, true)}>
                          <ShoppingBag size={15} /> {busy ? tl("Saving…") : tl("Record sale")}
                        </button>
                        <button type="button" className="scl-btn" disabled={busy || !qtyOk} onClick={startInvoice}>
                          <FileText size={15} /> {tl("Create invoice")}
                        </button>
                      </div>
                      <p className="scl-sell-note">
                        {tl("Record sale takes it off stock now. Create invoice makes a bill for the customer and takes it off stock when you save the invoice.")}
                      </p>
                    </div>
                  );
                })()}

                <div className="scl-actions">
                  <button type="button" className="scl-btn ghost" disabled={busy} onClick={() => changeQty(1)}>
                    <Plus size={15} /> {tl("Add 1 to stock")}
                  </button>
                  <button type="button" className="scl-btn ghost" onClick={() => navigate("/dashboard/inventory")}>
                    {tl("Open Inventory")}
                  </button>
                </div>
                {msg && <div className="scl-alert">{msg}</div>}
              </div>
            ) : (
              <div className="scl-card scl-missing">
                <h3>{tl("No item has this code yet")}</h3>
                <p className="scl-muted">
                  {tl("Code")}: <strong className="mono">{scannedCode}</strong>
                </p>

                <button type="button" className="scl-btn primary full" onClick={() => setAddOpen(true)}>
                  <Plus size={15} /> {tl("Add new item with this code")}
                </button>

                <div className="scl-or"><span>{tl("or link it to an item you already have")}</span></div>
                <div className="scl-link">
                  <select value={linkId} onChange={(e) => setLinkId(e.target.value)}>
                    <option value="">{tl("Choose an item…")}</option>
                    {[...items].sort((a, b) => String(a.name).localeCompare(String(b.name))).map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}{i.barcode ? ` (${i.barcode})` : ""}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="scl-btn" disabled={!linkId || busy} onClick={linkToItem}>
                    <Link2 size={15} /> {tl("Link")}
                  </button>
                </div>
                {msg && <div className="scl-alert">{msg}</div>}
              </div>
            )}

            {history.length > 0 && (
              <div className="scl-card scl-history">
                <h4>{tl("Recent scans")}</h4>
                {history.map((h) => (
                  <button key={h.code} type="button" className="scl-history-row" onClick={() => onCode(h.code)}>
                    <span className="mono">{h.code}</span>
                    <span className={h.name ? "" : "scl-muted"}>{h.name || tl("Not found")}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

      <SlideInMenu isShow={!!invoiceFor} onClose={() => setInvoiceFor(null)} position="rightt" width="600px">
        {invoiceFor && (
          <CreateInvoicePanel
            isOpen={!!invoiceFor}
            selectedInvoice={invoiceFor}
            isEditMode={false}
            onClose={() => setInvoiceFor(null)}
            onSuccess={() => {
              setMsg(tl("Invoice created. Stock updated."));
              load(true);
            }}
          />
        )}
      </SlideInMenu>

      <SlideInMenu isShow={addOpen} onClose={() => setAddOpen(false)} position="rightt" width="480px">
        {addOpen && (
          <AddInventoryPanel
            onClose={() => setAddOpen(false)}
            selectedItem={null}
            isEditMode={false}
            initialBarcode={scannedCode || ""}
            onSuccess={() => {
              setMsg("");
              load(true);
            }}
          />
        )}
      </SlideInMenu>
    </div>
  );
}
