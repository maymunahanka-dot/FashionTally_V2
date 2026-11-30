import { Download, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { sharePdfFile } from "../../utils/pdfExport";
import "./PdfReadyBar.css";

/** iPhone: the PDF is ready; tapping here is allowed to open the Share sheet. */
export default function PdfReadyBar({ pdf, onClose, floating = false }) {
  const { t: tx } = useTranslation();
  if (!pdf) return null;

  const share = async () => {
    if (!(await sharePdfFile(pdf.file))) window.open(pdf.url, "_blank");
  };

  return (
    <div className={`pdf_ready_bar${floating ? " is-floating" : ""}`} role="status">
      <span className="pdf_ready_text">{tx("auto.pdfReady_iv01")}</span>
      <button type="button" className="pdf_ready_btn" onClick={share}>
        <Download size={16} />
        {tx("auto.saveOrSharePdf_iv02")}
      </button>
      <a href={pdf.url} target="_blank" rel="noopener noreferrer" download={pdf.name}>
        {tx("auto.openPdf_iv03")}
      </a>
      {onClose && (
        <button type="button" className="pdf_ready_close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
