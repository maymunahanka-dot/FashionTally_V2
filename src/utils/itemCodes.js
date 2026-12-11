/**
 * Stock item codes: QR codes and barcodes for inventory items.
 * The code is stored in the item's "barcode" field (separate from the SKU).
 * No AI and no cost: codes are drawn in the browser.
 */
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";

/** A new short code for an item that has none, e.g. "FT7K2M9QX4" (works as QR and barcode) */
export const newItemCode = () => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, easy to read
  let out = "FT";
  const rnd = crypto.getRandomValues(new Uint32Array(8));
  for (let i = 0; i < 8; i++) out += abc[rnd[i] % abc.length];
  return out;
};

export const normalizeCode = (v) => String(v ?? "").trim();
export const sameCode = (a, b) => normalizeCode(a).toLowerCase() === normalizeCode(b).toLowerCase() && normalizeCode(a) !== "";

/** Label layouts. Sizes in millimetres. */
export const LABEL_LAYOUTS = {
  a4_24: { name: "A4 sheet — 24 labels (70 × 37 mm)", page: "A4", w: 70, h: 37, cols: 3, rows: 8, sheet: true },
  a4_40: { name: "A4 sheet — 40 labels (52.5 × 29.7 mm)", page: "A4", w: 52.5, h: 29.7, cols: 4, rows: 10, sheet: true },
  roll_50x25: { name: "Label printer — 50 × 25 mm", page: "50mm 25mm", w: 50, h: 25, sheet: false },
  roll_40x30: { name: "Label printer — 40 × 30 mm", page: "40mm 30mm", w: 40, h: 30, sheet: false },
};

/** Barcodes need plain characters; QR codes take anything */
export const barcodeOk = (code) => /^[\x20-\x7E]{1,40}$/.test(normalizeCode(code));

/** SVG markup for one code */
export async function codeSvg(code, type) {
  const value = normalizeCode(code);
  if (type === "barcode") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    JsBarcode(svg, value, { format: "CODE128", displayValue: false, margin: 0, height: 60, width: 2 });
    svg.setAttribute("preserveAspectRatio", "none");
    return svg.outerHTML;
  }
  return QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
}

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const formatNaira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

const r2 = (n) => Math.round(n * 100) / 100;

/** One label's inner HTML */
async function labelHtml(item, { type, showPrice, showName, showSku, showCode = true, logo = "" }) {
  const svg = await codeSvg(item.barcode, type);
  const logoImg = logo ? `<img class="logo" alt="" src="${esc(logo)}">` : "";
  const qr = type !== "barcode";
  return `
    <div class="lbl ${type}">
      ${qr ? "" : logoImg}
      <div class="code">${svg}</div>
      <div class="txt">
        ${qr ? logoImg : ""}
        ${showName ? `<div class="nm">${esc(item.name)}</div>` : ""}
        ${showCode ? `<div class="cd">${esc(item.barcode)}</div>` : ""}
        ${showSku && item.sku ? `<div class="cd">SKU ${esc(item.sku)}</div>` : ""}
        ${showPrice ? `<div class="pr">${esc(formatNaira(item.price))}</div>` : ""}
      </div>
    </div>`;
}

/**
 * Builds the printable page. `entries` = [{ item, copies }]
 */
export async function buildLabelsDocument(entries, { layout = "a4_24", type = "qr", showPrice = true, showName = true, showSku = false, showCode = true, logo = "" } = {}) {
  const L = LABEL_LAYOUTS[layout] || LABEL_LAYOUTS.a4_24;
  const labels = [];
  for (const { item, copies } of entries) {
    const html = await labelHtml(item, { type, showPrice, showName, showSku, showCode, logo });
    for (let i = 0; i < Math.max(1, Number(copies) || 1); i++) labels.push(html);
  }

  const qr = type !== "barcode";
  const css = `
    @page { size: ${L.page}; margin: ${L.sheet ? "10mm 5mm" : "0"}; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; }
    .sheet { display: grid; grid-template-columns: repeat(${L.cols || 1}, ${L.w}mm); grid-auto-rows: ${L.h}mm; }
    .lbl { width: ${L.w}mm; height: ${L.h}mm; overflow: hidden; padding: 1.5mm 2mm;
      display: flex; ${qr ? "flex-direction: row; align-items: center; gap: 2mm;" : "flex-direction: column; justify-content: center; gap: 0.8mm;"}
      ${L.sheet ? "" : "page-break-after: always; break-after: page;"} }
    .lbl:last-child { page-break-after: auto; break-after: auto; }
    .code { flex: 0 0 auto; ${qr ? `width: ${Math.min(L.h - 3, L.w * 0.45)}mm; height: ${Math.min(L.h - 3, L.w * 0.45)}mm;` : `width: 100%; height: ${L.h * 0.42}mm;`} }
    ${logo && !qr ? ".code { flex-shrink: 1; min-height: 6mm; }" : ""}
    .logo { display: block; width: 100%; height: ${r2(L.h * (qr ? 0.26 : 0.22))}mm; object-fit: contain;
      ${qr ? "object-position: left center; margin-bottom: 0.8mm;" : "flex: 0 1 auto; min-height: 0;"} }
    .code svg { width: 100%; height: 100%; display: block; }
    .txt { min-width: 0; flex: 1; ${qr ? "" : "text-align: center;"} line-height: 1.15; }
    .nm { font-size: ${L.h < 28 ? 7 : 8.5}pt; font-weight: bold; overflow: hidden; display: -webkit-box; -webkit-line-clamp: ${qr ? 2 : 1}; -webkit-box-orient: vertical; }
    .cd { font-size: ${L.h < 28 ? 6 : 7}pt; letter-spacing: 0.3px; font-family: "Courier New", monospace; }
    .pr { font-size: ${L.h < 28 ? 8 : 10}pt; font-weight: bold; margin-top: 0.4mm; }
  `;
  const body = L.sheet ? `<div class="sheet">${labels.join("")}</div>` : labels.join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>FashionTally labels</title><style>${css}</style></head><body>${body}</body></html>`;
}

/** Opens the browser print screen (normal printer, USB label printer, or Save as PDF) */
export async function printLabels(entries, options) {
  const html = await buildLabelsDocument(entries, options);
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(html);
  doc.close();
  await new Promise((r) => setTimeout(r, 300));
  await Promise.all([...doc.images].map((im) => im.decode().catch(() => {}))); // the logo
  frame.contentWindow.focus();
  frame.contentWindow.print();
  setTimeout(() => frame.remove(), 60000);
}

/**
 * One label as a PNG picture — to send to a label printer's own app (Niimbot, Xprinter…).
 * Drawn at 8 px per mm (about 200 dpi).
 */
export async function labelPng(item, { layout = "roll_50x25", type = "qr", showPrice = true, showName = true, showSku = false, showCode = true, logo = "" } = {}) {
  const L = LABEL_LAYOUTS[layout] || LABEL_LAYOUTS.roll_50x25;
  const px = 8;
  const W = Math.round(L.w * px);
  const H = Math.round(L.h * px);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#000";
  const pad = 2 * px;

  const codeCanvas = document.createElement("canvas");
  if (type === "barcode") {
    JsBarcode(codeCanvas, normalizeCode(item.barcode), { format: "CODE128", displayValue: false, margin: 0, height: 80, width: 2 });
  } else {
    await QRCode.toCanvas(codeCanvas, normalizeCode(item.barcode), { margin: 0, width: 400, errorCorrectionLevel: "M" });
  }

  // a full barcode label (four lines) writes a little smaller, so everything fits under the bars
  const tight = type === "barcode" && showName && showCode && showPrice && showSku && item.sku ? 0.85 : 1;
  const lines = [];
  if (showName) lines.push({ t: item.name || "", f: `bold ${Math.round(tight * H * 0.13)}px Arial` });
  if (showCode) lines.push({ t: normalizeCode(item.barcode), f: `${Math.round(tight * H * 0.1)}px "Courier New", monospace` });
  if (showSku && item.sku) lines.push({ t: `SKU ${item.sku}`, f: `${Math.round(tight * H * 0.1)}px Arial` });
  if (showPrice) lines.push({ t: formatNaira(item.price), f: `bold ${Math.round(tight * H * 0.15)}px Arial` });

  const fit = (text, font, maxW) => {
    g.font = font;
    let s = text;
    while (s.length > 1 && g.measureText(s).width > maxW) s = s.slice(0, -2);
    return s === text ? s : `${s}…`;
  };

  let logoPic = null;
  if (logo) {
    logoPic = new Image();
    logoPic.src = logo;
    await logoPic.decode().catch(() => (logoPic = null));
  }
  const gap = 0.8 * px;
  /** the logo inside a box, keeping its shape */
  const drawLogo = (x, y, w, h, centered) => {
    const iw = logoPic.naturalWidth || 400;
    const ih = logoPic.naturalHeight || 400;
    const k = Math.min(w / iw, h / ih);
    g.drawImage(logoPic, centered ? x + (w - iw * k) / 2 : x, y + (h - ih * k) / 2, iw * k, ih * k);
  };

  if (type === "barcode") {
    const edge = 1.5 * px;
    const textH = H * (0.15 * tight * lines.length + 0.01);
    // the bars keep at least 6 mm (5 when full) so they scan well; the logo gets what is left
    const minBars = (tight < 1 ? 5 : 6) * px;
    const logoH = logoPic ? Math.min(H * 0.22, H - edge * 2 - textH - minBars - gap) : 0;
    const hasLogo = logoH >= 2.5 * px;
    const codeTop = hasLogo ? edge + logoH + gap : edge;
    const codeH = Math.max(minBars, Math.min(H * 0.45, H - codeTop - textH - edge));
    if (hasLogo) drawLogo(pad, edge, W - pad * 2, logoH, true);
    g.drawImage(codeCanvas, pad, codeTop, W - pad * 2, codeH);
    let y = codeTop + codeH + H * 0.13 * tight;
    g.textAlign = "center";
    for (const l of lines) {
      g.fillText(fit(l.t, l.f, W - pad * 2), W / 2, y);
      y += H * 0.15 * tight;
    }
  } else {
    const size = Math.min(H - pad * 2, W * 0.45);
    g.drawImage(codeCanvas, pad, (H - size) / 2, size, size);
    const x = pad * 2 + size;
    const maxW = W - x - pad;
    let y = H / 2 - ((lines.length - 1) * H * 0.17) / 2 + H * 0.05;
    const logoH = logoPic ? Math.min(H * 0.26, H - 3 * px - lines.length * H * 0.17 - gap) : 0;
    if (logoH >= 2.5 * px) {
      y += (logoH + gap) / 2;
      const logoTop = lines.length ? y - H * 0.12 - gap - logoH : (H - logoH) / 2;
      drawLogo(x, logoTop, maxW, logoH, false);
    }
    g.textAlign = "left";
    for (const l of lines) {
      g.fillText(fit(l.t, l.f, maxW), x, y);
      y += H * 0.17;
    }
  }
  return cv.toDataURL("image/png");
}

export async function downloadLabelPng(item, options) {
  const url = await labelPng(item, options);
  const a = document.createElement("a");
  a.href = url;
  a.download = `label-${normalizeCode(item.barcode).replace(/[^\w-]+/g, "_") || "item"}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/* ───────── Download many labels: one PDF or one picture ───────── */

/** Every label to make, copies included, cached so each item is drawn once */
async function labelImages(entries, options) {
  const cache = new Map();
  const out = [];
  for (const { item, copies } of entries) {
    const key = normalizeCode(item.barcode) + "|" + (item.name || "") + "|" + (item.price ?? "") + "|" + (item.sku || "");
    if (!cache.has(key)) cache.set(key, await labelPng(item, options));
    for (let i = 0; i < Math.max(1, Number(copies) || 1); i++) out.push(cache.get(key));
  }
  return out;
}

const fileStamp = () => new Date().toISOString().slice(0, 10);

function saveUrl(url, name) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * All labels in ONE PDF.
 * A4 sheets: labels placed on the sheet grid, as many pages as needed.
 * Label printer sizes: one label per page, page = label size.
 */
export async function downloadLabelsPdf(entries, options = {}) {
  const L = LABEL_LAYOUTS[options.layout] || LABEL_LAYOUTS.a4_24;
  const imgs = await labelImages(entries, options);
  if (!imgs.length) return 0;
  const { default: jsPDF } = await import("jspdf");

  let doc;
  if (L.sheet) {
    doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const perPage = L.cols * L.rows;
    const left = Math.max(0, (210 - L.cols * L.w) / 2);
    const top = Math.max(0, (297 - L.rows * L.h) / 2);
    imgs.forEach((src, i) => {
      if (i > 0 && i % perPage === 0) doc.addPage("a4", "portrait");
      const n = i % perPage;
      const x = left + (n % L.cols) * L.w;
      const y = top + Math.floor(n / L.cols) * L.h;
      doc.addImage(src, "PNG", x, y, L.w, L.h, undefined, "FAST");
    });
  } else {
    const orient = L.w >= L.h ? "landscape" : "portrait";
    doc = new jsPDF({ unit: "mm", format: [L.w, L.h], orientation: orient });
    imgs.forEach((src, i) => {
      if (i > 0) doc.addPage([L.w, L.h], orient);
      doc.addImage(src, "PNG", 0, 0, L.w, L.h, undefined, "FAST");
    });
  }
  doc.save(`fashiontally-labels-${fileStamp()}.pdf`);
  return imgs.length;
}

/**
 * All labels in ONE picture (PNG), laid out in a grid with cut lines.
 */
export async function downloadLabelsImage(entries, options = {}) {
  const L = LABEL_LAYOUTS[options.layout] || LABEL_LAYOUTS.a4_24;
  const imgs = await labelImages(entries, options);
  if (!imgs.length) return 0;
  const els = await Promise.all(
    imgs.map((src) => new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    }))
  );
  const cols = Math.min(els.length, L.cols || 4);
  const rows = Math.ceil(els.length / cols);
  const gap = 12;
  let w = els[0].width;
  let h = els[0].height;
  // keep the picture within browser canvas limits
  const maxSide = 16000;
  const s = Math.min(1, maxSide / (cols * (w + gap) + gap), maxSide / (rows * (h + gap) + gap));
  w = Math.floor(w * s);
  h = Math.floor(h * s);
  const g2 = Math.max(4, Math.round(gap * s));
  const cv = document.createElement("canvas");
  cv.width = cols * (w + g2) + g2;
  cv.height = rows * (h + g2) + g2;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = "#bbb";
  g.setLineDash([6, 4]);
  els.forEach((im, i) => {
    const x = g2 + (i % cols) * (w + g2);
    const y = g2 + Math.floor(i / cols) * (h + g2);
    g.drawImage(im, x, y, w, h);
    g.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  });
  const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
  const url = URL.createObjectURL(blob);
  saveUrl(url, `fashiontally-labels-${fileStamp()}.png`);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return els.length;
}

/**
 * Give a stock item a new code and save it. Tries again with a fresh code
 * if that code is already used by another item. Returns the saved code.
 */
export async function saveNewItemCode(id) {
  if (!id) throw new Error("Item has no id");
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newItemCode();
    const body = new FormData();
    body.append("data", JSON.stringify({ barcode: code }));
    const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/inventory/edit/${id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${localStorage.getItem("authToken")}` },
      body,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) return normalizeCode(data.data?.barcode) || code;
    if (res.status === 409 || data.code === "CODE_TAKEN") continue; // clash: try another code
    throw new Error(data.error || data.message || "Could not save the code");
  }
  throw new Error("Could not make a free code. Try again.");
}
