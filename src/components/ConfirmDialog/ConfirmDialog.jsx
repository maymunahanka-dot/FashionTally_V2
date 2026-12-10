import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, X } from "lucide-react";
import { tl } from "../../i18n";
import "./ConfirmDialog.css";

/**
 * A yes / no popup, e.g. before deleting.
 * danger = red confirm button. busy = shows a spinner text and blocks closing.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  children,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && !busy && onCancel?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return createPortal(
    <div className="cfd-overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel?.()}>
      <div className="cfd" role="alertdialog" aria-modal="true" aria-label={title}>
        <button type="button" className="cfd-close" onClick={onCancel} disabled={busy} aria-label={tl("Close")}>
          <X size={18} />
        </button>
        <div className={`cfd-icon ${danger ? "danger" : ""}`}>
          <AlertTriangle size={24} />
        </div>
        <h2>{title}</h2>
        {message && <p className="cfd-msg">{message}</p>}
        {children}
        <div className="cfd-foot">
          <button type="button" className="cfd-btn" onClick={onCancel} disabled={busy}>
            {tl(cancelLabel)}
          </button>
          <button type="button" className={`cfd-btn ${danger ? "danger" : "primary"}`} onClick={onConfirm} disabled={busy}>
            {busy ? tl("Please wait…") : tl(confirmLabel)}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
