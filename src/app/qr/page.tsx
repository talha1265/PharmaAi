import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function QrPage() {
  redirect("/admin?tab=qr");
}
