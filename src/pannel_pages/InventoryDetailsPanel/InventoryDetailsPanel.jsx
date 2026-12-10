import { useState, useEffect, useContext } from "react";
import {
  X,
  Package,
  Calendar,
  User,
  DollarSign,
  Hash,
  Palette,
  FileText,
  AlertTriangle,
  CheckCircle,
  XCircle,
  QrCode,
  Printer,
  Layers,
  Phone,
  Boxes,
  RotateCcw,
  Wallet,
} from "lucide-react";
import ItemCodeImage from "../../components/ItemCodeImage/ItemCodeImage";
import PrintLabelsModal from "../../components/PrintLabelsModal/PrintLabelsModal";
import NewAuthContext from "../../contexts/NewAuthContext";
import { getEffectiveUserEmail } from "../../utils/teamUtils";
import { formatForeign, getNgnPerUnit } from "../../utils/exchangeRate";
import "./InventoryDetailsPanel.css";

import { useTranslation } from "react-i18next";
import { tl, dateLocale } from "../../i18n";

const STATUS = {
  "In Stock": { cls: "ok", Icon: CheckCircle },
  "Low Stock": { cls: "low", Icon: AlertTriangle },
  "Out of Stock": { cls: "out", Icon: XCircle },
};

/** Titled card */
const Section = ({ icon, title, className = "", children }) => (
  <section className={`idp-section ${className}`}>
    <header className="idp-section-head">
      <span className="idp-section-icon">{icon}</span>
      <h3>{title}</h3>
    </header>
    <div className="idp-section-body">{children}</div>
  </section>
);

const InventoryDetailsPanel = ({ onClose, selectedItem }) => {
  const [codeType, setCodeType] = useState("qr"); // QR code or barcode view
  const [showPrint, setShowPrint] = useState(false);
  const { t: tx } = useTranslation();
  const { user } = useContext(NewAuthContext);
  const [showDollars, setShowDollars] = useState(false);
  const [usdToNgn, setUsdToNgn] = useState(null); // Naira per 1 unit of secCurrency
  const [secCurrency, setSecCurrency] = useState("USD");

  useEffect(() => {
    const email = getEffectiveUserEmail(user);
    if (!email) return;
    let cancelled = false;

    const loadCurrency = async () => {
      try {
        const res = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/brand-setting/get-by-email/${encodeURIComponent(email)}`
        );
        const data = await res.json();
        const cur = String(data?.data?.inventoryCurrency || "NGN").toUpperCase();
        const useDollars = cur !== "NGN"; // name kept: true for any non-Naira display currency
        if (cancelled) return;
        setShowDollars(useDollars);
        setSecCurrency(useDollars ? cur : "USD");
        setUsdToNgn(await getNgnPerUnit(useDollars ? cur : "USD"));
      } catch (error) {
        console.error("Error loading exchange rate:", error);
      }
    };

    loadCurrency();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!selectedItem) {
    return null;
  }

  const item = selectedItem;
  const status = STATUS[item.status] || { cls: "none", Icon: Package };
  const StatusIcon = status.Icon;

  const formatDate = (date) => {
    const d = date ? (date instanceof Date ? date : new Date(date)) : null;
    if (!d || Number.isNaN(d.getTime())) return "N/A";
    return d.toLocaleDateString(dateLocale("en-US"), {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatCurrency = (amount) => `₦${(Number(amount) || 0).toLocaleString()}`;

  /** Saved Naira amount shown only in the Brand currency. */
  const money = (naira) =>
    showDollars && usdToNgn ? formatForeign(Number(naira) || 0, usdToNgn, secCurrency) : formatCurrency(naira);

  const unitPrice = Number(item.price ?? item.pricePerUnit) || 0;
  const qty = Number(item.quantity) || 0;
  const reorder = item.reorderPoint ?? item.minStock;
  const totalValue = unitPrice * qty;
  const sku = item.sku || item.code;
  const code = String(item.barcode || "").trim();
  const suppliers = item.suppliers?.some((entry) => entry?.name || entry?.contact)
    ? item.suppliers.filter((entry) => entry?.name || entry?.contact)
    : item.supplierName || item.supplier
      ? [{ name: item.supplierName || item.supplier, contact: "" }]
      : [];

  return (
    <div className="idp">
      {/* Header */}
      <header className="idp-head">
        <button type="button" className="idp-close" onClick={onClose} aria-label={tl("Close")}>
          <X size={20} />
        </button>
        <div className="idp-title">
          <h2>{tl(item.name)}</h2>
          <p className="idp-sub">
            {tx("auto.sku_92c9")} <span className="idp-mono">{tl(sku)}</span>
          </p>
        </div>
      </header>

      {/* Content */}
      <div className="idp-body">
        {/* Picture + Status */}
        <div className={`idp-hero ${item.imageUrl ? "has-image" : ""}`}>
          {item.imageUrl && (
            <div className="idp-image">
              <img src={item.imageUrl} alt={item.name} />
            </div>
          )}

          <Section
            className={`idp-status-card ${status.cls}`}
            icon={<StatusIcon size={16} />}
            title={tx("auto.status_bae7")}
          >
            <span className={`idp-status ${status.cls}`}>
              <span className="idp-status-dot" /> {tl(item.status)}
            </span>
            {item.status === "Low Stock" && <p className="idp-note">{tx("auto.stockLevelIsBelowThe_08b8")}</p>}
            {item.status === "Out of Stock" && <p className="idp-note">{tx("auto.thisItemIsCurrentlyOut_ba04")}</p>}
          </Section>
        </div>

        {/* QR code / barcode */}
        <Section icon={<QrCode size={16} />} title={tl("QR code / Barcode")}>
          {code ? (
            <div className="idp-code">
              <ItemCodeImage code={code} type={codeType} onTypeChange={setCodeType} />
              <button type="button" className="idp-btn" onClick={() => setShowPrint(true)}>
                <Printer size={15} /> {tl("Print label")}
              </button>
              <PrintLabelsModal open={showPrint} onClose={() => setShowPrint(false)} entries={[{ item, copies: 1 }]} />
            </div>
          ) : (
            <div className="idp-code-empty">
              <QrCode size={26} />
              <p>{tl("This item has no QR code or barcode yet. Edit the item and tap Scan barcode or Make a code.")}</p>
            </div>
          )}
        </Section>

        {/* Basic Information */}
        <Section icon={<Package size={16} />} title={tx("auto.itemDetails_c209")}>
          <div className="idp-facts">
            <div className="idp-fact">
              <span className="idp-label">
                <Hash size={14} /> {tx("auto.sku_d591")}
              </span>
              <span className="idp-value idp-mono">{tl(sku)}</span>
            </div>

            <div className="idp-fact">
              <span className="idp-label">
                <Layers size={14} /> {tx("auto.category_a3c6")}
              </span>
              <span className="idp-value">
                {tl(item.category)}
                {item.subcategory && <span className="idp-muted"> • {tl(item.subcategory)}</span>}
              </span>
            </div>

            <div className="idp-fact">
              <span className="idp-label">
                <DollarSign size={14} /> {tx("auto.unitPrice_1eea")}
              </span>
              <span className="idp-value">{tl(money(unitPrice))}</span>
            </div>

            {item.color && (
              <div className="idp-fact">
                <span className="idp-label">
                  <Palette size={14} /> {tx("auto.color_1d0c")}
                </span>
                <span className="idp-value">{tl(item.color)}</span>
              </div>
            )}

            <div className="idp-fact idp-fact-wide">
              <span className="idp-label">
                <User size={14} /> {tl(suppliers.length > 1 ? tx("auto.suppliers_6f76") : tx("auto.supplier_55ed"))}
              </span>
              {suppliers.length === 0 ? (
                <span className="idp-value">N/A</span>
              ) : (
                <ul className="idp-suppliers">
                  {suppliers.map((entry, index) => (
                    <li key={`${entry.name}-${index}`}>
                      <span className="idp-avatar">{(entry.name || "?").trim().charAt(0).toUpperCase()}</span>
                      <div>
                        <strong>{tl(entry.name || tx("auto.unnamedSupplier_f697"))}</strong>
                        {entry.contact && (
                          <span className="idp-contact">
                            <Phone size={12} /> {tl(entry.contact)}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {item.description && (
            <div className="idp-desc">
              <span className="idp-label">
                <FileText size={14} /> {tx("auto.description_55f8")}
              </span>
              <p>{tl(item.description)}</p>
            </div>
          )}
        </Section>

        {/* Stock Information */}
        <Section icon={<Boxes size={16} />} title={tx("auto.stockInformation_ae08")}>
          <div className="idp-stats">
            <div className="idp-stat">
              <span className="idp-stat-icon"><Boxes size={16} /></span>
              <strong className={`idp-stat-value ${status.cls}`}>{tl(qty)}</strong>
              <span className="idp-stat-label">{tx("auto.currentStock_3609")}</span>
              <span className="idp-stat-note">{tl(item.unit)}</span>
            </div>
            <div className="idp-stat">
              <span className="idp-stat-icon warn"><RotateCcw size={16} /></span>
              <strong className="idp-stat-value">{tl(reorder ?? 0)}</strong>
              <span className="idp-stat-label">{tx("auto.reorderPoint_4f32")}</span>
              <span className="idp-stat-note">{tl(item.unit)}</span>
            </div>
            <div className="idp-stat">
              <span className="idp-stat-icon accent"><Wallet size={16} /></span>
              <strong className="idp-stat-value accent">{tl(money(totalValue))}</strong>
              <span className="idp-stat-label">{tx("auto.totalValue_4949")}</span>
              <span className="idp-stat-note">
                {tl(qty)} × {tl(money(unitPrice))}
              </span>
            </div>
          </div>
        </Section>

        {/* Timeline */}
        <Section icon={<Calendar size={16} />} title={tx("auto.timeline_0185")}>
          <div className="idp-timeline">
            <div className="idp-tl-item">
              <span className="idp-dot muted" />
              <span className="idp-label">{tx("auto.created_accf")}</span>
              <span className="idp-value">{tl(formatDate(item.createdAt))}</span>
            </div>
            <div className="idp-tl-line" />
            <div className="idp-tl-item">
              <span className="idp-dot" />
              <span className="idp-label">{tx("auto.lastUpdated_66f3")}</span>
              <span className="idp-value">{tl(formatDate(item.updatedAt))}</span>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
};

export default InventoryDetailsPanel;
