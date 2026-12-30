"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Phone,
  Globe,
  Lock,
  Home,
  UserCheck,
  ShieldCheck,
  Package,
  ArrowUp,
  Clock,
  MapPin,
  Mail,
  MessageCircle,
  Download,
  CheckCircle2,
} from "lucide-react";
import type { Store } from "@/db/schema";
import { dict, type Lang } from "@/lib/i18n";
import {
  buildWhatsAppNumber,
  resolveClientBaseUrl,
} from "@/lib/portal-url";
import { StoreBrandLogo } from "./StoreBrandLogo";

export type PublicRouteId =
  | "home"
  | "licenses"
  | "pharmacists"
  | "stock";

interface PublicShellProps {
  store: Store;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  activeRoute: PublicRouteId;
  initialBaseUrl?: string;
  children: React.ReactNode;
}

export function PublicShell({
  store,
  lang,
  onChangeLang,
  activeRoute,
  initialBaseUrl,
  children,
}: PublicShellProps) {
  const pathname = usePathname();
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    setIsNavigating(false);
  }, [pathname]);

  useEffect(() => {
    void resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl);
  }, [store.publicBaseUrl, initialBaseUrl]);

  useEffect(() => {
    function onScroll() {
      setShowTopBtn(window.scrollY > 420);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/") || href.startsWith("//") || href.startsWith("/api/")) {
        return;
      }
      const destPath = href.split("?")[0].split("#")[0];
      if (destPath && destPath !== pathname) {
        setIsNavigating(true);
      }
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [pathname]);

  useEffect(() => {
    if (!isNavigating) return;
    const timer = setTimeout(() => setIsNavigating(false), 8000);
    return () => clearTimeout(timer);
  }, [isNavigating]);

  const t = dict[lang];

  const navLinks: { id: PublicRouteId; href: string; label: string }[] = [
    { id: "home", href: "/", label: lang === "hi" ? "होम" : "Home" },
    {
      id: "licenses",
      href: "/licenses",
      label: lang === "hi" ? "लाइसेंस" : "Licenses",
    },
    {
      id: "pharmacists",
      href: "/pharmacists",
      label: lang === "hi" ? "फार्मासिस्ट" : "Pharmacists",
    },
    {
      id: "stock",
      href: "/stock",
      label: lang === "hi" ? "स्टॉक" : "Stock",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fb] pb-24 text-[#081d48] md:pb-0">
      {/* Live Route Transition Motion Bar */}
      {isNavigating && (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-[#dbe6fe]/60"
        >
          <div className="animate-progress-slide h-full w-1/2 rounded-full bg-gradient-to-r from-[#104edf] via-[#38bdf8] to-[#104edf]" />
        </div>
      )}

      {/* Subtle Top Regulatory Strip */}
      <div className="border-b border-slate-200/70 bg-[#f6f8fc] text-[#506080]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-1.5 text-[11px] sm:px-6 lg:px-10">
          <span className="truncate font-medium text-[#081d48]/80">
            {t.topDirectiveBadge}
          </span>
          <span className="hidden shrink-0 font-medium text-[#506080] sm:inline">
            {t.publicAccessNote}
          </span>
        </div>
      </div>

      {/* Clean Spacious Desktop & Mobile Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/98 shadow-[0_1px_10px_rgba(8,29,72,0.03)]">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Brand Logo + Store Name */}
          <Link
            href="/"
            className="flex min-w-0 shrink items-center gap-2.5 text-[#081d48]"
          >
            <StoreBrandLogo
              logoUrl={store.logoUrl}
              storeName={store.storeName}
              sizeClass="h-9 w-9 lg:h-10 lg:w-10"
            />
            <span className="truncate text-base font-extrabold tracking-tight text-[#081d48] sm:text-lg lg:text-[21px]">
              {lang === "hi" && store.storeNameHi
                ? store.storeNameHi
                : store.storeName}
            </span>
          </Link>

          {/* Open, Airy Desktop Multi-Page Navigation */}
          <nav
            aria-label="Primary pages"
            className="no-print hidden shrink-0 items-center gap-5 text-[13px] font-semibold md:flex lg:gap-7 lg:text-[15px]"
          >
            {navLinks.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`relative whitespace-nowrap py-1 transition-colors ${
                    isActive
                      ? "text-[#104edf] after:absolute after:-bottom-1 after:left-[20%] after:right-[20%] after:h-[3px] after:rounded-full after:bg-[#104edf]"
                      : "text-[#081d48]/80 hover:text-[#104edf]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-2 lg:gap-2.5">
            <button
              type="button"
              onClick={() => onChangeLang(lang === "en" ? "hi" : "en")}
              className="btn-press inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
              aria-label="Toggle language"
            >
              <Globe className="h-3.5 w-3.5 text-[#104edf]" />
              <span>{lang === "en" ? "हिंदी" : "EN"}</span>
            </button>

            <Link
              href="/admin"
              aria-label={t.adminLogin}
              className="no-print btn-press inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
            >
              <Lock className="h-3.5 w-3.5 text-[#506080]" />
              <span className="hidden lg:inline">{t.adminLogin}</span>
            </Link>

            <a
              href={`tel:${store.phone.replace(/\s+/g, "")}`}
              aria-label={t.callNow}
              className="no-print btn-press inline-flex h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-3.5 text-xs font-semibold text-white shadow-xs hover:brightness-95 lg:h-10 lg:px-5 lg:text-sm"
            >
              <Phone className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
              <span className="hidden sm:inline">{t.callNow}</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">{children}</div>

      {/* Refined Editorial Navy Footer */}
      <footer className="border-t-4 border-[#104edf] bg-[#081d48] text-slate-300">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid gap-8 border-b border-white/10 pb-8 lg:grid-cols-12 lg:gap-10">
            {/* Column 1: Brand Identity & Contact (5 cols) */}
            <div className="space-y-4 lg:col-span-5">
              <div className="flex items-start gap-3">
                <StoreBrandLogo
                  logoUrl={store.logoUrl}
                  storeName={store.storeName}
                  sizeClass="h-9 w-9"
                  svgColorClass="text-[#4f83ff]"
                />
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-blue-200">
                    {store.fsdaCircularRef}
                  </span>
                  <h2 className="mt-1.5 text-base font-extrabold text-white">
                    {lang === "hi" && store.storeNameHi
                      ? store.storeNameHi
                      : store.storeName}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Prop. {store.proprietorName}
                    {store.gstin ? ` · GSTIN ${store.gstin}` : ""}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300">
                <p className="flex items-start gap-2 leading-relaxed">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60a5fa]" />
                  <span>
                    {store.addressLine1}
                    {store.addressLine2 ? `, ${store.addressLine2}` : ""},{" "}
                    {store.city}, {store.district}, {store.state} –{" "}
                    {store.pincode}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#60a5fa]" />
                  <span>{store.openingHours}</span>
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-white transition hover:text-[#60a5fa]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#60a5fa]" />
                    {store.phone}
                  </a>
                  {store.whatsappNumber?.trim() && (
                    <a
                      href={`https://wa.me/${buildWhatsAppNumber(store.whatsappNumber)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 transition hover:text-emerald-200"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  {store.email && (
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <Mail className="h-3.5 w-3.5 text-[#60a5fa]" />
                      {store.email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Column 2: Quick Verification Links (3 cols) */}
            <div className="space-y-3 lg:col-span-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                {lang === "hi" ? "त्वरित सत्यापन" : "Public Registry"}
              </p>
              <ul className="space-y-2.5 text-xs font-medium">
                <li>
                  <Link href="/" className="transition hover:text-white">
                    {lang === "hi" ? "फार्मेसी होम" : "Store Overview"}
                  </Link>
                </li>
                <li>
                  <Link href="/licenses" className="transition hover:text-white">
                    {t.navLicenses}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/pharmacists"
                    className="transition hover:text-white"
                  >
                    {t.navPharmacists}
                  </Link>
                </li>
                <li>
                  <Link href="/stock" className="transition hover:text-white">
                    {t.navStock}
                  </Link>
                </li>
                <li>
                  <a
                    href="/api/public/stock-csv"
                    className="inline-flex items-center gap-1.5 text-blue-200 transition hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t.exportCsv}
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Jurisdiction & Counter Notice (4 cols) */}
            <div className="space-y-3.5 lg:col-span-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                {lang === "hi" ? "नियामक प्राधिकरण" : "Regulatory Compliance"}
              </p>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs leading-relaxed">
                <p className="font-semibold text-white">{store.fsdaDivision}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>In-Store Counter Dispensing Only · Zero E-Commerce</span>
                </div>
              </div>
              <div className="no-print flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                <span className="text-slate-400">
                  Store staff &amp; compliance updates
                </span>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-semibold text-white transition hover:bg-[#104edf] hover:border-[#104edf]"
                >
                  <Lock className="h-3 w-3" />
                  {t.adminLogin}
                </Link>
              </div>
            </div>
          </div>

          {/* Statutory Disclaimer & Bottom Metadata */}
          <div className="flex flex-col justify-between gap-3 pt-6 text-[11px] leading-relaxed text-slate-400 sm:flex-row sm:items-end">
            <div className="max-w-3xl space-y-1">
              <p className="font-bold text-slate-200">{t.disclaimerTitle}</p>
              <p>{t.disclaimerBody}</p>
            </div>
            <p className="shrink-0 font-mono text-[10px] text-slate-400">
              {store.city} · UP FSDA Verified Portal
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Nav (Large h-6 w-6 icons, multi-page active routes) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 rounded-t-2xl border-t border-slate-200 bg-white/98 px-1.5 py-2 shadow-[0_-6px_24px_rgba(8,29,72,0.08)] md:hidden"
      >
        {[
          {
            id: "home" as PublicRouteId,
            href: "/",
            label: lang === "hi" ? "होम" : "Home",
            icon: <Home className="h-6 w-6" />,
          },
          {
            id: "licenses" as PublicRouteId,
            href: "/licenses",
            label: lang === "hi" ? "लाइसेंस" : "License",
            icon: <ShieldCheck className="h-6 w-6" />,
          },
          {
            id: "pharmacists" as PublicRouteId,
            href: "/pharmacists",
            label: lang === "hi" ? "स्टाफ" : "Staff",
            icon: <UserCheck className="h-6 w-6" />,
          },
          {
            id: "stock" as PublicRouteId,
            href: "/stock",
            label: lang === "hi" ? "स्टॉक" : "Stock",
            icon: <Package className="h-6 w-6" />,
          },
        ].map((item) => {
          const isActive = activeRoute === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition ${
                isActive
                  ? "bg-[#eef4ff] text-[#104edf]"
                  : "text-[#506080] active:bg-slate-50"
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Scroll-to-Top Floating Button */}
      {showTopBtn && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className="no-print btn-press fixed bottom-24 left-4 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#081d48] shadow-lg hover:border-[#104edf] hover:text-[#104edf] md:bottom-24 md:left-auto md:right-7"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Fixed Floating WhatsApp Counter Button */}
      {(() => {
        const waDigits = buildWhatsAppNumber(
          store.whatsappNumber?.trim() || store.phone
        );
        if (!waDigits) return null;
        const waGreeting = `Hello ${store.storeName}, I would like to inquire about medicine availability and counter details.`;
        const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(waGreeting)}`;
        return (
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat with store on WhatsApp"
            className="no-print group fixed bottom-24 right-4 z-40 flex items-center gap-2.5 md:bottom-6 md:right-6"
          >
            <span className="pointer-events-none hidden translate-x-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#081d48] opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 sm:inline-flex">
              {lang === "hi" ? "WhatsApp काउंटर" : "WhatsApp Enquiry"}
            </span>
            <span className="btn-press relative flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-[#22c55e] via-[#10b981] to-[#059669] text-white shadow-[0_10px_28px_rgba(16,185,129,0.45)] ring-2 ring-white/90 sm:h-14 sm:w-14">
              {/* Top-right pulsing online beacon matching floating UI */}
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center">
                <span className="animate-wa-beacon absolute h-full w-full rounded-full bg-[#22c55e]" />
                <span className="relative h-3 w-3 rounded-full border-2 border-white bg-[#16a34a]" />
              </span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6 transition-transform duration-200 group-hover:scale-110"
                aria-hidden="true"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </span>
          </a>
        );
      })()}
    </div>
  );
}
