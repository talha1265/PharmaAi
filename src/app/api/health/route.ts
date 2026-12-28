import { NextResponse } from "next/server";
import { count } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { stores } from "@/db/schema";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      seeded: false,
    });
  }
  try {
    const db = getDb();
    const [{ value }] = await db.select({ value: count() }).from(stores);
    return NextResponse.json({
      configured: true,
      connected: true,
      seeded: value > 0,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        connected: false,
        seeded: false,
        error: err instanceof Error ? err.message : "Connection failed",
      },
      { status: 500 }
    );
  }
}
