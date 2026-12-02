/**
 * What can be imported (clients, inventory, orders, invoices): the fields, how file
 * headings are matched to them, how each row is checked, and how a record is saved.
 * Records are saved through the same backend routes as the "Add" forms, so the same
 * rules apply (free-plan limits, team permissions, duplicate phone check for clients).
 */

const API = () => import.meta.env.VITE_BACKEND_URL;

/* ---------------- value helpers ---------------- */

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

export const toNumber = (v) => {
  const s = String(v ?? "").replace(/[^0-9.,-]/g, "").replace(/,/g, "");
  if (s === "" || s === "-" || s === ".") return NaN;
  return Number(s);
};

const digits = (v) => String(v ?? "").replace(/\D/g, "");
const cleanPhone = (v) => String(v ?? "").trim().replace(/[\s()-]/g, "");
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

/** "2026-12-05", "05/12/2026" (day first), "5 Dec 2026", Excel date numbers → "2026-12-05"; "" if unreadable */
export const toDate = (v) => {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const serial = Number(s);
    if (serial > 20000 && serial < 80000) {
      const d = new Date(Math.round((serial - 25569) * 86400000));
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    }
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let [, a, b, y] = m;
    if (y.length === 2) y = `20${y}`;
    // Day first (Nigeria/UK); if the first number can't be a day-of-month swap is not needed,
    // but if the second is > 12 the file is month-first
    let day = Number(a);
    let month = Number(b);
    if (month > 12 && day <= 12) [day, month] = [month, day];
    if (month < 1 || month > 12 || day < 1 || day > 31) return "";
    return `${y}-${pad(month)}-${pad(day)}`;
  }
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[2].slice(0, 3).toLowerCase()])}-${pad(m[1])}`;
  m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[1].slice(0, 3).toLowerCase()])}-${pad(m[2])}`;
  const d = new Date(s);
  return isNaN(d) ? "" : ymd(d);
};

/** Reads one value by field type; returns { value, error } */
const readValue = (field, raw) => {
  const s = String(raw ?? "").trim();
  if (!s) return { value: field.type === "number" || field.type === "money" ? null : "" };
  switch (field.type) {
    case "number":
    case "money": {
      const n = toNumber(s);
      if (!Number.isFinite(n) || n < 0) return { value: null, error: `${field.label} must be a number` };
      return { value: n };
    }
    case "date": {
      const d = toDate(s);
      return d ? { value: d } : { value: "", error: `${field.label} isn't a date I can read (use 2026-12-05 or 05/12/2026)` };
    }
    case "email":
      return isEmail(s) ? { value: s.toLowerCase() } : { value: "", error: `${field.label} isn't a valid email` };
    case "phone":
      return digits(s).length >= 6 ? { value: cleanPhone(s) } : { value: "", error: `${field.label} is too short` };
    default:
      return { value: s };
  }
};

/** Builds one record from a file row using the column mapping; returns { values, errors } */
export const mapRow = (type, row, mapping) => {
  const values = {};
  const errors = [];
  for (const f of type.fields) {
    const col = mapping[f.key];
    const raw = col == null || col === "" ? "" : row[col];
    const { value, error } = readValue(f, raw);
    values[f.key] = value;
    if (error) errors.push(error);
    else if (f.required && (value === "" || value == null)) errors.push(`${f.label} is required`);
  }
  return { values, errors };
};

/** Guesses which file column goes with each field (by the heading text) */
export const autoMap = (type, headers, saved = {}) => {
  const mapping = {};
  const used = new Set();
  const headerKeys = headers.map(norm);
  // 1) a mapping saved from the last import with the same headings
  for (const f of type.fields) {
    const savedHeader = saved[f.key];
    const i = savedHeader != null ? headers.indexOf(savedHeader) : -1;
    if (i >= 0 && !used.has(i)) {
      mapping[f.key] = i;
      used.add(i);
    }
  }
  // 2) exact matches with the label or a known alias, then 3) partial matches
  for (const pass of ["exact", "partial"]) {
    for (const f of type.fields) {
      if (mapping[f.key] != null) continue;
      const names = [f.label, f.key, ...(f.aliases || [])].map(norm).filter(Boolean);
      const i = headerKeys.findIndex((h, idx) => {
        if (used.has(idx) || !h) return false;
        // Partial: the heading must contain a known name ("Client Phone No" → phone), never the
        // other way round ("Count" must not match "discount", "Bill #" must not match "billto")
        return pass === "exact" ? names.includes(h) : names.some((n) => n.length >= 4 && h.includes(n));
      });
      if (i >= 0) {
        mapping[f.key] = i;
        used.add(i);
      }
    }
  }
  return mapping;
};

const post = async (path, body, token) => {
  const res = await fetch(`${API()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || data.message || `Failed (${res.status})`);
  return data.data;
};

const findClient = (clients, { phone, email }) => {
  const p = digits(phone);
  const e = String(email || "").toLowerCase();
  return (
    (p.length >= 6 && clients.find((c) => digits(c.phone) === p)) ||
    (e && clients.find((c) => String(c.email || "").toLowerCase() === e)) ||
    null
  );
};

/* ---------------- the four types ---------------- */

const MEASUREMENTS = [
  ["neck", "Neck"],
  ["chest", "Chest / Bust", ["bust"]],
  ["waist", "Waist"],
  ["hips", "Hips", ["hip"]],
  ["shoulder", "Shoulder"],
  ["sleeveLength", "Sleeve length", ["sleeve"]],
  ["shirtLength", "Shirt / top length", ["toplength", "blouselength"]],
  ["trouserLength", "Trouser length", ["trouser", "pantlength"]],
  ["inseam", "Inseam"],
  ["thigh", "Thigh"],
];

const clients = {
  key: "clients",
  title: "Clients",
  singular: "client",
  fields: [
    { key: "name", label: "Name", required: true, aliases: ["fullname", "clientname", "customer", "customername", "client"] },
    { key: "phone", label: "Phone", required: true, type: "phone", aliases: ["phonenumber", "mobile", "tel", "telephone", "whatsapp", "phoneno", "contact"] },
    { key: "email", label: "Email", type: "email", aliases: ["emailaddress", "mail"] },
    { key: "address", label: "Address", aliases: ["location", "homeaddress"] },
    { key: "status", label: "Status (Active / Inactive)", aliases: ["status"] },
    { key: "notes", label: "Notes", aliases: ["note", "comments", "remark", "remarks"] },
    ...MEASUREMENTS.map(([key, label, aliases]) => ({ key: `m_${key}`, label: `${label} (measurement)`, type: "number", aliases: [key, ...(aliases || [])] })),
  ],
  template: [
    ["Name", "Phone", "Email", "Address", "Status", "Notes", "Chest", "Waist", "Hips"],
    ["Ada Okafor", "08012345678", "ada@example.com", "12 Allen Ave, Lagos", "Active", "Prefers loose fit", "36", "30", "40"],
  ],
  duplicateOf: (values, ctx) => {
    const p = digits(values.phone);
    return p ? ctx.existing.find((c) => digits(c.phone) === p) : null;
  },
  duplicateLabel: "same phone number",
  save: async (values, ctx) => {
    const measurements = {};
    MEASUREMENTS.forEach(([k]) => {
      const v = values[`m_${k}`];
      if (v != null && v !== "") measurements[k] = String(v);
    });
    const status = /inactive/i.test(values.status) ? "Inactive" : "Active";
    return post(
      "/api/client/create",
      {
        name: values.name,
        email: values.email || "",
        phone: cleanPhone(values.phone).replace(/[+]/g, ""),
        address: values.address || "",
        status,
        notes: values.notes || "",
        ...(Object.keys(measurements).length ? { measurements } : {}),
      },
      ctx.token
    );
  },
};

const UNITS = ["yards", "meters", "pieces", "rolls", "spools", "sets"];
const unitOf = (v) => {
  const s = norm(v);
  if (!s) return "pieces";
  if (/^(yd|yds|yard)/.test(s)) return "yards";
  if (/^(m|mtr|metre|meter)/.test(s)) return "meters";
  if (/^(pc|pcs|piece|unit|each)/.test(s)) return "pieces";
  return UNITS.find((u) => u.startsWith(s.slice(0, 3))) || "pieces";
};

const inventory = {
  key: "inventory",
  title: "Inventory",
  singular: "item",
  fields: [
    { key: "name", label: "Item name", required: true, aliases: ["name", "item", "product", "productname", "itemname"] },
    { key: "sku", label: "SKU", required: true, aliases: ["code", "itemcode", "productcode", "sku"] },
    { key: "category", label: "Category", required: true, aliases: ["type", "group"] },
    { key: "quantity", label: "Quantity", required: true, type: "number", aliases: ["qty", "stock", "instock", "quantityinstock"] },
    { key: "price", label: "Price per unit", required: true, type: "money", aliases: ["price", "unitprice", "cost", "sellingprice", "amount", "rate"] },
    { key: "unit", label: "Unit (yards, meters, pieces…)", aliases: ["unit", "uom", "measure"] },
    { key: "reorderPoint", label: "Re-order point", type: "number", aliases: ["reorder", "minstock", "minimumstock", "reorderlevel"] },
    { key: "subcategory", label: "Subcategory", aliases: ["subcategory", "subtype"] },
    { key: "supplierName", label: "Supplier", aliases: ["supplier", "vendor", "suppliername"] },
    { key: "supplierContact", label: "Supplier contact", aliases: ["suppliercontact", "supplierphone", "vendorphone"] },
    { key: "color", label: "Color", aliases: ["colour"] },
    { key: "description", label: "Description", aliases: ["notes", "details"] },
  ],
  template: [
    ["Item name", "SKU", "Category", "Quantity", "Unit", "Price per unit", "Re-order point", "Supplier", "Color"],
    ["Ankara Print Fabric", "ANK001", "Fabric", "40", "yards", "3500", "10", "Lagos Textiles", "Multi-color"],
  ],
  duplicateOf: (values, ctx) => {
    const s = norm(values.sku);
    return s ? ctx.existing.find((i) => norm(i.sku || i.code) === s) : null;
  },
  duplicateLabel: "same SKU",
  save: async (values, ctx) => {
    const qty = Number(values.quantity) || 0;
    const reorder = Number(values.reorderPoint) || 0;
    const supplier = values.supplierName || "";
    return post(
      "/api/inventory/create",
      {
        name: values.name,
        sku: values.sku,
        category: values.category,
        subcategory: values.subcategory || "",
        suppliers: supplier || values.supplierContact ? [{ name: supplier, contact: values.supplierContact || "" }] : [],
        supplierName: supplier,
        quantity: qty,
        unit: unitOf(values.unit),
        price: ctx.toNaira(values.price),
        reorderPoint: reorder,
        status: qty <= 0 ? "Out of Stock" : qty <= reorder ? "Low Stock" : "In Stock",
        color: values.color || "",
        description: values.description || "",
        imageUrl: "",
      },
      ctx.token
    );
  },
};

const ORDER_TYPES = {
  weddinggown: "Dresses",
  eveningdress: "Dresses",
  dress: "Dresses",
  casualwear: "Tops",
  traditionalwear: "Uniforms",
  suit: "Uniforms",
};
const orderCategory = (v) => {
  const s = norm(v);
  if (!s) return "Others";
  const hit = Object.keys(ORDER_TYPES).find((k) => s.includes(k));
  if (hit) return ORDER_TYPES[hit];
  const cats = ["Uniforms", "Shirts", "Children's Wear", "Dresses", "Tops", "Bottoms", "Others"];
  return cats.find((c) => norm(c) === s) || "Others";
};
const ORDER_STATUS = ["pending", "confirmed", "in-progress", "completed", "delivered", "cancelled"];

const orders = {
  key: "orders",
  title: "Orders",
  singular: "order",
  fields: [
    { key: "clientName", label: "Client name", required: true, aliases: ["client", "customer", "customername", "name"] },
    { key: "design", label: "Design / style", required: true, aliases: ["style", "design", "item", "description", "garment", "designname", "stylename"] },
    { key: "dueDate", label: "Delivery date", required: true, type: "date", aliases: ["duedate", "deliverydate", "delivery", "due", "collectiondate"] },
    { key: "price", label: "Price", required: true, type: "money", aliases: ["amount", "total", "cost", "baseprice", "totalprice"] },
    { key: "clientPhone", label: "Client phone", type: "phone", aliases: ["phone", "mobile", "tel", "phonenumber"] },
    { key: "clientEmail", label: "Client email", type: "email", aliases: ["email"] },
    { key: "orderType", label: "Order type / category", aliases: ["type", "category", "ordertype"] },
    { key: "fabric", label: "Fabric", aliases: ["material", "fabrictype"] },
    { key: "quantity", label: "Quantity", type: "number", aliases: ["qty", "yards"] },
    { key: "deposit", label: "Deposit paid", type: "money", aliases: ["deposit", "paid", "amountpaid", "advance"] },
    { key: "status", label: "Status", aliases: ["orderstatus", "status"] },
    { key: "notes", label: "Notes / instructions", aliases: ["notes", "instructions", "specialinstructions", "comments"] },
  ],
  template: [
    ["Client name", "Client phone", "Design / style", "Order type", "Fabric", "Quantity", "Delivery date", "Price", "Deposit paid", "Status", "Notes"],
    ["Ada Okafor", "08012345678", "Elegant wedding gown", "Wedding gown", "Lace", "5", "2026-12-20", "150000", "50000", "in-progress", "Add extra beads"],
  ],
  duplicateOf: (values, ctx) =>
    ctx.existing.find(
      (o) =>
        norm(o.clientName) === norm(values.clientName) &&
        norm(o.garmentDescription || o.name) === norm(values.design) &&
        String(o.dueDate || "").slice(0, 10) === values.dueDate
    ) || null,
  duplicateLabel: "same client, design and delivery date",
  extraCheck: (values) => (values.deposit != null && values.price != null && values.deposit > values.price ? ["Deposit is more than the price"] : []),
  save: async (values, ctx) => {
    const client = findClient(ctx.clients, { phone: values.clientPhone, email: values.clientEmail });
    const price = ctx.toNaira(values.price || 0);
    const deposit = ctx.toNaira(values.deposit || 0);
    const status = ORDER_STATUS.find((s) => norm(s) === norm(values.status)) || "in-progress";
    return post(
      "/api/order/create",
      {
        clientId: client?.id || "",
        clientName: values.clientName,
        clientPhone: values.clientPhone || client?.phone || "",
        clientEmail: values.clientEmail || client?.email || "",
        garmentType: orderCategory(values.orderType),
        garmentDescription: values.design,
        name: values.design,
        fabric: values.fabric || "",
        quantity: Number(values.quantity) || 1,
        measurements: {},
        dueDate: values.dueDate,
        basePrice: price,
        additionalItems: [],
        price,
        deposit,
        depositPaid: deposit,
        balance: price - deposit,
        balanceDue: price - deposit,
        specialInstructions: values.notes || "",
        status,
        paymentStatus: deposit >= price && price > 0 ? "paid" : deposit > 0 ? "partial" : "unpaid",
      },
      ctx.token
    );
  },
};

const invoiceStatus = (v, total, paid) => {
  const s = norm(v);
  if (s.startsWith("paid") || s === "fullypaid") return "Paid";
  if (s.includes("part")) return "Partially Paid";
  if (s.startsWith("unpaid") || s === "pending" || s === "due") return "Unpaid";
  if (paid > 0 && paid >= total) return "Paid";
  if (paid > 0) return "Partially Paid";
  return "Unpaid";
};

const invoices = {
  key: "invoices",
  title: "Invoices",
  singular: "invoice",
  /** Lines with the same invoice number become one invoice with several items */
  groupBy: "invoiceNumber",
  fields: [
    { key: "invoiceNumber", label: "Invoice number", aliases: ["invoiceno", "invoice", "invoicenum", "invno", "number", "ref", "reference"] },
    { key: "clientName", label: "Client name", required: true, aliases: ["client", "customer", "customername", "billto", "name"] },
    { key: "description", label: "Item description", required: true, aliases: ["item", "description", "service", "product", "itemname", "details"] },
    { key: "quantity", label: "Quantity", required: true, type: "number", aliases: ["qty", "units"] },
    { key: "price", label: "Unit price", required: true, type: "money", aliases: ["price", "rate", "unitcost", "amount", "cost"] },
    { key: "dueDate", label: "Due date", required: true, type: "date", aliases: ["due", "duedate", "paymentdue"] },
    { key: "invoiceDate", label: "Invoice date", type: "date", aliases: ["date", "issuedate", "invoicedate", "created"] },
    { key: "clientEmail", label: "Client email", type: "email", aliases: ["email"] },
    { key: "clientPhone", label: "Client phone", type: "phone", aliases: ["phone", "mobile", "tel"] },
    { key: "clientAddress", label: "Client address", aliases: ["address"] },
    { key: "status", label: "Status (Paid / Unpaid / Partially Paid)", aliases: ["status", "paymentstatus"] },
    { key: "amountPaid", label: "Amount paid", type: "money", aliases: ["paid", "amountpaid", "deposit"] },
    { key: "discount", label: "Discount %", type: "number", aliases: ["discount", "discountpercent"] },
    { key: "taxRate", label: "Tax %", type: "number", aliases: ["tax", "vat", "taxrate"] },
    { key: "paymentMethod", label: "Payment method", aliases: ["method", "paymentmethod", "paidby"] },
    { key: "notes", label: "Notes", aliases: ["note", "comments", "terms"] },
  ],
  template: [
    ["Invoice number", "Client name", "Client email", "Item description", "Quantity", "Unit price", "Invoice date", "Due date", "Status", "Amount paid", "Discount %", "Tax %"],
    ["INV-1001", "Ada Okafor", "ada@example.com", "Wedding gown", "1", "150000", "2026-12-01", "2026-12-15", "Partially Paid", "50000", "0", "7.5"],
    ["INV-1001", "Ada Okafor", "ada@example.com", "Alterations", "2", "5000", "2026-12-01", "2026-12-15", "Partially Paid", "50000", "0", "7.5"],
  ],
  duplicateOf: (values, ctx) => {
    const n = norm(values.invoiceNumber);
    return n ? ctx.existing.find((i) => norm(i.invoiceNumber) === n) : null;
  },
  duplicateLabel: "same invoice number",
  save: async (values, ctx) => {
    // values.items: [{ description, quantity, price }] (from the grouped lines)
    const items = values.items.map((it) => ({
      itemType: "Service",
      category: "",
      description: it.description,
      quantity: Number(it.quantity) || 1,
      price: ctx.toNaira(it.price || 0),
    }));
    const subtotal = items.reduce((s, it) => s + it.quantity * it.price, 0);
    const discount = Number(values.discount) || 0;
    const taxRate = Number(values.taxRate) || 0;
    const discountAmount = (subtotal * discount) / 100;
    const taxAmount = ((subtotal - discountAmount) * taxRate) / 100;
    const total = subtotal - discountAmount + taxAmount;
    const paidEntered = ctx.toNaira(values.amountPaid || 0);
    const status = invoiceStatus(values.status, total, paidEntered);
    const invoiceNumber =
      values.invoiceNumber || `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 90 + 10)}`;
    return post(
      "/api/invoice/create",
      {
        invoiceNumber,
        clientName: values.clientName,
        clientEmail: values.clientEmail || "",
        clientPhone: values.clientPhone || "",
        clientAddress: values.clientAddress || "",
        status,
        paymentMethod: values.paymentMethod || "Cash",
        createdDate: values.invoiceDate || new Date().toISOString().slice(0, 10),
        dueDate: values.dueDate,
        items,
        discount,
        taxRate,
        subtotal,
        discountAmount,
        taxAmount,
        amount: total,
        amountPaid: status === "Paid" ? total : status === "Unpaid" ? 0 : Math.min(paidEntered, total),
        notes: values.notes || "",
      },
      ctx.token
    );
  },
};

export const IMPORT_TYPES = { clients, inventory, orders, invoices };

/**
 * File rows → records ready to save. Invoices group their lines by invoice number;
 * a line without a number is its own invoice.
 * Each record: { rows: [file row numbers], values, errors, duplicate }
 */
export const buildRecords = (type, rows, mapping, ctx) => {
  const mapped = rows.map((row, i) => ({ rowNumber: i + 2, ...mapRow(type, row, mapping) }));
  let records;
  if (type.groupBy) {
    const groups = new Map();
    mapped.forEach((m) => {
      const key = m.values[type.groupBy] ? `n:${norm(m.values[type.groupBy])}` : `row:${m.rowNumber}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    });
    records = [...groups.values()].map((lines) => {
      const first = lines[0];
      return {
        rows: lines.map((l) => l.rowNumber),
        values: {
          ...first.values,
          items: lines.map((l) => ({ description: l.values.description, quantity: l.values.quantity, price: l.values.price })),
        },
        errors: [...new Set(lines.flatMap((l) => l.errors.map((e) => (lines.length > 1 ? `Row ${l.rowNumber}: ${e}` : e))))],
      };
    });
  } else {
    records = mapped.map((m) => ({ rows: [m.rowNumber], values: m.values, errors: m.errors }));
  }
  // Duplicates: already in FashionTally, or repeated inside this file
  const seen = new Set();
  return records.map((r) => {
    const errors = [...r.errors, ...(type.extraCheck ? type.extraCheck(r.values) : [])];
    let duplicate = errors.length ? null : type.duplicateOf(r.values, ctx);
    const selfKey =
      type.key === "clients" ? digits(r.values.phone) : type.key === "inventory" ? norm(r.values.sku) : type.key === "invoices" ? norm(r.values.invoiceNumber) : "";
    if (!errors.length && selfKey) {
      if (seen.has(selfKey)) errors.push(`Repeated in this file (${type.duplicateLabel})`);
      seen.add(selfKey);
    }
    return { ...r, errors, duplicate };
  });
};

/** CSV text for a list of rows (used for the template and the "failed rows" file) */
export const toCsv = (rows) =>
  rows
    .map((r) =>
      r
        .map((c) => {
          const s = String(c ?? "");
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\r\n");
