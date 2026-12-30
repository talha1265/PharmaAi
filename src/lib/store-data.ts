import { unstable_cache, revalidatePath, revalidateTag } from "next/cache";
import { desc, eq, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  drugLicenses,
  medicines,
  pharmacists,
  stockAuditLogs,
  stores,
  type DrugLicense,
  type Medicine,
  type Pharmacist,
  type StockAuditLog,
  type Store,
} from "@/db/schema";

export interface PublicPortalData {
  configured: boolean;
  empty: boolean;
  error?: string;
  store: Store | null;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  medicines: Medicine[];
  auditLogs: StockAuditLog[];
}

export async function ensureStoreExtendedColumns() {
  const db = getDb();
  const statements = [
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS logo_url text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS hero_image_url text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS hero_title text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS hero_highlight text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS about_text text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS whatsapp_number text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS map_directions_url text DEFAULT ''`,
    sql`ALTER TABLE stores ADD COLUMN IF NOT EXISTS emergency_notice text DEFAULT ''`,
  ];
  for (const stmt of statements) {
    await db.execute(stmt);
  }
}

async function queryPortalFromDb(): Promise<PublicPortalData> {
  const db = getDb();
  let store: Store | undefined;
  try {
    [store] = await db.select().from(stores).limit(1);
  } catch (selectErr) {
    const msg =
      selectErr instanceof Error ? selectErr.message.toLowerCase() : "";
    if (msg.includes("does not exist") || msg.includes("column")) {
      await ensureStoreExtendedColumns();
      [store] = await db.select().from(stores).limit(1);
    } else {
      throw selectErr;
    }
  }

  if (!store) {
    return {
      configured: true,
      empty: true,
      store: null,
      licenses: [],
      pharmacists: [],
      medicines: [],
      auditLogs: [],
    };
  }

  const [storeLicenses, storePharmacists, storeMedicines, storeLogs] =
    await Promise.all([
      db
        .select()
        .from(drugLicenses)
        .where(eq(drugLicenses.storeId, store.id))
        .orderBy(drugLicenses.id),
      db
        .select()
        .from(pharmacists)
        .where(eq(pharmacists.storeId, store.id))
        .orderBy(desc(pharmacists.isPrimary), pharmacists.id),
      db
        .select()
        .from(medicines)
        .where(eq(medicines.storeId, store.id))
        .orderBy(medicines.brandName),
      db
        .select()
        .from(stockAuditLogs)
        .where(eq(stockAuditLogs.storeId, store.id))
        .orderBy(desc(stockAuditLogs.createdAt))
        .limit(12),
    ]);

  return {
    configured: true,
    empty: false,
    store,
    licenses: storeLicenses,
    pharmacists: storePharmacists,
    medicines: storeMedicines,
    auditLogs: storeLogs,
  };
}

export async function getPublicPortalData(): Promise<PublicPortalData> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      empty: true,
      store: null,
      licenses: [],
      pharmacists: [],
      medicines: [],
      auditLogs: [],
    };
  }

  try {
    return await queryPortalFromDb();
  } catch (err) {
    return {
      configured: true,
      empty: true,
      error: err instanceof Error ? err.message : "Database connection error",
      store: null,
      licenses: [],
      pharmacists: [],
      medicines: [],
      auditLogs: [],
    };
  }
}

const getCachedDbQuery = unstable_cache(
  async () => queryPortalFromDb(),
  ["public-portal-data"],
  { revalidate: 60, tags: ["portal-data"] }
);

function hydrateDates(data: PublicPortalData): PublicPortalData {
  if (!data.store) return data;
  return {
    ...data,
    store: {
      ...data.store,
      lastStockSyncedAt: new Date(data.store.lastStockSyncedAt),
      createdAt: new Date(data.store.createdAt),
      updatedAt: new Date(data.store.updatedAt),
    },
  };
}

export async function getCachedPublicPortalData(): Promise<PublicPortalData> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      empty: true,
      store: null,
      licenses: [],
      pharmacists: [],
      medicines: [],
      auditLogs: [],
    };
  }

  try {
    const data = await getCachedDbQuery();
    return hydrateDates(data);
  } catch (err) {
    return {
      configured: true,
      empty: true,
      error: err instanceof Error ? err.message : "Database connection error",
      store: null,
      licenses: [],
      pharmacists: [],
      medicines: [],
      auditLogs: [],
    };
  }
}

export function revalidatePortalCache() {
  try {
    revalidateTag("portal-data");
    revalidatePath("/");
    revalidatePath("/stock");
    revalidatePath("/licenses");
    revalidatePath("/pharmacists");
  } catch {
    // Safe fallback outside Next.js server request context
  }
}
