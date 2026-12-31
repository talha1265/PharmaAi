import dns from "node:dns";
import net from "node:net";
import { count } from "drizzle-orm";

try {
  dns.setDefaultResultOrder("ipv4first");
  if (typeof net.setDefaultAutoSelectFamily === "function") {
    net.setDefaultAutoSelectFamily(false);
  }
} catch {
  // Ignore
}
import { getDb } from "./index";
import {
  adminUsers,
  drugLicenses,
  medicines,
  pharmacists,
  stockAuditLogs,
  stores,
} from "./schema";
import {
  DEFAULT_LICENSES,
  DEFAULT_MEDICINES,
  DEFAULT_PHARMACISTS,
  DEFAULT_STORE,
} from "./seed-data";
import { hashPassword } from "../lib/auth";
import { deriveStockStatus } from "../lib/compliance";

export async function ensureSeeded(): Promise<{
  seeded: boolean;
  storeId: number;
  adminEmail: string;
}> {
  const db = getDb();

  const existingStores = await db.select().from(stores).limit(1);
  const adminEmail = process.env.ADMIN_EMAIL || "admin@balajimedicos.in";
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe@2026!";
  const adminName =
    process.env.ADMIN_NAME || "Mohd Faizan (Proprietor & Pharmacist)";

  const [{ value: adminCount }] = await db
    .select({ value: count() })
    .from(adminUsers);

  if (adminCount === 0) {
    await db.insert(adminUsers).values({
      name: adminName,
      email: adminEmail.toLowerCase(),
      passwordHash: hashPassword(adminPassword),
      role: "owner_admin",
    });
  }

  if (existingStores.length > 0) {
    return {
      seeded: false,
      storeId: existingStores[0].id,
      adminEmail,
    };
  }

  const [createdStore] = await db
    .insert(stores)
    .values({
      ...DEFAULT_STORE,
      lastStockSyncedAt: new Date(),
    })
    .returning();

  await db.insert(drugLicenses).values(
    DEFAULT_LICENSES.map((lic) => ({
      ...lic,
      storeId: createdStore.id,
    }))
  );

  await db.insert(pharmacists).values(
    DEFAULT_PHARMACISTS.map((ph) => ({
      ...ph,
      storeId: createdStore.id,
    }))
  );

  await db.insert(medicines).values(
    DEFAULT_MEDICINES.map((med) => ({
      ...med,
      storeId: createdStore.id,
      stockStatus: deriveStockStatus(med.stockQty),
      lastVerifiedAt: new Date(),
    }))
  );

  await db.insert(stockAuditLogs).values([
    {
      storeId: createdStore.id,
      actionType: "weekly_verification",
      summary:
        "Initial FSDA/OC/2026-27/3208 compliance portal initialized with 16 medicines, Form 20 & Form 21 licenses, and 2 UPPC registered pharmacists.",
      totalItems: DEFAULT_MEDICINES.length,
      performedBy: adminEmail,
    },
  ]);

  return {
    seeded: true,
    storeId: createdStore.id,
    adminEmail,
  };
}

// CLI execution entrypoint
if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].includes("seed")
) {
  import("dotenv")
    .then(({ default: dotenv }) => {
      dotenv.config({ path: ".env.local" });
      dotenv.config();
      return ensureSeeded();
    })
    .then((res) => {
      console.log("Database seed result:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
