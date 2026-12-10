import { useEffect, useState } from "react";
import { QrCode } from "lucide-react";
import { barcodeOk, codeSvg } from "../../utils/itemCodes";
import { tl } from "../../i18n";
import "./ItemCodeImage.css";

/**
 * Shows a code as a scannable picture, with a switch between QR code and barcode.
 * `type` / `onTypeChange` are optional (it keeps its own choice when not given).
 */
export default function ItemCodeImage({ code, type: typeProp, onTypeChange, showText = true }) {
  const [ownType, setOwnType] = useState("qr");
  const type = typeProp || ownType;
  const setType = (t) => (onTypeChange ? onTypeChange(t) : setOwnType(t));

  const value = String(code || "").trim();
  const canBarcode = barcodeOk(value);
  const shown = type === "barcode" && !canBarcode ? "qr" : type;

  const [svg, setSvg] = useState({ key: "", html: "" });
  const key = `${shown}:${value}`;
  useEffect(() => {
    let alive = true;
    if (!value) return;
    codeSvg(value, shown)
      .then((html) => alive && setSvg({ key: `${shown}:${value}`, html }))
      .catch(() => alive && setSvg({ key: `${shown}:${value}`, html: "" }));
    return () => {
      alive = false;
    };
  }, [value, shown]);

  if (!value) return null;

  return (
    <div className="ftcode">
      <div className="ftcode-switch" role="tablist">
        <button type="button" className={shown === "qr" ? "on" : ""} onClick={() => setType("qr")}>
          <QrCode size={14} /> {tl("QR code")}
        </button>
        <button
          type="button"
          className={shown === "barcode" ? "on" : ""}
          onClick={() => setType("barcode")}
          disabled={!canBarcode}
          title={canBarcode ? "" : tl("This code has special characters, so it can only be a QR code.")}
        >
          <span className="ftcode-bars" /> {tl("Barcode")}
        </button>
      </div>
      <div className={`ftcode-img ${shown}`}>
        {svg.key === key && svg.html ? (
          <div className="ftcode-svg" dangerouslySetInnerHTML={{ __html: svg.html }} />
        ) : (
          <div className="ftcode-svg ftcode-loading" />
        )}
        {showText && <div className="ftcode-text">{value}</div>}
      </div>
    </div>
  );
}
