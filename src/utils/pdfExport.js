/**
 * Saving PDFs made in the browser (invoices) so they also work on iPhone.
 *
 * - Safari on iPhone can't draw images over ~16.7 million pixels (bigger ones come out blank),
 *   so the picture of the invoice is kept under that, and never sharper than 2x.
 * - Safari on iPhone ignores downloads that don't start right at a tap, so there the PDF is
 *   offered through the Share sheet (Save to Files, WhatsApp, Mail...). If Safari blocks that
 *   too, the caller shows a "Save / share PDF" button for the user to tap.
 */

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const MAX_CANVAS_PIXELS = 15000000;

/** html2canvas scale for an element, safe for iPhone */
export const captureScale = (el) => {
  const area = Math.max(1, (el?.offsetWidth || 1000) * (el?.offsetHeight || 1400));
  return Math.max(0.5, Math.min(2, Math.sqrt(MAX_CANVAS_PIXELS / area)));
};

/** Opens the Share sheet with the PDF. true = shared (or the user closed the sheet). */
export const sharePdfFile = async (file) => {
  if (!(navigator.canShare && navigator.canShare({ files: [file] }))) return false;
  try {
    await navigator.share({ files: [file], title: file.name });
    return true;
  } catch (error) {
    if (error?.name === "AbortError") return true; // closed the share sheet
    return false;
  }
};

/**
 * Saves a jsPDF document. Returns null when done, or { file, url, name } when the user
 * must tap a button to save it (iPhone, when Safari blocked the Share sheet).
 */
export const savePdf = async (pdf, fileName) => {
  if (!isIOS()) {
    pdf.save(fileName);
    return null;
  }
  const blob = pdf.output("blob");
  const file = new File([blob], fileName, { type: "application/pdf" });
  if (await sharePdfFile(file)) return null;
  return { file, url: URL.createObjectURL(blob), name: fileName };
};
