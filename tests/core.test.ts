import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "../src/lib/auth";
import {
  computeComplianceChecklist,
  deriveStockStatus,
  formatExpiryMonth,
  formatINR,
  getLicenseValidityState,
  getWeeklyComplianceInfo,
} from "../src/lib/compliance";
import {
  parseCsvToMedicines,
  parseTabularRows,
} from "../src/lib/import-parser";
import { checkRateLimit, resetRateLimit } from "../src/lib/rate-limit";
import { isPdfDocumentUrl } from "../src/components/DocumentPreviewModal";
import type { DrugLicense, Pharmacist, Store } from "../src/db/schema";

test("password hashing and verification works securely", () => {
  const hash = hashPassword("ChangeMe@2026!");
  assert.ok(hash.includes(":"));
  assert.equal(verifyPassword("ChangeMe@2026!", hash), true);
  assert.equal(verifyPassword("WrongPassword", hash), false);
  assert.equal(verifyPassword("ChangeMe@2026!", "bad-format"), false);
});

test("JWT session token creation and verification", async () => {
  const token = await createSessionToken({
    userId: 1,
    email: "admin@balajimedicos.in",
    name: "Store Admin",
    role: "owner_admin",
  });
  const decoded = await verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded?.userId, 1);
  assert.equal(decoded?.email, "admin@balajimedicos.in");

  const tampered = await verifySessionToken(`${token}x`);
  assert.equal(tampered, null);
});

test("stock status derivation and INR/expiry formatting", () => {
  assert.equal(deriveStockStatus(0), "out_of_stock");
  assert.equal(deriveStockStatus(10), "low_stock");
  assert.equal(deriveStockStatus(15), "low_stock");
  assert.equal(deriveStockStatus(16), "in_stock");

  assert.ok(formatINR("223.17").includes("223.17"));
  assert.equal(formatExpiryMonth("2028-04"), "Apr 2028");
  assert.equal(formatExpiryMonth(""), "—");
});

test("weekly compliance and license validity windows", () => {
  const now = new Date();
  assert.equal(getWeeklyComplianceInfo(now).state, "compliant");

  const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  assert.equal(getWeeklyComplianceInfo(sixDaysAgo).state, "due_soon");

  const nineDaysAgo = new Date(now.getTime() - 9 * 24 * 60 * 60 * 1000);
  assert.equal(getWeeklyComplianceInfo(nineDaysAgo).state, "overdue");

  assert.equal(getLicenseValidityState("2029-12-31", "active"), "active");
  assert.equal(getLicenseValidityState("2020-01-01", "active"), "expired");
  assert.equal(
    getLicenseValidityState("2029-12-31", "renewal_pending"),
    "renewal_pending"
  );
});

test("5-point FSDA compliance checklist computes 100% when all disclosures exist", () => {
  const store: Store = {
    id: 1,
    slug: "test-store",
    storeName: "Test Medicos",
    storeNameHi: "",
    proprietorName: "Test Proprietor",
    constitution: "Sole Proprietorship",
    storeType: "retail",
    showWholesalePricing: false,
    addressLine1: "Shop 1",
    addressLine2: "",
    city: "Lucknow",
    district: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226001",
    phone: "+91 99999 00000",
    email: "",
    openingHours: "9-9",
    fsdaCircularRef: "FSDA/OC/2026-27/3208",
    fsdaDivision: "Lucknow",
    gstin: "",
    publicBaseUrl: "",
    heroImageUrl: "",
    lastStockSyncedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const licenses: DrugLicense[] = [
    {
      id: 1,
      storeId: 1,
      formType: "Form 20",
      formTitle: "Retail General",
      licenseNumber: "UP32/20/1",
      holderName: "Test",
      issuingAuthority: "FSDA",
      issueDate: "2024-01-01",
      expiryDate: "2029-12-31",
      status: "active",
      documentUrl: "",
      notes: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 2,
      storeId: 1,
      formType: "Form 21",
      formTitle: "Retail Sch C",
      licenseNumber: "UP32/21/1",
      holderName: "Test",
      issuingAuthority: "FSDA",
      issueDate: "2024-01-01",
      expiryDate: "2029-12-31",
      status: "active",
      documentUrl: "",
      notes: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const pharmacists: Pharmacist[] = [
    {
      id: 1,
      storeId: 1,
      fullName: "Ankit Sharma",
      qualification: "B.Pharm",
      uppcRegNumber: "UPPC-94821",
      regValidUpto: "2028-12-31",
      photoUrl: "/images/pharmacist-1.svg",
      dutyShift: "9-5",
      phone: "",
      isPrimary: true,
      isOnDuty: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const result = computeComplianceChecklist({
    store,
    licenses,
    pharmacists,
    medicineCount: 16,
  });
  assert.equal(result.score, 100);
  assert.equal(result.items.every((i) => i.passed), true);
});

test("CSV and Marg ERP tabular parser maps columns accurately", () => {
  const csv = [
    'Brand Name,Generic Salt,Manufacturer,Stock Qty,MRP',
    '"Augmentin 625 Duo","Amoxicillin 500mg + Clavulanic 125mg",GSK,42,₹223.17',
  ].join("\n");

  const rows = parseCsvToMedicines(csv, "auto");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].brandName, "Augmentin 625 Duo");
  assert.equal(rows[0].genericSalt, "Amoxicillin 500mg + Clavulanic 125mg");
  assert.equal(rows[0].stockQty, 42);
  assert.equal(rows[0].mrp, "223.17");

  const margGrid = [
    ["Item Name", "Comp.", "Mfg", "Batch", "Exp.", "Cl. Qty", "P.Rate", "Rate", "MRP"],
    ["Dolo 650", "Paracetamol 650mg", "Micro Labs", "DOL26", "2028-09", 180, 24.1, 30.0, 33.76],
  ];
  const margRows = parseTabularRows(margGrid, "marg");
  assert.equal(margRows.length, 1);
  assert.equal(margRows[0].brandName, "Dolo 650");
  assert.equal(margRows[0].genericSalt, "Paracetamol 650mg");
  assert.equal(margRows[0].manufacturer, "Micro Labs");
  assert.equal(margRows[0].stockQty, 180);
  assert.equal(margRows[0].ptr, "24.10");
  assert.equal(margRows[0].ptc, "30.00");
  assert.equal(margRows[0].mrp, "33.76");
});

test("rate limiter enforces limit and resets cleanly", () => {
  const key = "test:127.0.0.1:admin";
  resetRateLimit(key);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  const blocked = checkRateLimit(key, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  resetRateLimit(key);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
});

test("PDF document URL detector identifies PDFs and images accurately", () => {
  assert.equal(isPdfDocumentUrl("/api/media/12?type=pdf"), true);
  assert.equal(isPdfDocumentUrl("https://example.com/form20.PDF"), true);
  assert.equal(isPdfDocumentUrl("/api/media/12"), false);
  assert.equal(isPdfDocumentUrl("https://example.com/scan.png"), false);
  assert.equal(isPdfDocumentUrl(""), false);
});
