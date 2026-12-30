"use client";

import { useState } from "react";
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Navigation,
  Phone,
  MessageCircle,
} from "lucide-react";
import type { Store } from "@/db/schema";
import { buildWhatsAppNumber } from "@/lib/portal-url";
import { useToast } from "./ui/ToastProvider";

interface StoreLocationMapSectionProps {
  store: Store;
  mapsUrl: string;
}

function buildMapEmbedSrc(store: Store): string {
  const customUrl = store.mapDirectionsUrl?.trim() ?? "";

  // If admin pasted a direct Google Maps Embed URL
  if (customUrl.includes("/maps/embed")) {
    return customUrl;
  }

  // If admin pasted a Google Maps link with @lat,lng coordinates
  const coordMatch = customUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (coordMatch) {
    return `https://www.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}&z=16&output=embed`;
  }

  // Strip shop/floor prefixes iteratively so Google Maps geocodes the street/landmark accurately
  const cleanStreet = store.addressLine1
    .split(",")
    .map((part) => part.trim())
    .filter(
      (part) =>
        part &&
        !/^(shop|store|stall|plot|room|unit|booth|ground|first|second|third|basement)\b/i.test(
          part
        )
    )
    .join(", ");
  const streetPart = cleanStreet || store.addressLine1;
  const query = `${streetPart}, ${store.city}, ${store.district}, ${store.state} ${store.pincode}`;
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`;
}

export function StoreLocationMapSection({
  store,
  mapsUrl,
}: StoreLocationMapSectionProps) {
  const toast = useToast();
  const [copiedAddr, setCopiedAddr] = useState(false);

  const fullAddress = `${store.addressLine1}${
    store.addressLine2 ? `, ${store.addressLine2}` : ""
  }, ${store.city}, ${store.district}, ${store.state} - ${store.pincode}`;

  const embedSrc = buildMapEmbedSrc(store);

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(`${store.storeName}, ${fullAddress}`);
      setCopiedAddr(true);
      toast.success("Store address copied");
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      toast.error("Unable to copy address");
    }
  }

  return (
    <section
      id="location-map"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#081d48]">
              Visit Our Licensed Premises &amp; Map
            </h2>
            <p className="text-xs text-[#506080]">
              Direct counter collection with pharmacist supervision —{" "}
              {store.city}, {store.district}
            </p>
          </div>
        </div>

        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="no-print inline-flex w-fit items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95"
        >
          <Navigation className="h-3.5 w-3.5" />
          Get Directions
        </a>
      </div>

      <div className="grid lg:grid-cols-12">
        {/* Left Premises Info Column */}
        <div className="flex flex-col justify-between gap-5 border-b border-slate-100 p-5 sm:p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                In-Store Counter Open
              </span>
              <h3 className="mt-2 text-lg font-extrabold text-[#081d48]">
                {store.storeName}
              </h3>
              {store.aboutText && store.aboutText.trim() && (
                <p className="mt-1 text-xs leading-relaxed text-[#506080]">
                  {store.aboutText.trim()}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Licensed Address
                  </p>
                  <p className="mt-1 font-medium leading-relaxed text-[#081d48]">
                    {fullAddress}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="no-print shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-[#104edf] hover:text-[#104edf]"
                  title="Copy address"
                >
                  {copiedAddr ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-[#506080]">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#104edf]" />
                <span className="font-semibold text-[#081d48]">
                  {store.openingHours}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#104edf]" />
                <a
                  href={`tel:${store.phone.replace(/\s+/g, "")}`}
                  className="font-semibold text-[#081d48] hover:text-[#104edf]"
                >
                  {store.phone}
                </a>
              </div>
              {store.whatsappNumber && store.whatsappNumber.trim() && (
                <div className="flex items-center gap-2.5">
                  <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                  <a
                    href={`https://wa.me/${buildWhatsAppNumber(store.whatsappNumber)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#081d48] hover:text-emerald-700"
                  >
                    WhatsApp: {store.whatsappNumber.trim()}
                  </a>
                </div>
              )}
              {store.email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#104edf]" />
                  <span className="break-all font-medium">{store.email}</span>
                </div>
              )}
            </div>
          </div>

          <div className="no-print flex flex-wrap gap-2 pt-2">
            <a
              href={`tel:${store.phone.replace(/\s+/g, "")}`}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2.5 text-xs font-semibold text-white transition hover:brightness-95"
            >
              <Phone className="h-3.5 w-3.5" />
              Call Counter
            </a>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              Open Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Right Framed Interactive Map Panel */}
        <div className="bg-[#f8faff] p-3.5 sm:p-5 lg:col-span-7">
          <div className="relative h-[300px] w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-[#e8effa] shadow-inner sm:h-[360px]">
            {/* Crisp Architectural Street Map Fallback Underlay */}
            <svg
              viewBox="0 0 600 360"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            >
              <rect width="600" height="360" fill="#EDF3FD" />
              <g stroke="#FFFFFF" strokeWidth="10">
                <line x1="0" y1="90" x2="600" y2="120" />
                <line x1="0" y1="220" x2="600" y2="195" />
                <line x1="140" y1="0" x2="175" y2="360" />
                <line x1="390" y1="0" x2="355" y2="360" />
              </g>
              <g stroke="#DBE7FA" strokeWidth="4">
                <line x1="0" y1="155" x2="600" y2="155" />
                <line x1="270" y1="0" x2="270" y2="360" />
              </g>
              <circle cx="300" cy="170" r="34" fill="#104EDF" opacity="0.12" />
              <circle cx="300" cy="170" r="14" fill="#104EDF" />
              <path d="M297 163h6v4h4v6h-4v4h-6v-4h-4v-6h4z" fill="#FFFFFF" />
            </svg>

            <iframe
              title={`${store.storeName} Location Map`}
              src={embedSrc}
              width="100%"
              height="100%"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="absolute inset-0 z-[1] block h-full w-full border-0"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                border: 0,
                display: "block",
              }}
            />

            {/* Floating Store Pin Pill */}
            <div className="no-print pointer-events-none absolute inset-x-3 bottom-3 z-[2] flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-1.5 text-[11px] font-semibold text-[#081d48] shadow-md backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-[#104edf]" />
                <span>
                  {store.city} · PIN {store.pincode}
                </span>
              </div>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#081d48] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-md transition hover:bg-[#104edf]"
              >
                Open Full Map
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
