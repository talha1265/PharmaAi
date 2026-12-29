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
import { useToast } from "./ui/ToastProvider";

interface StoreLocationMapSectionProps {
  store: Store;
  mapsUrl: string;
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

  const mapQuery = `${store.storeName}, ${store.addressLine1}, ${store.city}, ${store.district}, ${store.state} ${store.pincode}`;
  const embedSrc = `https://maps.google.com/maps?q=${encodeURIComponent(
    mapQuery
  )}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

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
                    href={`https://wa.me/${store.whatsappNumber.replace(/\D+/g, "")}`}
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

        {/* Right Interactive Google Map Embed */}
        <div className="relative min-h-[290px] bg-[#e9eff9] sm:min-h-[340px] lg:col-span-7">
          <iframe
            title={`${store.storeName} Location Map`}
            src={embedSrc}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-full min-h-[290px] w-full border-0 sm:min-h-[340px]"
          />
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="no-print absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-1.5 text-[11px] font-semibold text-[#081d48] shadow-md backdrop-blur-xs transition hover:border-[#104edf] hover:text-[#104edf]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#104edf]" />
            Open Full Map
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </section>
  );
}
