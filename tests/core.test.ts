import test from "node:test";
import assert from "node:assert/strict";
import {
  computeSessionVersion,
  createSessionToken,
  hashPassword,
  validateAdminPasswordStrength,
  verifyPassword,
  verifySessionToken,
} from "../src/lib/auth";
import {
  computeComplianceChecklist,
  deriveStockStatus,
  formatExpiryMonth,
  formatINR,
  getLicenseValidityState,
  getRequiredLicenseForms,
  getWeeklyComplianceInfo,
  isScheduleCoveredByLicenses,
  normalizeScheduleType,
} from "../src/lib/compliance";
import {
  parseCsvToMedicines,
  parseTabularRows,
} from "../src/lib/import-parser";
import { checkRateLimit, resetRateLimit } from "../src/lib/rate-limit";
import { isPdfDocumentUrl } from "../src/components/DocumentPreviewModal";
import {
  buildMedicineInquiryUrl,
  buildPortalTargetUrl,
  buildWhatsAppNumber,
  extractCoordsFromMapUrl,
  latLngToTileCoords,
  normalizePortalBaseUrl,
  resolveServerBaseUrl,
} from "../src/lib/portal-url";
import type { DrugLicense, Pharmacist, Store } from "../src/db/schema";

test("password hashing and verification works securely", () => {
  const hash = hashPassword("ChangeMe@2026!");
  assert.ok(hash.includes(":"));
  assert.equal(verifyPassword("ChangeMe@2026!", hash), true);
  assert.equal(verifyPassword("WrongPassword", hash), false);
  assert.equal(verifyPassword("ChangeMe@2026!", "bad-format"), false);
});

test("JWT session token creation and verification", async () => {
  const sv = computeSessionVersion("sample-hash-value");
  const token = await createSessionToken({
    userId: 1,
    email: "admin@pharmacy.in",
    name: "Store Admin",
    role: "owner_admin",
    sv,
  });
  const decoded = await verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded?.userId, 1);
  assert.equal(decoded?.email, "admin@pharmacy.in");
  assert.equal(decoded?.sv, sv);

  const tampered = await verifySessionToken(`${token}x`);
  assert.equal(tampered, null);
});

test("admin password strength policy enforces strong passwords", () => {
  assert.equal(validateAdminPasswordStrength("short").valid, false);
  assert.equal(validateAdminPasswordStrength("alllowercase1!").valid, false);
  assert.equal(validateAdminPasswordStrength("NoNumbersHere!").valid, false);
  assert.equal(validateAdminPasswordStrength("NoSpecialChar123").valid, false);
  assert.equal(validateAdminPasswordStrength("Nizami@2026!Secure").valid, true);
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
    logoUrl: "",
    heroImageUrl: "",
    heroTitle: "",
    heroHighlight: "",
    aboutText: "",
    whatsappNumber: "",
    mapDirectionsUrl: "",
    emergencyNotice: "",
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

test("license-to-drug schedule normalization and coverage checks work accurately", () => {
  assert.equal(normalizeScheduleType("otc"), "OTC");
  assert.equal(normalizeScheduleType("SCH H1"), "Schedule H1");
  assert.equal(normalizeScheduleType("c/c1"), "Schedule C/C1");
  assert.equal(normalizeScheduleType("sch-x"), "Schedule X");
  assert.equal(normalizeScheduleType("homeo"), "Homoeopathic");
  assert.equal(normalizeScheduleType("ayurvedic"), "Ayush / Ayurvedic");
  assert.equal(normalizeScheduleType("fssai"), "Nutraceutical / FSSAI");

  assert.deepEqual(getRequiredLicenseForms("Schedule H1"), ["Form 20", "Form 20B"]);
  assert.deepEqual(getRequiredLicenseForms("Schedule C/C1"), ["Form 21", "Form 21B"]);
  assert.deepEqual(getRequiredLicenseForms("Schedule X"), ["Form 20F", "Form 20G"]);
  assert.deepEqual(getRequiredLicenseForms("Homoeopathic"), ["Form 20C", "Form 20D"]);

  const storeLicenses = [
    { formType: "Form 20", expiryDate: "2029-12-31", status: "active" },
    { formType: "Form 21", expiryDate: "2029-12-31", status: "active" },
    { formType: "Form 20F", expiryDate: "2020-01-01", status: "expired" },
  ];

  assert.equal(isScheduleCoveredByLicenses("Schedule H1", storeLicenses).covered, true);
  assert.equal(isScheduleCoveredByLicenses("Schedule H1", storeLicenses).matchedForm, "Form 20");
  assert.equal(isScheduleCoveredByLicenses("Schedule C/C1", storeLicenses).covered, true);
  assert.equal(isScheduleCoveredByLicenses("Schedule C/C1", storeLicenses).matchedForm, "Form 21");
  // Expired Form 20F does NOT cover Schedule X
  assert.equal(isScheduleCoveredByLicenses("Schedule X", storeLicenses).covered, false);
  assert.equal(isScheduleCoveredByLicenses("Homoeopathic", storeLicenses).covered, false);
});

test("CSV parser normalizes diverse drug schedules across license categories", () => {
  const csv = [
    "Brand Name,Generic Salt,Manufacturer,Stock Qty,Schedule,MRP",
    "Human Mixtard,Insulin,Novo Nordisk,24,C/C1,196.00",
    "Arnica 30C,Arnica Dilution,SBL,15,Homeo,95.00",
    "Ketamine Inj,Ketamine,Neon,8,SCH-X,52.00",
  ].join("\n");

  const parsed = parseCsvToMedicines(csv, "auto");
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].scheduleType, "Schedule C/C1");
  assert.equal(parsed[1].scheduleType, "Homoeopathic");
  assert.equal(parsed[2].scheduleType, "Schedule X");
});

test("domain-aware QR URL helpers normalize and resolve dynamically", () => {
  assert.equal(normalizePortalBaseUrl("balajimedicos.in/"), "https://balajimedicos.in");
  assert.equal(normalizePortalBaseUrl("localhost:3000/"), "http://localhost:3000");
  assert.equal(normalizePortalBaseUrl("https://myshop.org///"), "https://myshop.org");
  assert.equal(normalizePortalBaseUrl(""), "");

  assert.equal(
    resolveServerBaseUrl("", "newdomain.in", "https"),
    "https://newdomain.in"
  );
  assert.equal(
    resolveServerBaseUrl("custom.in/", "ignored.in", "https"),
    "https://custom.in"
  );
  assert.equal(
    buildPortalTargetUrl("https://newdomain.in", "/licenses"),
    "https://newdomain.in/licenses"
  );
  assert.equal(
    buildPortalTargetUrl("https://newdomain.in", "/"),
    "https://newdomain.in"
  );
});

test("WhatsApp medicine inquiry builder formats Indian numbers and medicine details", () => {
  assert.equal(buildWhatsAppNumber("98390 44210"), "919839044210");
  assert.equal(buildWhatsAppNumber("09839044210"), "919839044210");
  assert.equal(buildWhatsAppNumber("0091 9839044210"), "919839044210");
  assert.equal(buildWhatsAppNumber("+91 98390 44210"), "919839044210");

  const url = buildMedicineInquiryUrl(
    {
      storeName: "Shree Balaji Medicos",
      whatsappNumber: "9111222333",
      phone: "+91 98390 44210",
    },
    {
      brandName: "Dolo 650",
      genericSalt: "Paracetamol 650mg",
      packSize: "15 Tabs",
      mrp: "33.76",
    }
  );
  // Prioritizes admin-configured whatsappNumber over fallback store phone
  assert.ok(url.startsWith("https://wa.me/919111222333?text="));
  assert.ok(decodeURIComponent(url).includes("Dolo 650"));
  assert.ok(decodeURIComponent(url).includes("33.76"));
});

test("map coordinate extractor and Mercator tile conversion compute valid tile positions", () => {
  assert.deepEqual(
    extractCoordsFromMapUrl("https://www.google.com/maps/@26.8516,80.9459,17z"),
    { lat: 26.8516, lng: 80.9459 }
  );
  assert.deepEqual(
    extractCoordsFromMapUrl("https://maps.google.com/?q=28.6139,77.2090"),
    { lat: 28.6139, lng: 77.209 }
  );
  assert.equal(extractCoordsFromMapUrl(""), null);

  const tile = latLngToTileCoords(26.8516, 80.9459, 16);
  assert.equal(tile.n, 65536);
  assert.ok(tile.tileX > 0 && tile.tileY > 0);
  assert.ok(tile.fracX >= 0 && tile.fracX < 1);
  assert.ok(tile.fracY >= 0 && tile.fracY < 1);
});
