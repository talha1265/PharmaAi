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
