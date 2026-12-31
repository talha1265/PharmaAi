import type { DrugLicense, Pharmacist, Store } from "@/db/schema";

export type WeeklySyncState = "compliant" | "due_soon" | "overdue";

export interface WeeklyComplianceInfo {
  state: WeeklySyncState;
  daysSinceSync: number;
  hoursSinceSync: number;
  daysRemaining: number;
}

export function getWeeklyComplianceInfo(
  lastStockSyncedAt: Date | string
): WeeklyComplianceInfo {
  const syncDate =
    typeof lastStockSyncedAt === "string"
      ? new Date(lastStockSyncedAt)
      : lastStockSyncedAt;
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - syncDate.getTime());
  const hoursSinceSync = Math.floor(diffMs / (1000 * 60 * 60));
  const daysSinceSync = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, 7 - daysSinceSync);

  let state: WeeklySyncState = "compliant";
  if (daysSinceSync > 7) {
    state = "overdue";
  } else if (daysSinceSync >= 5) {
    state = "due_soon";
  }

  return { state, daysSinceSync, hoursSinceSync, daysRemaining };
}

export function getLicenseValidityState(
  expiryDateStr: string,
  status: string
): "active" | "expiring_soon" | "expired" | "renewal_pending" {
  if (status === "renewal_pending") return "renewal_pending";
  if (status === "expired") return "expired";
  const expiry = new Date(expiryDateStr);
  if (Number.isNaN(expiry.getTime())) return "active";
  const now = new Date();
  const diffDays = Math.ceil(
    (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) return "expired";
  if (diffDays <= 60) return "expiring_soon";
  return "active";
}

export function getDaysUntilDate(dateStr: string): number | null {
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatExpiryMonth(ym: string | null | undefined): string {
  if (!ym) return "—";
  const [y, m] = ym.split("-");
  const year = Number(y);
  const month = Number(m);
  if (!year || !month || month < 1 || month > 12) return ym;
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

export function deriveStockStatus(
  stockQty: number
): "in_stock" | "low_stock" | "out_of_stock" {
  if (stockQty <= 0) return "out_of_stock";
  if (stockQty <= 15) return "low_stock";
  return "in_stock";
}

export interface ComplianceCheckItem {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function computeComplianceChecklist(params: {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  medicineCount: number;
}): {
  score: number;
  items: ComplianceCheckItem[];
} {
  const { store, licenses, pharmacists, medicineCount } = params;
  const hasForm20 = licenses.some(
    (l) =>
      l.formType === "Form 20" &&
      getLicenseValidityState(l.expiryDate, l.status) !== "expired"
  );
  const hasForm21 = licenses.some(
    (l) =>
      l.formType === "Form 21" &&
      getLicenseValidityState(l.expiryDate, l.status) !== "expired"
  );
  const primaryPharmacist =
    pharmacists.find((p) => p.isPrimary) ?? pharmacists[0];
  const hasPharmacistWithPhotoAndUppc = Boolean(
    primaryPharmacist &&
      primaryPharmacist.uppcRegNumber.trim().length > 0 &&
      primaryPharmacist.fullName.trim().length > 0 &&
      primaryPharmacist.photoUrl &&
      primaryPharmacist.photoUrl.trim().length > 0
  );
  const weekly = getWeeklyComplianceInfo(store.lastStockSyncedAt);
  const weeklyOk = weekly.state !== "overdue" && medicineCount > 0;
  const storeAddressOk = Boolean(
    store.storeName &&
      store.proprietorName &&
      store.addressLine1 &&
      store.district &&
      store.pincode
  );

  const items: ComplianceCheckItem[] = [
    {
      key: "store_details",
      label: "Store & Proprietor Identification",
      passed: storeAddressOk,
      detail: storeAddressOk
        ? `${store.storeName} (${store.district}, ${store.pincode})`
        : "Complete premises address & proprietor details",
    },
    {
      key: "form_20",
      label: "Valid Form 20 Retail Drug License",
      passed: hasForm20,
      detail: hasForm20
        ? "Active Form 20 license published"
        : "Add an active Form 20 license",
    },
    {
      key: "form_21",
      label: "Valid Form 21 (Schedule C & C1) License",
      passed: hasForm21,
      detail: hasForm21
        ? "Active Form 21 license published"
        : "Add an active Form 21 license",
    },
    {
      key: "pharmacist",
      label: "Registered Pharmacist (UPPC ID + Photo)",
      passed: hasPharmacistWithPhotoAndUppc,
      detail: hasPharmacistWithPhotoAndUppc
        ? `${primaryPharmacist!.fullName} (${primaryPharmacist!.uppcRegNumber})`
        : "Add pharmacist photo & UPPC registration number",
    },
    {
      key: "weekly_stock",
      label: "Weekly Medicine Stock Ledger (< 7 Days)",
      passed: weeklyOk,
      detail:
        medicineCount === 0
          ? "No medicines published yet"
          : weekly.state === "overdue"
            ? `Overdue by ${weekly.daysSinceSync - 7} day(s)`
            : `Verified ${weekly.daysSinceSync} day(s) ago (${medicineCount} items)`,
    },
  ];

  const passedCount = items.filter((i) => i.passed).length;
  const score = Math.round((passedCount / items.length) * 100);
  return { score, items };
}

export function formatINR(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatIndianDate(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatIndianDateTime(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(d);
}

/* ────────────────────────────────────────────────────────────
 * UP FSDA / Drugs & Cosmetics Rules License ↔ Schedule Matrix
 * ──────────────────────────────────────────────────────────── */

export interface DrugScheduleOption {
  value: string;
  label: string;
  shortLabel: string;
  requiredForms: string[];
  color: string; // Hex color for SVG charts
  description: string;
}

export const DRUG_SCHEDULES: DrugScheduleOption[] = [
  {
    value: "OTC",
    label: "OTC / Non-Prescription",
    shortLabel: "OTC",
    requiredForms: ["Form 20", "Form 20B"],
    color: "#64748b",
    description: "General non-prescription medicines covered under Form 20/20B.",
  },
  {
    value: "Schedule G",
    label: "Schedule G",
    shortLabel: "Sch G",
    requiredForms: ["Form 20", "Form 20B"],
    color: "#0284c7",
    description: "Taken under medical supervision; covered under Form 20/20B.",
  },
  {
    value: "Schedule H",
    label: "Schedule H",
    shortLabel: "Sch H",
    requiredForms: ["Form 20", "Form 20B"],
    color: "#104edf",
    description: "Prescription-only drugs covered under Form 20/20B.",
  },
  {
    value: "Schedule H1",
    label: "Schedule H1",
    shortLabel: "Sch H1",
    requiredForms: ["Form 20", "Form 20B"],
    color: "#7c3aed",
    description: "Antibiotics & controlled Rx drugs (register required); Form 20/20B.",
  },
  {
    value: "Schedule C",
    label: "Schedule C (Biologicals)",
    shortLabel: "Sch C",
    requiredForms: ["Form 21", "Form 21B"],
    color: "#0d9488",
    description: "Sera, vaccines, insulin & cold-chain biologicals; Form 21/21B.",
  },
  {
    value: "Schedule C1",
    label: "Schedule C1 (Special)",
    shortLabel: "Sch C1",
    requiredForms: ["Form 21", "Form 21B"],
    color: "#0891b2",
    description: "Special products (vitamins, hormones, digitalis); Form 21/21B.",
  },
  {
    value: "Schedule C/C1",
    label: "Schedule C / C1 (Cold Chain)",
    shortLabel: "Sch C/C1",
    requiredForms: ["Form 21", "Form 21B"],
    color: "#14b8a6",
    description: "Biological & special formulations requiring Form 21/21B.",
  },
  {
    value: "Schedule X",
    label: "Schedule X (Controlled)",
    shortLabel: "Sch X",
    requiredForms: ["Form 20F", "Form 20G"],
    color: "#e11d48",
    description: "Psychotropic/narcotic controlled substances; Form 20F/20G.",
  },
  {
    value: "Homoeopathic",
    label: "Homoeopathic",
    shortLabel: "Homoeo",
    requiredForms: ["Form 20C", "Form 20D"],
    color: "#d97706",
    description: "Homoeopathic dilutions & mother tinctures; Form 20C/20D.",
  },
  {
    value: "Ayush / Ayurvedic",
    label: "Ayush / Ayurvedic / Unani",
    shortLabel: "Ayush",
    requiredForms: ["Ayush License", "Form 20"],
    color: "#15803d",
    description: "Ayurvedic, Siddha & Unani formulations.",
  },
  {
    value: "Nutraceutical / FSSAI",
    label: "Nutraceutical / Supplement",
    shortLabel: "FSSAI",
    requiredForms: ["FSSAI License", "Form 20"],
    color: "#4f46e5",
    description: "Health supplements & nutraceuticals under FSSAI / Form 20.",
  },
];

export const LICENSE_FORM_DETAILS: Record<
  string,
  { title: string; coversLabel: string; shortLabel: string }
> = {
  "Form 20": {
    title:
      "License to Sell, Stock or Exhibit for Sale Drugs (Other than Schedule C & C1) by Retail",
    coversLabel: "OTC, Sch G, H, H1",
    shortLabel: "Retail General",
  },
  "Form 21": {
    title:
      "License to Sell, Stock or Exhibit for Sale Drugs Specified in Schedule C & C(1) by Retail",
    coversLabel: "Sch C, C1, C/C1 (Cold Chain)",
    shortLabel: "Retail Sch C/C1",
  },
  "Form 20B": {
    title:
      "License to Sell, Stock or Exhibit for Sale Drugs (Other than Schedule C & C1) by Wholesale",
    coversLabel: "OTC, Sch G, H, H1 (Wholesale)",
    shortLabel: "Wholesale General",
  },
  "Form 21B": {
    title:
      "License to Sell, Stock or Exhibit for Sale Drugs Specified in Schedule C & C(1) by Wholesale",
    coversLabel: "Sch C, C1, C/C1 (Wholesale)",
    shortLabel: "Wholesale Sch C/C1",
  },
  "Form 20F": {
    title:
      "License to Sell, Stock or Exhibit for Sale Drugs Specified in Schedule X by Retail",
    coversLabel: "Schedule X (Controlled)",
    shortLabel: "Retail Sch X",
  },
  "Form 20G": {
    title:
      "License to Sell, Stock or Exhibit for Sale Drugs Specified in Schedule X by Wholesale",
    coversLabel: "Schedule X (Wholesale)",
    shortLabel: "Wholesale Sch X",
  },
  "Form 20C": {
    title: "License to Sell, Stock or Exhibit for Sale Homoeopathic Medicines by Retail",
    coversLabel: "Homoeopathic",
    shortLabel: "Retail Homoeo",
  },
  "Form 20D": {
    title:
      "License to Sell, Stock or Exhibit for Sale Homoeopathic Medicines by Wholesale",
    coversLabel: "Homoeopathic (Wholesale)",
    shortLabel: "Wholesale Homoeo",
  },
  "Ayush License": {
    title: "Ayurvedic, Siddha & Unani Drug Sale / Manufacturing License",
    coversLabel: "Ayush / Ayurvedic",
    shortLabel: "Ayush / ASU",
  },
  "FSSAI License": {
    title: "FSSAI Registration / License for Nutraceuticals & Health Supplements",
    coversLabel: "Nutraceutical / FSSAI",
    shortLabel: "Nutraceuticals",
  },
  "UPPC Green Card": {
    title:
      "Uttar Pradesh Pharmacy Council Registration & Renewal Green Card (Pharmacist In-Charge)",
    coversLabel: "Registered Pharmacist Supervision",
    shortLabel: "UPPC Reg",
  },
};

export function normalizeScheduleType(raw: string | null | undefined): string {
  const s = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  if (!s) return "Schedule H";
  if (s === "otc" || s.includes("over the counter") || s === "non rx" || s === "general") {
    return "OTC";
  }
  if (s.includes("h1") || s.includes("h 1")) return "Schedule H1";
  if (s.includes("c/c1") || s.includes("c & c1") || s.includes("c and c1") || s.includes("c/c(1)")) {
    return "Schedule C/C1";
  }
  if (/\bc1\b/.test(s) || /\bc\(1\)/.test(s) || s.includes("schedule c1")) return "Schedule C1";
  if (/\bc\b/.test(s) && (s.includes("sch") || s === "c" || s.includes("bio"))) return "Schedule C";
  if (s.includes("sch x") || s.includes("schedule x") || s === "x" || s.includes("ndps") || s.includes("narcotic") || s.includes("20f") || s.includes("20g")) {
    return "Schedule X";
  }
  if (s.includes("sch g") || s.includes("schedule g") || s === "g") return "Schedule G";
  if (s.includes("homeo") || s.includes("homoeo") || s.includes("20c") || s.includes("20d")) {
    return "Homoeopathic";
  }
  if (s.includes("ayush") || s.includes("ayur") || s.includes("unani") || s.includes("siddha")) {
    return "Ayush / Ayurvedic";
  }
  if (s.includes("fssai") || s.includes("nutra") || s.includes("supplement")) {
    return "Nutraceutical / FSSAI";
  }
  if (s.includes("form 21")) return "Schedule C/C1";
  if (s.includes("form 20") || s.includes("sch h") || s.includes("schedule h") || s === "h" || s === "rx") {
    return "Schedule H";
  }
  return "Schedule H";
}

export function getScheduleOption(scheduleType: string): DrugScheduleOption {
  const normalized = normalizeScheduleType(scheduleType);
  return (
    DRUG_SCHEDULES.find((o) => o.value === normalized) ??
    DRUG_SCHEDULES.find((o) => o.value === "Schedule H")!
  );
}

export function getRequiredLicenseForms(scheduleType: string): string[] {
  return getScheduleOption(scheduleType).requiredForms;
}

export function isScheduleCoveredByLicenses(
  scheduleType: string,
  licenses: Pick<DrugLicense, "formType" | "expiryDate" | "status">[]
): {
  covered: boolean;
  requiredForms: string[];
  matchedForm: string | null;
} {
  const requiredForms = getRequiredLicenseForms(scheduleType);
  const validLicense = licenses.find((l) => {
    const state = getLicenseValidityState(l.expiryDate, l.status);
    return state !== "expired" && requiredForms.includes(l.formType);
  });
  return {
    covered: Boolean(validLicense),
    requiredForms,
    matchedForm: validLicense?.formType ?? null,
  };
}
