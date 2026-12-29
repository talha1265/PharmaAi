import { normalizeScheduleType } from "./compliance";

export type ImportPreset = "auto" | "marg" | "busy" | "vyapar";

export interface ParsedMedicineRow {
  brandName: string;
  genericSalt: string;
  manufacturer: string;
  category: string;
  dosageForm: string;
  packSize: string;
  batchNumber: string;
  expiryMonth: string;
  stockQty: number;
  stockUnit: string;
  ptr: string;
  ptc: string;
  mrp: string;
  scheduleType: string;
}

const PRESET_ALIASES: Record<
  ImportPreset,
  {
    brand: string[];
    salt: string[];
    manufacturer: string[];
    category: string[];
    dosageForm: string[];
    packSize: string[];
    batch: string[];
    expiry: string[];
    qty: string[];
    unit: string[];
    ptr: string[];
    ptc: string[];
    mrp: string[];
    schedule: string[];
  }
> = {
  auto: {
    brand: ["brand", "item name", "item", "medicine", "product", "name"],
    salt: ["generic salt", "salt", "generic", "composition", "comp", "molecule", "description"],
    manufacturer: ["manufacturer", "company", "mfg", "make", "brand company"],
    category: ["category", "group", "parent group"],
    dosageForm: ["dosage form", "dosage", "form"],
    packSize: ["pack size", "pack", "packing"],
    batch: ["batch", "batch no"],
    expiry: ["expiry", "exp"],
    qty: ["cl. qty", "closing qty", "stock qty", "qty", "stock", "quantity", "current stock"],
    unit: ["stock unit", "unit", "uom"],
    ptr: ["ptr", "p.rate", "purchase rate", "purchase price"],
    ptc: ["ptc", "rate", "sale rate", "sale price"],
    mrp: ["mrp", "max retail"],
    schedule: ["schedule", "sch", "drug class", "drug type", "license form", "licence form", "form"],
  },
  marg: {
    brand: ["item name", "item", "product", "brand"],
    salt: ["comp.", "comp", "salt", "generic", "composition"],
    manufacturer: ["mfg", "company", "manufacturer"],
    category: ["category", "group"],
    dosageForm: ["form", "dosage"],
    packSize: ["pack", "packing"],
    batch: ["batch", "batch no"],
    expiry: ["exp.", "exp", "expiry"],
    qty: ["cl. qty", "cl qty", "closing qty", "stock", "qty"],
    unit: ["unit", "uom"],
    ptr: ["p.rate", "ptr", "pur. rate"],
    ptc: ["rate", "ptc", "s.rate"],
    mrp: ["mrp"],
    schedule: ["sch", "schedule"],
  },
  busy: {
    brand: ["item name", "name", "item", "brand"],
    salt: ["alias", "description", "salt", "generic", "print name"],
    manufacturer: ["parent group", "company", "manufacturer", "mfg"],
    category: ["group", "category"],
    dosageForm: ["dosage", "form"],
    packSize: ["pack", "packing"],
    batch: ["batch"],
    expiry: ["expiry", "exp"],
    qty: ["closing qty", "stock", "qty", "quantity"],
    unit: ["unit"],
    ptr: ["purchase price", "ptr"],
    ptc: ["sale price", "ptc"],
    mrp: ["mrp"],
    schedule: ["schedule"],
  },
  vyapar: {
    brand: ["item name", "item", "brand"],
    salt: ["description", "salt", "generic", "item code"],
    manufacturer: ["category", "manufacturer", "company"],
    category: ["category"],
    dosageForm: ["dosage", "form"],
    packSize: ["pack"],
    batch: ["batch"],
    expiry: ["expiry"],
    qty: ["current stock", "opening stock", "qty", "stock"],
    unit: ["unit"],
    ptr: ["purchase price", "ptr"],
    ptc: ["sale price", "ptc"],
    mrp: ["mrp", "sale price"],
    schedule: ["schedule"],
  },
};

function normalizeHeader(h: unknown): string {
  return String(h ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const exact = headers.findIndex((h) => h === alias);
    if (exact >= 0) return exact;
  }
  for (const alias of aliases) {
    const partial = headers.findIndex((h) => h.includes(alias));
    if (partial >= 0) return partial;
  }
  return -1;
}

function cleanNumber(raw: unknown, fallback = "0.00"): string {
  const s = String(raw ?? "").replace(/[₹,\s]/g, "").trim();
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n.toFixed(2);
}

/**
 * Parse a 2D table (from CSV or Excel .xlsx) into normalized medicine import rows.
 */
export function parseTabularRows(
  grid: unknown[][],
  preset: ImportPreset = "auto"
): ParsedMedicineRow[] {
  // Find first non-empty row that looks like a header
  const nonEmpty = grid.filter((row) =>
    row.some((cell) => String(cell ?? "").trim().length > 0)
  );
  if (nonEmpty.length < 2) return [];

  const headerRowIndex = nonEmpty.findIndex((row) => {
    const joined = row.map(normalizeHeader).join(" ");
    return (
      joined.includes("brand") ||
      joined.includes("item") ||
      joined.includes("medicine") ||
      joined.includes("mrp")
    );
  });

  const startIdx = headerRowIndex >= 0 ? headerRowIndex : 0;
  const headers = nonEmpty[startIdx].map(normalizeHeader);
  const aliases = PRESET_ALIASES[preset];

  const brandIdx = findColumnIndex(headers, aliases.brand);
  const saltIdx = findColumnIndex(headers, aliases.salt);
  const mfgIdx = findColumnIndex(headers, aliases.manufacturer);
  const catIdx = findColumnIndex(headers, aliases.category);
  const formIdx = findColumnIndex(headers, aliases.dosageForm);
  const packIdx = findColumnIndex(headers, aliases.packSize);
  const batchIdx = findColumnIndex(headers, aliases.batch);
  const expIdx = findColumnIndex(headers, aliases.expiry);
  const qtyIdx = findColumnIndex(headers, aliases.qty);
  const unitIdx = findColumnIndex(headers, aliases.unit);
  const ptrIdx = findColumnIndex(headers, aliases.ptr);
  const ptcIdx = findColumnIndex(headers, aliases.ptc);
  const mrpIdx = findColumnIndex(headers, aliases.mrp);
  const schedIdx = findColumnIndex(headers, aliases.schedule);

  return nonEmpty.slice(startIdx + 1).map((cols) => {
    const get = (i: number, fb = "") =>
      i >= 0 && cols[i] !== undefined && cols[i] !== null
        ? String(cols[i]).trim() || fb
        : fb;

    const rawQty = Number(
      String(get(qtyIdx, "0")).replace(/[^0-9.-]/g, "")
    );

    return {
      brandName: get(brandIdx),
      genericSalt: get(saltIdx, "Standard Formulation"),
      manufacturer: get(mfgIdx, "Licensed Manufacturer"),
      category: get(catIdx, "General"),
      dosageForm: get(formIdx, "Tablet"),
      packSize: get(packIdx, "Strip of 10"),
      batchNumber: get(batchIdx),
      expiryMonth: get(expIdx),
      stockQty: Number.isFinite(rawQty) ? Math.max(0, Math.floor(rawQty)) : 0,
      stockUnit: get(unitIdx, "Strips"),
      ptr: cleanNumber(get(ptrIdx, "0")),
      ptc: cleanNumber(get(ptcIdx, "0")),
      mrp: cleanNumber(get(mrpIdx, "0")),
      scheduleType: normalizeScheduleType(get(schedIdx, "Schedule H")),
    };
  });
}

export function splitCsvLines(csv: string): string[][] {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  });
}

export function parseCsvToMedicines(
  csv: string,
  preset: ImportPreset = "auto"
): ParsedMedicineRow[] {
  return parseTabularRows(splitCsvLines(csv), preset);
}
