export function normalizePortalBaseUrl(raw?: string | null): string {
  const trimmed = String(raw ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (
    trimmed.startsWith("localhost") ||
    trimmed.startsWith("127.0.0.1") ||
    /^\d+\.\d+\.\d+\.\d+/.test(trimmed)
  ) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

export function resolveServerBaseUrl(
  configuredBaseUrl: string | null | undefined,
  hostHeader: string | null,
  protoHeader: string | null
): string {
  const configured = normalizePortalBaseUrl(configuredBaseUrl);
  if (configured) return configured;

  if (hostHeader && hostHeader.trim()) {
    const cleanHost = hostHeader.trim();
    const isLocal =
      cleanHost.startsWith("localhost") || cleanHost.startsWith("127.0.0.1");
    const proto = protoHeader?.split(",")[0]?.trim() || (isLocal ? "http" : "https");
    return `${proto}://${cleanHost}`;
  }

  return normalizePortalBaseUrl(process.env.NEXT_PUBLIC_APP_URL) || "http://localhost:3000";
}

export function resolveClientBaseUrl(
  configuredBaseUrl?: string | null,
  ssrFallback?: string
): string {
  const configured = normalizePortalBaseUrl(configuredBaseUrl);
  if (configured) return configured;

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }

  return normalizePortalBaseUrl(ssrFallback) || "http://localhost:3000";
}

export function buildPortalTargetUrl(baseUrl: string, path = "/"): string {
  const cleanBase = normalizePortalBaseUrl(baseUrl) || "http://localhost:3000";
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return cleanPath === "/" ? cleanBase : `${cleanBase}${cleanPath}`;
}

export function buildWhatsAppNumber(rawPhoneOrWhatsapp?: string | null): string {
  const digits = String(rawPhoneOrWhatsapp ?? "").replace(/\D+/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildMedicineInquiryUrl(
  store: {
    storeName: string;
    whatsappNumber?: string | null;
    phone: string;
  },
  med: {
    brandName: string;
    genericSalt: string;
    packSize: string;
    mrp: string | number;
  }
): string {
  const num = buildWhatsAppNumber(store.whatsappNumber?.trim() || store.phone);
  if (!num) return "";
  const mrpNum = Number(med.mrp ?? 0);
  const mrpText = Number.isFinite(mrpNum) ? mrpNum.toFixed(2) : String(med.mrp);
  const message = `Hello ${store.storeName}, I would like to inquire about counter availability for *${med.brandName}* (${med.genericSalt}, ${med.packSize} · MRP ₹${mrpText}).`;
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}
