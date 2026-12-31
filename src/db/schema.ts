import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
} from "drizzle-orm/pg-core";

export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  storeName: text("store_name").notNull(),
  storeNameHi: text("store_name_hi").default(""),
  proprietorName: text("proprietor_name").notNull(),
  constitution: text("constitution").notNull().default("Proprietorship"),
  storeType: text("store_type").notNull().default("retail"), // 'retail' | 'hospital'
  showWholesalePricing: boolean("show_wholesale_pricing").notNull().default(false),
  addressLine1: text("address_line1").notNull(),
  addressLine2: text("address_line2").default(""),
  city: text("city").notNull(),
  district: text("district").notNull(),
  state: text("state").notNull().default("Uttar Pradesh"),
  pincode: text("pincode").notNull(),
  phone: text("phone").notNull(),
  email: text("email").default(""),
  openingHours: text("opening_hours").notNull().default("08:30 AM – 10:30 PM (Open All Days)"),
  fsdaCircularRef: text("fsda_circular_ref").notNull().default("FSDA/OC/2026-27/3208"),
  fsdaDivision: text("fsda_division").notNull().default("Office of Assistant Commissioner (Drugs), Uttar Pradesh"),
  gstin: text("gstin").default(""),
  publicBaseUrl: text("public_base_url").default(""),
  logoUrl: text("logo_url").default(""),
  heroImageUrl: text("hero_image_url").default(""),
  heroTitle: text("hero_title").default(""),
  heroHighlight: text("hero_highlight").default(""),
  aboutText: text("about_text").default(""),
  whatsappNumber: text("whatsapp_number").default(""),
  mapDirectionsUrl: text("map_directions_url").default(""),
  emergencyNotice: text("emergency_notice").default(""),
  lastStockSyncedAt: timestamp("last_stock_synced_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const drugLicenses = pgTable("drug_licenses", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id, { onDelete: "cascade" }),
  formType: text("form_type").notNull(), // 'Form 20' | 'Form 21' | 'Form 20B' | 'Form 21B'
  formTitle: text("form_title").notNull(),
  licenseNumber: text("license_number").notNull(),
  holderName: text("holder_name").notNull(),
  issuingAuthority: text("issuing_authority").notNull(),
  issueDate: text("issue_date").notNull(), // YYYY-MM-DD
  expiryDate: text("expiry_date").notNull(), // YYYY-MM-DD
  status: text("status").notNull().default("active"), // 'active' | 'renewal_pending' | 'expired'
  documentUrl: text("document_url").default(""),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pharmacists = pgTable("pharmacists", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  qualification: text("qualification").notNull().default("B.Pharm"),
  uppcRegNumber: text("uppc_reg_number").notNull(),
  regValidUpto: text("reg_valid_upto").notNull(), // YYYY-MM-DD
  photoUrl: text("photo_url").default(""),
  dutyShift: text("duty_shift").notNull().default("09:00 AM – 09:30 PM"),
  phone: text("phone").default(""),
  isPrimary: boolean("is_primary").notNull().default(false),
  isOnDuty: boolean("is_on_duty").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const medicines = pgTable("medicines", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id, { onDelete: "cascade" }),
  brandName: text("brand_name").notNull(),
  genericSalt: text("generic_salt").notNull(),
  manufacturer: text("manufacturer").notNull(),
  category: text("category").notNull().default("General"),
  dosageForm: text("dosage_form").notNull().default("Tablet"),
  packSize: text("pack_size").notNull().default("Strip of 10"),
  batchNumber: text("batch_number").default(""),
  expiryMonth: text("expiry_month").default(""), // YYYY-MM
  stockQty: integer("stock_qty").notNull().default(0),
  stockUnit: text("stock_unit").notNull().default("Strips"),
  stockStatus: text("stock_status").notNull().default("in_stock"), // 'in_stock' | 'low_stock' | 'out_of_stock'
  ptr: numeric("ptr", { precision: 10, scale: 2 }).default("0.00"),
  ptc: numeric("ptc", { precision: 10, scale: 2 }).default("0.00"),
  mrp: numeric("mrp", { precision: 10, scale: 2 }).notNull().default("0.00"),
  scheduleType: text("schedule_type").notNull().default("Schedule H"), // 'OTC' | 'Schedule H' | 'Schedule H1' | 'Schedule C/C1' | 'Schedule X'
  isActive: boolean("is_active").notNull().default(true),
  lastVerifiedAt: timestamp("last_verified_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const stockAuditLogs = pgTable("stock_audit_logs", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id, { onDelete: "cascade" }),
  actionType: text("action_type").notNull(), // 'weekly_verification' | 'csv_import' | 'manual_update' | 'license_update' | 'pharmacist_update' | 'store_update'
  summary: text("summary").notNull(),
  totalItems: integer("total_items").notNull().default(0),
  performedBy: text("performed_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("owner_admin"),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const mediaAssets = pgTable("media_assets", {
  id: serial("id").primaryKey(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  dataBase64: text("data_base64").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Store = typeof stores.$inferSelect;
export type DrugLicense = typeof drugLicenses.$inferSelect;
export type Pharmacist = typeof pharmacists.$inferSelect;
export type Medicine = typeof medicines.$inferSelect;
export type StockAuditLog = typeof stockAuditLogs.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
