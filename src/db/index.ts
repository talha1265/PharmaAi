import dns from "node:dns";
import net from "node:net";
import { neon } from "@neondatabase/serverless";
import { drizzle, NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Prefer IPv4 where IPv6 routes time out on Windows networks
try {
  dns.setDefaultResultOrder("ipv4first");
  if (typeof net.setDefaultAutoSelectFamily === "function") {
    net.setDefaultAutoSelectFamily(false);
  }
} catch {
  // Ignore in Edge runtimes
}

export type DbInstance = NeonHttpDatabase<typeof schema>;

let cachedDb: DbInstance | null = null;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  if (url.includes("ep-example.region.aws.neon.tech")) return false;
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "DATABASE_URL is not configured. Please set a valid Neon PostgreSQL connection string in .env.local."
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export function getDb(): DbInstance {
  if (!isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError();
  }
  if (!cachedDb) {
    const sql = neon(process.env.DATABASE_URL!);
    cachedDb = drizzle(sql, { schema });
  }
  return cachedDb;
}
