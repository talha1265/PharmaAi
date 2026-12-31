import type { NextRequest } from "next/server";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

/**
 * Extracts best-effort client IP from trusted proxy headers.
 */
export function extractClientIp(req: NextRequest): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return "local";
}

/**
 * Validates that state-changing requests originate from the same host
 * to protect auth & admin mutations against cross-site CSRF.
 */
export function verifySameOriginRequest(req: NextRequest): {
  ok: boolean;
  reason?: string;
} {
  const fetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    return { ok: false, reason: "Cross-site requests are blocked." };
  }

  const hostHeader = (
    req.headers.get("x-forwarded-host") ??
    req.headers.get("host") ??
    ""
  )
    .split(",")[0]
    ?.trim()
    .toLowerCase();

  const origin = req.headers.get("origin")?.trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (hostHeader && originHost !== hostHeader) {
        return { ok: false, reason: "Request origin mismatch." };
      }
    } catch {
      return { ok: false, reason: "Malformed Origin header." };
    }
    return { ok: true };
  }

  const referer = req.headers.get("referer")?.trim();
  if (referer && hostHeader) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      if (refHost !== hostHeader) {
        return { ok: false, reason: "Request referer mismatch." };
      }
    } catch {
      return { ok: false, reason: "Malformed Referer header." };
    }
  }

  return { ok: true };
}
