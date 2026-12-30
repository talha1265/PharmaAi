"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Phone,
  Globe,
  Lock,
  Home,
  UserCheck,
  ShieldCheck,
  Package,
  QrCode,
  ClipboardList,
  X,
  Copy,
  Check,
  ArrowRight,
  ArrowUp,
} from "lucide-react";
import type { Store } from "@/db/schema";
import { dict, type Lang } from "@/lib/i18n";
import {
  buildPortalTargetUrl,
  resolveClientBaseUrl,
} from "@/lib/portal-url";
import { QrCodeDisplay } from "./QrCodeDisplay";
import { useToast } from "./ui/ToastProvider";

export type PublicRouteId =
  | "home"
  | "licenses"
  | "pharmacists"
  | "stock"
  | "audit"
  | "qr";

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
  const toast = useToast();
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [baseUrl, setBaseUrl] = useState(() =>
    resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl)
  );

  useEffect(() => {
    setBaseUrl(resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl));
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
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowQrModal(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const t = dict[lang];
  const currentPathMap: Record<PublicRouteId, string> = {
    home: "/",
    licenses: "/licenses",
    pharmacists: "/pharmacists",
    stock: "/stock",
    audit: "/audit",
    qr: "/qr",
  };
  const modalQrUrl = buildPortalTargetUrl(baseUrl, currentPathMap[activeRoute]);

  async function handleCopyQrUrl() {
    try {
      await navigator.clipboard.writeText(modalQrUrl);
      setCopiedUrl(true);
      toast.success("Portal URL copied");
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      toast.error("Unable to copy URL");
    }
  }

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
    {
      id: "audit",
      href: "/audit",
      label: lang === "hi" ? "ऑडिट" : "Audit",
    },
    { id: "qr", href: "/qr", label: "QR" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fb] pb-24 text-[#081d48] md:pb-0">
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
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          {/* Cross + Heart Brand Mark */}
          <Link
            href="/"
            className="flex min-w-0 shrink items-center gap-2.5 text-[#081d48]"
          >
            <svg
              viewBox="0 0 44 44"
              className="h-9 w-9 shrink-0 text-[#104edf] lg:h-10 lg:w-10"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M14 4Q14 1 17 1H27Q30 1 30 4V14H40Q43 14 43 17V27Q43 30 40 30H30V40Q30 43 27 43H17Q14 43 14 40V30H4Q1 30 1 27V17Q1 14 4 14H14Z"
              />
              <path
                fill="white"
                d="M22 30L14 22C9 16 17 11 22 17C27 11 35 16 30 22Z"
              />
            </svg>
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
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
              aria-label="Toggle language"
            >
              <Globe className="h-3.5 w-3.5 text-[#104edf]" />
              <span>{lang === "en" ? "हिंदी" : "EN"}</span>
            </button>

            <Link
              href="/admin"
              aria-label={t.adminLogin}
              className="no-print inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              <Lock className="h-3.5 w-3.5 text-[#506080]" />
              <span className="hidden lg:inline">{t.adminLogin}</span>
            </Link>

            <a
              href={`tel:${store.phone.replace(/\s+/g, "")}`}
              aria-label={t.callNow}
              className="no-print inline-flex h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-3.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:brightness-95 lg:h-10 lg:px-5 lg:text-sm"
            >
              <Phone className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
              <span className="hidden sm:inline">{t.callNow}</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">{children}</div>

      {/* Cohesive Footer with Dedicated Page Links */}
      <footer className="border-t border-slate-200 bg-white text-xs text-[#506080]">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <svg
                viewBox="0 0 44 44"
                className="h-8 w-8 shrink-0 text-[#104edf]"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M14 4Q14 1 17 1H27Q30 1 30 4V14H40Q43 14 43 17V27Q43 30 40 30H30V40Q30 43 27 43H17Q14 43 14 40V30H4Q1 30 1 27V17Q1 14 4 14H14Z"
                />
                <path
                  fill="white"
                  d="M22 30L14 22C9 16 17 11 22 17C27 11 35 16 30 22Z"
                />
              </svg>
              <div>
                <p className="text-sm font-bold text-[#081d48]">
                  {lang === "hi" && store.storeNameHi
                    ? store.storeNameHi
                    : store.storeName}
                </p>
                <p className="mt-0.5 text-[#506080]">
                  {store.addressLine1}, {store.city}, {store.district} –{" "}
                  {store.pincode} · {store.phone}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold text-[#081d48]">
              <Link href="/licenses" className="hover:text-[#104edf]">
                {t.navLicenses}
              </Link>
              <Link href="/pharmacists" className="hover:text-[#104edf]">
                {t.navPharmacists}
              </Link>
              <Link href="/stock" className="hover:text-[#104edf]">
                {t.navStock}
              </Link>
              <Link href="/audit" className="hover:text-[#104edf]">
                {t.navAudit}
              </Link>
              <Link href="/qr" className="hover:text-[#104edf]">
                QR Verify
              </Link>
              <a href="/api/public/stock-csv" className="hover:text-[#104edf]">
                {t.exportCsv}
              </a>
              <Link href="/admin" className="no-print hover:text-[#104edf]">
                {t.adminLogin}
              </Link>
            </div>
          </div>

          <div className="space-y-1 text-[11px] leading-relaxed text-[#506080]">
            <p className="font-bold text-[#081d48]">{t.disclaimerTitle}</p>
            <p>{t.disclaimerBody}</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Nav (Large h-6 w-6 icons, multi-page active routes) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 rounded-t-2xl border-t border-slate-200 bg-white/95 px-1.5 py-2 backdrop-blur-md shadow-[0_-6px_24px_rgba(8,29,72,0.08)] md:hidden"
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

        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition ${
            activeRoute === "qr"
              ? "bg-[#eef4ff] text-[#104edf]"
              : "text-[#104edf] active:bg-[#eef4ff]"
          }`}
        >
          <QrCode className="h-6 w-6" />
          <span>QR</span>
        </button>
      </nav>

      {/* Scroll-to-Top Floating Button */}
      {showTopBtn && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className="no-print fixed bottom-24 left-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#081d48] shadow-lg backdrop-blur-xs transition hover:-translate-y-0.5 hover:border-[#104edf] hover:text-[#104edf] md:bottom-6 md:left-auto md:right-6"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Auto-Domain Counter QR Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#081d48]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="animate-modal-in w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs font-semibold text-[#104edf]">
                  {store.fsdaCircularRef}
                </p>
                <h3 className="text-base font-bold text-[#081d48]">
                  {t.scanCounterQr}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#081d48]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-xl border border-slate-200/80 bg-[#f8faff] p-6 text-center">
              <QrCodeDisplay url={modalQrUrl} size={190} />
              <p className="mt-4 text-sm font-bold text-[#081d48]">
                {store.storeName}
              </p>
              <div className="mt-2 flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
                <p className="max-w-[230px] truncate font-mono text-xs text-[#081d48]">
                  {modalQrUrl}
                </p>
                <button
                  type="button"
                  onClick={handleCopyQrUrl}
                  className="shrink-0 rounded p-0.5 text-slate-400 hover:text-[#104edf]"
                  title={t.copy}
                >
                  {copiedUrl ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <Link
                href="/qr"
                onClick={() => setShowQrModal(false)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95"
              >
                Open Full QR Verification Page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
