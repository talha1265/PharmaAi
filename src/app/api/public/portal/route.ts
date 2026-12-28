import { NextResponse } from "next/server";
import { getPublicPortalData } from "@/lib/store-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getPublicPortalData();
  return NextResponse.json(data);
}
