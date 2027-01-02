"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  LocateFixed,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
} from "lucide-react";
import type { Store } from "@/db/schema";
import {
  buildWhatsAppNumber,
  extractCoordsFromMapUrl,
  latLngToTileCoords,
} from "@/lib/portal-url";
import { useToast } from "./ui/ToastProvider";

interface StoreLocationMapSectionProps {
  store: Store;
  mapsUrl: string;
}

const DEFAULT_LUCKNOW_COORDS = { lat: 26.8516, lng: 80.9459 };
const DEFAULT_KANPUR_COORDS = { lat: 26.467042, lng: 80.333844 };
const DEFAULT_INDIA_COORDS = { lat: 26.467042, lng: 80.333844 };
const TILE_OFFSETS_X = [-2, -1, 0, 1, 2];
const TILE_OFFSETS_Y = [-2, -1, 0, 1, 2];

function cleanStreetQuery(store: Store): string {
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
  return `${streetPart}, ${store.city}, ${store.state} ${store.pincode}`;
}

export function StoreLocationMapSection({
  store,
  mapsUrl,
}: StoreLocationMapSectionProps) {
  const toast = useToast();
  const [copiedAddr, setCopiedAddr] = useState(false);

  const initialCoords = useMemo(() => {
    const parsed = extractCoordsFromMapUrl(store.mapDirectionsUrl);
    if (parsed) return parsed;
    if (store.city.toLowerCase().includes("kanpur")) {
      return DEFAULT_KANPUR_COORDS;
    }
    if (store.city.toLowerCase().includes("lucknow")) {
      return DEFAULT_LUCKNOW_COORDS;
    }
    return DEFAULT_INDIA_COORDS;
  }, [store.mapDirectionsUrl, store.city]);

  const [coords, setCoords] = useState(initialCoords);
  const [zoom, setZoom] = useState(17);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [loadedTiles, setLoadedTiles] = useState<Record<string, boolean>>({});
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    setCoords(initialCoords);
    setPan({ x: 0, y: 0 });
  }, [initialCoords]);

  useEffect(() => {
    if (!isNearViewport) return;
    if (extractCoordsFromMapUrl(store.mapDirectionsUrl)) return;
    const controller = new AbortController();
    const queries = [
      cleanStreetQuery(store),
      `${store.city}, ${store.district}, ${store.state} ${store.pincode}`,
    ];

    async function geocodeAddress() {
      for (const q of queries) {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
            { signal: controller.signal }
          );
          if (!res.ok) continue;
          const items = (await res.json()) as Array<{
            lat?: string;
            lon?: string;
          }>;
          const first = items[0];
          const lat = Number(first?.lat);
          const lng = Number(first?.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setCoords({ lat, lng });
            return;
          }
        } catch {
          if (controller.signal.aborted) return;
        }
      }
    }

    geocodeAddress();
    return () => controller.abort();
  }, [store, isNearViewport]);

  const fullAddress = `${store.addressLine1}${
    store.addressLine2 ? `, ${store.addressLine2}` : ""
  }, ${store.city}, ${store.district}, ${store.state} - ${store.pincode}`;

  const tileInfo = useMemo(
    () => latLngToTileCoords(coords.lat, coords.lng, zoom),
    [coords.lat, coords.lng, zoom]
  );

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

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    setPan({
      x: Math.max(-140, Math.min(140, dragStartRef.current.origX + dx)),
      y: Math.max(-90, Math.min(90, dragStartRef.current.origY + dy)),
    });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current) {
      dragStartRef.current = null;
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }

  function changeZoom(delta: number) {
    setZoom((z) => Math.max(13, Math.min(18, z + delta)));
    setPan({ x: 0, y: 0 });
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
          rel="noopener noreferrer"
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
                  title="Copy full address"
                >
                  {copiedAddr ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-[#081d48]">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#104edf]" />
                <span className="font-medium">{store.openingHours}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <a
                  href={`tel:${store.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-2 font-semibold transition hover:text-[#104edf]"
                >
                  <Phone className="h-4 w-4 shrink-0 text-[#104edf]" />
                  {store.phone}
                </a>
                {store.whatsappNumber?.trim() && (
                  <a
                    href={`https://wa.me/${buildWhatsAppNumber(store.whatsappNumber)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 transition hover:text-emerald-800"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    WhatsApp Counter
                  </a>
                )}
              </div>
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
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              Open Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Right Full-Bleed Interactive Map Viewport (Zero Iframe Corner Clipping) */}
        <div ref={viewportRef} className="bg-[#f8faff] p-3.5 sm:p-5 lg:col-span-7">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative h-[320px] w-full touch-none select-none overflow-hidden rounded-2xl border border-slate-200/90 bg-[#e8effa] shadow-inner sm:h-[380px] ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {/* Architectural Vector Map Fallback Layer */}
            <svg
              viewBox="0 0 600 360"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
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
            </svg>

            {/* Full-Bleed OpenStreetMap Slippy Tile Grid */}
            {isNearViewport && (
              <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
                {TILE_OFFSETS_Y.map((dy) =>
                  TILE_OFFSETS_X.map((dx) => {
                    const y = tileInfo.tileY + dy;
                    if (y < 0 || y >= tileInfo.n) return null;
                    const x =
                      ((tileInfo.tileX + dx) % tileInfo.n + tileInfo.n) %
                      tileInfo.n;
                    const key = `${zoom}-${x}-${y}`;
                    const leftPx = (dx - tileInfo.fracX) * 256 + pan.x;
                    const topPx = (dy - tileInfo.fracY) * 256 + pan.y;

                    return (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={key}
                        src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        onLoad={() =>
                          setLoadedTiles((prev) =>
                            prev[key] ? prev : { ...prev, [key]: true }
                          )
                        }
                        style={{
                          position: "absolute",
                          left: `calc(50% + ${leftPx}px)`,
                          top: `calc(50% + ${topPx}px)`,
                          width: 256,
                          height: 256,
                          maxWidth: "none",
                          maxHeight: "none",
                          opacity: loadedTiles[key] ? 1 : 0,
                          transition: "opacity 180ms ease-out",
                        }}
                      />
                    );
                  })
                )}
              </div>
            )}

            {/* Pharmacy Location Marker Pin */}
            <div
              className="pointer-events-none absolute z-[2]"
              style={{
                left: `calc(50% + ${pan.x}px)`,
                top: `calc(50% + ${pan.y}px)`,
                transform: "translate(-50%, -100%)",
              }}
            >
              <div className="flex flex-col items-center">
                <span className="mb-1.5 max-w-[220px] truncate rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#081d48] shadow-md">
                  {store.storeName}
                </span>
                <div className="relative flex items-center justify-center">
                  <span className="animate-wa-beacon absolute h-8 w-8 rounded-full bg-[#104edf]/30" />
                  <span className="relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#104edf] text-white shadow-lg">
                    <MapPin className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </div>

            {/* Top-Right Interactive Map Controls */}
            <div className="no-print absolute right-3 top-3 z-[3] flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => changeZoom(1)}
                aria-label="Zoom in"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white/95 text-[#081d48] shadow-sm transition hover:border-[#104edf] hover:text-[#104edf]"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => changeZoom(-1)}
                aria-label="Zoom out"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white/95 text-[#081d48] shadow-sm transition hover:border-[#104edf] hover:text-[#104edf]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPan({ x: 0, y: 0 })}
                aria-label="Recenter map on pharmacy"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white/95 text-[#104edf] shadow-sm transition hover:border-[#104edf]"
              >
                <LocateFixed className="h-4 w-4" />
              </button>
            </div>

            {/* Bottom Floating City Pill & Open Full Map CTA */}
            <div className="no-print pointer-events-none absolute inset-x-3 bottom-3 z-[3] flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#081d48] shadow-md">
                <span className="h-2 w-2 rounded-full bg-[#104edf]" />
                <span>
                  {store.addressLine1.toLowerCase().includes("chaman ganj")
                    ? "Chaman Ganj, "
                    : ""}
                  {store.city} · PIN {store.pincode}
                </span>
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[9px] font-normal text-slate-400 hover:underline"
                >
                  © OSM
                </a>
              </div>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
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
