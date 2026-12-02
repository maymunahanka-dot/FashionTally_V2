/**
 * Reads CSV and Excel (.xlsx) files in the browser, with no extra library.
 *
 * - CSV: comma, semicolon or tab separated, quotes supported.
 * - .xlsx: an Excel file is a zip of XML files; the browser unzips it with
 *   DecompressionStream("deflate-raw") and the sheets are read with DOMParser.
 * - Old .xls (Excel 97-2003) is not supported: save it as .xlsx or CSV in Excel.
 *
 * Returns { sheets: [{ name, rows: string[][] }] } — every cell as text.
 */

const MAX_ROWS = 5000;

/* ---------------- CSV ---------------- */

const detectDelimiter = (text) => {
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ",";
};

export const parseCsv = (text) => {
  const src = text.replace(/^\uFEFF/, "");
  const delim = detectDelimiter(src);
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (rows.length > MAX_ROWS) break;
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
};

/* ---------------- ZIP (for .xlsx) ---------------- */

const readZipEntries = (buf) => {
  const view = new DataView(buf);
  // End of central directory record is in the last 64 KB
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("This file is not a valid Excel (.xlsx) file.");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const entries = {};
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(buf, p + 46, nameLen));
    entries[name] = { method, compSize, localOffset };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
};

const readZipFile = async (buf, entry) => {
  const view = new DataView(buf);
  const lh = entry.localOffset;
  const nameLen = view.getUint16(lh + 26, true);
  const extraLen = view.getUint16(lh + 28, true);
  const data = new Uint8Array(buf, lh + 30 + nameLen + extraLen, entry.compSize);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error("Unsupported Excel compression.");
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser can't open Excel files. Update it, or save the file as CSV.");
  }
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(stream).text();
};

/* ---------------- XLSX ---------------- */

const xml = (text) => new DOMParser().parseFromString(text, "application/xml");
const byTag = (node, tag) => Array.from(node.getElementsByTagNameNS("*", tag));

const colIndex = (ref) => {
  const letters = String(ref || "").replace(/[0-9]/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

const readXlsx = async (buf) => {
  const entries = readZipEntries(buf);
  const get = async (name) => (entries[name] ? readZipFile(buf, entries[name]) : null);

  const sharedXml = await get("xl/sharedStrings.xml");
  const shared = sharedXml
    ? byTag(xml(sharedXml), "si").map((si) => byTag(si, "t").map((t) => t.textContent).join(""))
    : [];

  const wb = xml((await get("xl/workbook.xml")) || "<workbook/>");
  const rels = xml((await get("xl/_rels/workbook.xml.rels")) || "<Relationships/>");
  const relTarget = {};
  byTag(rels, "Relationship").forEach((r) => {
    relTarget[r.getAttribute("Id")] = r.getAttribute("Target");
  });

  const sheets = [];
  for (const s of byTag(wb, "sheet")) {
    const rid =
      s.getAttribute("r:id") ||
      s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    let target = relTarget[rid] || "";
    target = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
    const sheetXml = await get(target);
    if (!sheetXml) continue;
    const rows = [];
    for (const r of byTag(xml(sheetXml), "row")) {
      const out = [];
      for (const c of byTag(r, "c")) {
        const t = c.getAttribute("t");
        const v = byTag(c, "v")[0]?.textContent ?? "";
        let value = v;
        if (t === "s") value = shared[Number(v)] ?? "";
        else if (t === "inlineStr") value = byTag(c, "t").map((x) => x.textContent).join("");
        else if (t === "b") value = v === "1" ? "TRUE" : "FALSE";
        out[colIndex(c.getAttribute("r")) >= 0 ? colIndex(c.getAttribute("r")) : out.length] = value;
      }
      rows.push(Array.from(out, (x) => (x == null ? "" : String(x))));
      if (rows.length > MAX_ROWS) break;
    }
    sheets.push({ name: s.getAttribute("name") || `Sheet ${sheets.length + 1}`, rows });
  }
  return sheets;
};

/* ---------------- entry point ---------------- */

export async function readSpreadsheet(file) {
  const name = String(file?.name || "").toLowerCase();
  if (name.endsWith(".xls")) {
    throw new Error("Old Excel files (.xls) can't be read. In Excel, choose File → Save As → .xlsx or CSV, then try again.");
  }
  if (name.endsWith(".xlsx")) {
    const sheets = await readXlsx(await file.arrayBuffer());
    if (!sheets.length) throw new Error("No sheets found in this Excel file.");
    return { sheets };
  }
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv") {
    return { sheets: [{ name: "CSV", rows: parseCsv(await file.text()) }] };
  }
  throw new Error("Choose a CSV or Excel (.xlsx) file.");
}

/** Drops empty rows; the first non-empty row is the header row */
export const tableFromRows = (rows) => {
  const clean = rows.filter((r) => r.some((c) => String(c ?? "").trim() !== ""));
  const header = (clean[0] || []).map((h) => String(h ?? "").trim());
  const width = Math.max(header.length, ...clean.map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => header[i] || `Column ${i + 1}`);
  return { headers, rows: clean.slice(1).map((r) => headers.map((_, i) => String(r[i] ?? "").trim())) };
};
