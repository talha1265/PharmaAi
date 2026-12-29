"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  FileText,
  Search,
  Download,
  QrCode,
  Globe,
  Lock,
  X,
  ExternalLink,
  Copy,
  Check,
  Printer,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  UserCheck,
  Package,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Home,
  FileCheck2,
  ClipboardList,
  Eye,
  RefreshCw,
  FileSpreadsheet,
  Store as StoreIcon,
} from "lucide-react";
import type {
  DrugLicense,
  Medicine,
  Pharmacist,
  StockAuditLog,
  Store,
} from "@/db/schema";
import {
  formatExpiryMonth,
  formatIndianDate,
  formatIndianDateTime,
  formatINR,
  getDaysUntilDate,
  getLicenseValidityState,
  getScheduleOption,
  getWeeklyComplianceInfo,
} from "@/lib/compliance";
import { dict, type Lang } from "@/lib/i18n";
import { QrCodeDisplay } from "./QrCodeDisplay";
import { DocumentPreviewModal } from "./DocumentPreviewModal";
import {
  CertificateSealWatermark,
  LicenseValidityMeter,
  PublicStockHealthStrip,
  ScheduleDistributionStrip,
} from "./PublicStorefrontGraphics";
import { useToast } from "./ui/ToastProvider";

interface PublicStorefrontProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  medicines: Medicine[];
  auditLogs: StockAuditLog[];
}

type SortOption = "name" | "mrp_asc" | "mrp_desc" | "qty_desc";

export function PublicStorefront({
  store,
  licenses,
  pharmacists,
  medicines,
  auditLogs,
}: PublicStorefrontProps) {
  const toast = useToast();
  const [lang, setLang] = useState<Lang>("en");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [scheduleFilter, setScheduleFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);
  const [showQrModal, setShowQrModal] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DrugLicense | null>(null);
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>("overview");

  const t = dict[lang];
  const weekly = getWeeklyComplianceInfo(store.lastStockSyncedAt);
  const showPtrPtc =
    store.storeType === "hospital" || store.showWholesalePricing;

  const publicUrl = useMemo(() => {
    if (store.publicBaseUrl && store.publicBaseUrl.trim()) {
      return store.publicBaseUrl.trim();
    }
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return "https://pharmacy-portal.in";
  }, [store.publicBaseUrl]);

  const mapsUrl = useMemo(() => {
    const addr = `${store.storeName}, ${store.addressLine1}, ${store.city}, ${store.district}, ${store.state} ${store.pincode}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
  }, [store]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowQrModal(false);
        setPreviewDoc(null);
        setSelectedMed(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const sectionIds = [
      "overview",
      "pharmacists",
      "licenses",
      "stock",
      "audit",
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0.05 }
    );
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  async function copyText(key: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied`);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  }

  const schedules = useMemo(
    () => Array.from(new Set(medicines.map((m) => m.scheduleType))).sort(),
    [medicines]
  );

  const categories = useMemo(
    () => Array.from(new Set(medicines.map((m) => m.category))).sort(),
    [medicines]
  );

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== "all" ||
    scheduleFilter !== "all" ||
    categoryFilter !== "all" ||
    sortBy !== "name";

  const filteredMedicines = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = medicines.filter((m) => {
      if (statusFilter !== "all" && m.stockStatus !== statusFilter) {
        return false;
      }
      if (scheduleFilter !== "all" && m.scheduleType !== scheduleFilter) {
        return false;
      }
      if (categoryFilter !== "all" && m.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.brandName.toLowerCase().includes(q) ||
        m.genericSalt.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.batchNumber ?? "").toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === "mrp_asc") {
      sorted.sort((a, b) => Number(a.mrp) - Number(b.mrp));
    } else if (sortBy === "mrp_desc") {
      sorted.sort((a, b) => Number(b.mrp) - Number(a.mrp));
    } else if (sortBy === "qty_desc") {
      sorted.sort((a, b) => b.stockQty - a.stockQty);
    } else {
      sorted.sort((a, b) => a.brandName.localeCompare(b.brandName));
    }
    return sorted;
  }, [medicines, query, statusFilter, scheduleFilter, categoryFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, scheduleFilter, categoryFilter, sortBy, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredMedicines.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedMedicines = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredMedicines.slice(start, start + pageSize);
  }, [filteredMedicines, safePage, pageSize]);

  const stockStats = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const m of medicines) {
      if (m.stockStatus === "in_stock") inStock++;
      else if (m.stockStatus === "low_stock") lowStock++;
      else outOfStock++;
    }
    return { total: medicines.length, inStock, lowStock, outOfStock };
  }, [medicines]);

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setScheduleFilter("all");
    setCategoryFilter("all");
    setSortBy("name");
  }

  const activeLicenseCount = useMemo(
    () =>
      licenses.filter(
        (l) => getLicenseValidityState(l.expiryDate, l.status) === "active"
      ).length,
    [licenses]
  );

  const onDutyPharmacistCount = useMemo(
    () => pharmacists.filter((p) => p.isOnDuty).length,
    [pharmacists]
  );

  const previewMeta = useMemo(() => {
    if (!previewDoc) return null;
    const validity = getLicenseValidityState(
      previewDoc.expiryDate,
      previewDoc.status
    );
    const daysLeft = getDaysUntilDate(previewDoc.expiryDate);
    const statusLabel =
      validity === "active"
        ? daysLeft !== null && daysLeft > 0
          ? `Active · ${daysLeft}d left`
          : "Active"
        : validity === "expiring_soon"
          ? `Expiring (${daysLeft}d)`
          : validity === "renewal_pending"
            ? "Renewal Pending"
            : "Expired";
    const statusTone: "emerald" | "amber" | "rose" =
      validity === "active"
        ? "emerald"
        : validity === "expired"
          ? "rose"
          : "amber";
    return { statusLabel, statusTone };
  }, [previewDoc]);

  return (
    <div
      id="home"
      className="flex min-h-screen flex-col bg-white pb-24 text-[#081d48] md:pb-0"
    >
      {/* Top Regulatory Bar */}
      <div className="bg-[#081d48] text-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6">
          <span className="truncate font-medium text-white">
            {t.topDirectiveBadge}
          </span>
          <span className="hidden shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-blue-100 sm:inline">
            {t.publicAccessNote}
          </span>
        </div>
      </div>

      {/* Unified Sticky Header with Pill Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-[0_1px_12px_rgba(8,29,72,0.04)]">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Cross + Heart Brand Mark */}
          <a
            href="#home"
            onClick={() => setActiveSection("overview")}
            className="flex min-w-0 items-center gap-2.5"
          >
            <svg
              viewBox="0 0 44 44"
              className="h-9 w-9 shrink-0 text-[#104edf]"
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
            <div className="min-w-0">
              <p className="truncate text-base font-extrabold tracking-tight text-[#081d48] sm:text-lg">
                {lang === "hi" && store.storeNameHi
                  ? store.storeNameHi
                  : store.storeName}
              </p>
              <p className="hidden truncate text-[11px] font-medium text-[#506080] sm:block">
                {store.city}, {store.state} · {store.fsdaCircularRef}
              </p>
            </div>
          </a>

          {/* Center Segmented Nav Links */}
          <nav
            aria-label="Primary sections"
            className="no-print hidden items-center gap-0.5 rounded-full border border-slate-200/80 bg-[#f4f7ff] p-1 lg:flex"
          >
            {[
              { id: "overview", label: t.navOverview },
              { id: "pharmacists", label: t.navPharmacists },
              { id: "licenses", label: t.navLicenses },
              { id: "stock", label: t.navStock },
              { id: "audit", label: t.navAudit },
            ].map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setActiveSection(item.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? "bg-white text-[#104edf] shadow-xs"
                      : "text-[#506080] hover:text-[#081d48]"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Segmented EN / हिंदी Switcher */}
            <div className="inline-flex h-9 items-center rounded-full border border-slate-200 bg-[#f4f7ff] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === "en"
                    ? "bg-white text-[#104edf] shadow-xs"
                    : "text-[#506080] hover:text-[#081d48]"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("hi")}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === "hi"
                    ? "bg-white text-[#104edf] shadow-xs"
                    : "text-[#506080] hover:text-[#081d48]"
                }`}
              >
                हिंदी
              </button>
            </div>

            <a
              href={`tel:${store.phone.replace(/\s+/g, "")}`}
              aria-label={t.callNow}
              className="no-print inline-flex h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-3 text-xs font-semibold text-white transition hover:brightness-95 sm:px-4"
            >
              <Phone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.callNow}</span>
            </a>

            <Link
              href="/admin"
              className="no-print inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.adminLogin}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Storefront Banner + Curved White Arch */}
      <div className="relative w-full overflow-hidden bg-[#dce8ff]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={store.heroImageUrl?.trim() || "default-hero"}
          src={store.heroImageUrl?.trim() || "/images/pharmacy-storefront.svg"}
          alt={`${store.storeName} storefront`}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = "1";
              img.src = "/images/pharmacy-storefront.svg";
            }
          }}
          className="block h-[220px] w-full object-cover object-center sm:h-[320px] lg:h-[360px]"
        />
        <svg
          viewBox="0 0 1000 50"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px left-0 h-[6vw] min-h-[26px] w-full sm:h-[4vw]"
        >
          <path fill="#ffffff" d="M0 0Q500 96 1000 0V50H0Z" />
        </svg>
      </div>

      {/* Centered Bold Editorial Hero Intro with Subtle Dot-Grid Texture */}
      <section className="relative overflow-hidden bg-white px-4 pb-10 pt-6 text-center sm:px-6 sm:pb-14 sm:pt-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(#104edf22_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        />
        <div className="relative mx-auto max-w-4xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#104edf]">
            {store.storeType === "hospital"
              ? t.hospitalStoreBadge
              : t.retailStoreBadge}{" "}
            · {store.fsdaCircularRef}
          </p>

          <h1 className="mt-3 text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-[#081d48] sm:text-6xl lg:text-[68px]">
            <span>{t.heroLine1}</span>
            <em className="block not-italic text-[#104edf]">
              {t.heroLine2}
            </em>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#506080] sm:text-base">
            <strong className="font-semibold text-[#081d48]">
              {lang === "hi" && store.storeNameHi
                ? store.storeNameHi
                : store.storeName}
            </strong>{" "}
            — {store.addressLine1}
            {store.addressLine2 ? `, ${store.addressLine2}` : ""}, {store.city},{" "}
            {store.district} ({store.pincode})
          </p>

          {/* Rounded Pill Hero CTAs */}
          <div className="no-print mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#stock"
              className="inline-flex items-center gap-2 rounded-full bg-[#104edf] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:brightness-95"
            >
              <Package className="h-4 w-4" />
              {t.medicineStockBtn} ({medicines.length})
            </a>

            <a
              href="#licenses"
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#104edf] bg-white px-6 py-3 text-sm font-semibold text-[#104edf] transition hover:-translate-y-0.5 hover:bg-blue-50/50"
            >
              <ShieldCheck className="h-4 w-4" />
              {t.drugLicenceBtn}
            </a>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#081d48] transition hover:-translate-y-0.5 hover:border-[#104edf] hover:text-[#104edf]"
            >
              <QrCode className="h-4 w-4" />
              {t.scanCounterQr}
            </button>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#081d48] transition hover:-translate-y-0.5 hover:border-[#104edf] hover:text-[#104edf]"
            >
              <MapPin className="h-4 w-4" />
              {t.directions}
            </a>
          </div>

          {/* Crisp 3-Point Trust Strip */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#506080]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Form 20 / 21 Verified
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-[#104edf]" />
              UPPC Registered Pharmacist
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Zero E-Commerce · In-Store Only
            </span>
          </div>
        </div>
      </section>

      <main className="w-full flex-1 bg-[#f7f8fb] py-8 sm:py-10">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
          {/* 1. Store Overview & Live Compliance Snapshot */}
          <section
            id="overview"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold ${
                    weekly.state === "compliant"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : weekly.state === "due_soon"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {weekly.state === "compliant" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ) : weekly.state === "due_soon" ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-rose-600" />
                  )}
                  {weekly.state === "compliant"
                    ? t.compliantLabel
                    : weekly.state === "due_soon"
                      ? t.dueSoonLabel
                      : t.overdueLabel}
                </span>

                <span className="text-[#506080]">
                  {t.lastStockSync}:{" "}
                  <strong className="font-semibold text-[#081d48]">
                    {formatIndianDateTime(store.lastStockSyncedAt)}
                  </strong>
                </span>
              </div>

              <div className="no-print flex items-center gap-3 text-xs">
                <span className="tabular-nums text-[#506080]">
                  {t.nextSyncDue}:{" "}
                  <strong className="text-[#081d48]">
                    {weekly.daysRemaining} {t.days}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf] sm:inline-flex"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {t.printSummary}
                </button>
              </div>
            </div>

            {/* 4-Metric Live Verification Strip */}
            <div className="grid grid-cols-2 gap-3 border-b border-slate-100 p-4 sm:p-6 lg:grid-cols-4">
              <a
                href="#licenses"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatLicenses}
                </p>
                <p className="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {activeLicenseCount}/{licenses.length}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                  Form 20 / 21 Active
                </p>
              </a>

              <a
                href="#pharmacists"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatPharmacists}
                </p>
                <p className="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {onDutyPharmacistCount}/{pharmacists.length}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#506080]">
                  {t.onDutyNow}
                </p>
              </a>

              <a
                href="#stock"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatMedicines}
                </p>
                <p className="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {stockStats.inStock}/{stockStats.total}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#506080]">
                  {t.inStock}
                </p>
              </a>

              <a
                href="#audit"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatDistrict}
                </p>
                <p className="mt-1.5 truncate text-lg font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {store.district}
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-[#506080]">
                  {store.storeType === "hospital"
                    ? "Hospital Pharmacy"
                    : "Retail Pharmacy"}
                </p>
              </a>
            </div>

            {/* Visual Stock Availability Ring & 7-Day Verification Cycle Meter */}
            <PublicStockHealthStrip
              total={stockStats.total}
              inStock={stockStats.inStock}
              lowStock={stockStats.lowStock}
              outOfStock={stockStats.outOfStock}
              weekly={weekly}
              onFilterStatus={(status) => {
                setStatusFilter(status);
                document
                  .getElementById("stock")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            />

            <dl className="grid divide-y divide-slate-100 text-xs sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.proprietor}
                </dt>
                <dd className="mt-1.5 text-sm font-bold text-[#081d48]">
                  {store.proprietorName}
                </dd>
                <dd className="mt-1 text-[#506080]">
                  {store.constitution}
                  {store.gstin ? ` · GSTIN ${store.gstin}` : ""}
                </dd>
              </div>

              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.openingHours}
                </dt>
                <dd className="mt-1.5 text-sm font-bold text-[#081d48]">
                  {store.openingHours}
                </dd>
                <dd className="mt-1 flex items-center gap-1 text-[#506080]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#104edf]" />
                  <span>
                    {store.city}, {store.pincode}
                  </span>
                </dd>
              </div>

              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.contact}
                </dt>
                <dd className="mt-1.5 text-sm font-bold text-[#081d48]">
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="transition hover:text-[#104edf]"
                  >
                    {store.phone}
                  </a>
                </dd>
                {store.email && (
                  <dd className="mt-1 flex items-center gap-1 break-all text-[#506080]">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#104edf]" />
                    <span>{store.email}</span>
                  </dd>
                )}
              </div>

              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.fsdaDivision}
                </dt>
                <dd className="mt-1.5 font-semibold leading-relaxed text-[#081d48]">
                  {store.fsdaDivision}
                </dd>
              </div>
            </dl>
          </section>

          {/* 2. Registered Pharmacists On-Duty */}
          <section
            id="pharmacists"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#081d48]">
                    {t.pharmacistSectionTitle}
                  </h2>
                  <p className="text-xs text-[#506080]">
                    {t.pharmacistSectionSub}
                  </p>
                </div>
              </div>

              <a
                href="https://uppc.in"
                target="_blank"
                rel="noreferrer"
                className="no-print inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#104edf] transition hover:border-[#104edf]"
              >
                {t.verifyUppc}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
              {pharmacists.map((ph) => {
                const isCopied = copiedKey === `ph-${ph.id}`;
                return (
                  <div
                    key={ph.id}
                    className="flex flex-col justify-between gap-4 overflow-hidden rounded-xl border border-slate-200/80 border-t-[3px] border-t-[#104edf] bg-white p-4 transition hover:border-slate-300"
                  >
                    <div className="flex items-start gap-4">
                      <div className="relative h-24 w-20 shrink-0">
                        <div className="h-full w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ph.photoUrl || "/images/pharmacist-1.svg"}
                            alt={ph.fullName}
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        {ph.isOnDuty && (
                          <span
                            className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white bg-emerald-500 shadow-xs"
                            title={t.onDutyNow}
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#081d48] sm:text-base">
                            {ph.fullName}
                          </h3>
                          {ph.isOnDuty && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                              {t.onDutyNow}
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-xs font-medium text-[#506080]">
                          {ph.qualification}
                        </p>

                        {ph.isPrimary && (
                          <span className="mt-2 inline-flex items-center rounded-full bg-[#eef4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#104edf]">
                            {t.primaryInCharge}
                          </span>
                        )}
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/70 bg-[#f8faff] p-3 text-xs sm:grid-cols-3">
                      <div className="col-span-2 sm:col-span-1">
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {t.uppcReg}
                        </dt>
                        <dd className="mt-0.5 flex items-center gap-1">
                          <span className="font-mono font-bold text-[#081d48]">
                            {ph.uppcRegNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `ph-${ph.id}`,
                                ph.uppcRegNumber,
                                "UPPC Registration No."
                              )
                            }
                            className="no-print rounded p-0.5 text-slate-400 hover:bg-white hover:text-[#104edf]"
                            title={t.copy}
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </dd>
                      </div>

                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {t.validTill}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[#081d48]">
                          {formatIndianDate(ph.regValidUpto)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {t.dutyShift}
                        </dt>
                        <dd className="mt-0.5 font-medium text-[#506080]">
                          {ph.dutyShift}
                        </dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Statutory Drug Licenses (Balanced 2-Column Certificate Cards) */}
          <section
            id="licenses"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
          >
            <div className="flex flex-col justify-between gap-2 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#081d48]">
                    {t.licensesSectionTitle}
                  </h2>
                  <p className="text-xs text-[#506080]">
                    {t.licensesSectionSub}
                  </p>
                </div>
              </div>

              <span className="tabular-nums inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <FileCheck2 className="h-3.5 w-3.5" />
                {activeLicenseCount}/{licenses.length} Valid
              </span>
            </div>

            <div className="grid gap-4 p-4 md:grid-cols-2 sm:p-6">
              {licenses.map((lic) => {
                const validity = getLicenseValidityState(
                  lic.expiryDate,
                  lic.status
                );
                const daysLeft = getDaysUntilDate(lic.expiryDate);
                const isCopied = copiedKey === `lic-${lic.id}`;
                const statusBadgeText =
                  validity === "active"
                    ? daysLeft !== null && daysLeft > 0
                      ? `Active (${daysLeft}d left)`
                      : "Active"
                    : validity === "expiring_soon"
                      ? `Expiring (${daysLeft}d)`
                      : validity === "renewal_pending"
                        ? "Renewal Pending"
                        : "Expired";

                return (
                  <article
                    key={lic.id}
                    className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200/90 border-t-[3px] border-t-[#104edf] bg-white p-5 transition hover:border-slate-300"
                  >
                    <CertificateSealWatermark />
                    <div className="relative">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-full bg-[#eef4ff] px-3 py-1 font-mono text-xs font-bold uppercase text-[#104edf]">
                          {lic.formType}
                        </span>

                        <span
                          className={`tabular-nums inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            validity === "active"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : validity === "expired"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              validity === "active"
                                ? "bg-emerald-600"
                                : validity === "expired"
                                  ? "bg-rose-600"
                                  : "bg-amber-500"
                            }`}
                          />
                          {statusBadgeText}
                        </span>
                      </div>

                      <h3 className="mt-3 text-sm font-bold leading-snug text-[#081d48]">
                        {lic.formTitle}
                      </h3>

                      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200/70 bg-[#f8faff] p-3.5 text-xs sm:grid-cols-3">
                        <div className="col-span-2 sm:col-span-1">
                          <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.licenseNumber}
                          </dt>
                          <dd className="mt-1 flex items-center gap-1.5">
                            <span className="break-all font-mono font-bold text-[#081d48]">
                              {lic.licenseNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  `lic-${lic.id}`,
                                  lic.licenseNumber,
                                  `${lic.formType} license number`
                                )
                              }
                              className="no-print shrink-0 rounded p-1 text-slate-400 hover:bg-white hover:text-[#104edf]"
                              title={t.copy}
                            >
                              {isCopied ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </dd>
                        </div>

                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.issueDate}
                          </dt>
                          <dd className="mt-1 font-semibold text-[#081d48]">
                            {formatIndianDate(lic.issueDate)}
                          </dd>
                        </div>

                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.validUpto}
                          </dt>
                          <dd className="mt-1 font-semibold text-[#081d48]">
                            {formatIndianDate(lic.expiryDate)}
                          </dd>
                        </div>
                      </dl>

                      <LicenseValidityMeter
                        formType={lic.formType}
                        issueDate={lic.issueDate}
                        expiryDate={lic.expiryDate}
                        status={validity}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs">
                      <span className="min-w-0 flex-1 text-[#506080]">
                        {t.issuedBy}:{" "}
                        <span className="font-medium text-[#081d48]">
                          {lic.issuingAuthority}
                        </span>
                      </span>

                      {lic.documentUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(lic)}
                          className="no-print inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-1.5 text-xs font-semibold text-white transition hover:brightness-95"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {t.viewCopy}
                        </button>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-500">
                          <FileText className="h-3 w-3" />
                          Scan Pending
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 4. Medicine Stock Register */}
          <section
            id="stock"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
          >
            <div className="border-b border-slate-200/80 bg-[#f8faff] px-4 py-4 sm:px-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                    <Package className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#081d48]">
                      {t.stockSectionTitle}
                    </h2>
                    <p className="text-xs text-[#506080]">
                      {t.stockSectionSub}
                    </p>
                  </div>
                </div>

                <a
                  href="/api/public/stock-csv"
                  className="no-print inline-flex h-9 w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
                >
                  <Download className="h-3.5 w-3.5 text-[#104edf]" />
                  {t.exportCsv}
                </a>
              </div>
            </div>

            {/* Visual Schedule & License Distribution Bar */}
            <ScheduleDistributionStrip
              medicines={medicines}
              licenses={licenses}
              activeSchedule={scheduleFilter}
              onSelectSchedule={(sch) => setScheduleFilter(sch)}
            />

            <div className="border-b border-slate-200/80 p-4 sm:px-6">
              {/* Availability Filter Pills */}
              <div className="no-print no-scrollbar -mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 text-xs sm:mx-0 sm:flex-wrap sm:px-0">
                {[
                  { id: "all", label: `${t.allStatuses} (${stockStats.total})` },
                  {
                    id: "in_stock",
                    label: `${t.inStock} (${stockStats.inStock})`,
                  },
                  {
                    id: "low_stock",
                    label: `${t.lowStock} (${stockStats.lowStock})`,
                  },
                  {
                    id: "out_of_stock",
                    label: `${t.outOfStock} (${stockStats.outOfStock})`,
                  },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setStatusFilter(chip.id)}
                    className={`tabular-nums shrink-0 rounded-full border px-3.5 py-1.5 font-semibold transition ${
                      statusFilter === chip.id
                        ? "border-[#104edf] bg-[#104edf] text-white shadow-xs"
                        : "border-slate-200 bg-white text-[#506080] hover:border-[#104edf]/40 hover:text-[#081d48]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Search & Filters */}
              <div className="no-print mt-3 grid gap-2.5 sm:grid-cols-12 sm:gap-3">
                <div className="relative sm:col-span-5">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-8 text-sm text-[#081d48] placeholder:text-slate-400 focus:border-[#104edf] focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-[#081d48]"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:col-span-4">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#081d48] focus:border-[#104edf] focus:outline-none"
                  >
                    <option value="all">{t.allCategories}</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <select
                    value={scheduleFilter}
                    onChange={(e) => setScheduleFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#081d48] focus:border-[#104edf] focus:outline-none"
                  >
                    <option value="all">{t.allSchedules}</option>
                    {schedules.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 sm:col-span-3">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#081d48] focus:border-[#104edf] focus:outline-none"
                  >
                    <option value="name">{t.sortName}</option>
                    <option value="mrp_asc">{t.sortMrpAsc}</option>
                    <option value="mrp_desc">{t.sortMrpDesc}</option>
                    <option value="qty_desc">{t.sortQtyDesc}</option>
                  </select>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      title={t.clearFilters}
                      className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-[#506080] hover:border-[#104edf] hover:text-[#104edf]"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <p className="tabular-nums mt-3 text-xs text-[#506080]">
                {t.showingResults}{" "}
                <span className="font-bold text-[#081d48]">
                  {filteredMedicines.length}
                </span>{" "}
                {t.of}{" "}
                <span className="font-bold text-[#081d48]">
                  {medicines.length}
                </span>{" "}
                {t.items}
              </p>
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-[#f8faff] text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                    <th className="px-6 py-3.5">{t.brandName}</th>
                    <th className="px-4 py-3.5">{t.genericSalt}</th>
                    <th className="px-4 py-3.5">{t.manufacturer}</th>
                    <th className="px-4 py-3.5">{t.schedule}</th>
                    <th className="px-4 py-3.5">{t.availability}</th>
                    {showPtrPtc && (
                      <>
                        <th className="px-4 py-3.5 text-right">{t.ptr}</th>
                        <th className="px-4 py-3.5 text-right">{t.ptc}</th>
                      </>
                    )}
                    <th className="px-6 py-3.5 text-right">{t.mrp}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedMedicines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={showPtrPtc ? 8 : 6}
                        className="px-6 py-12 text-center"
                      >
                        <p className="text-sm text-[#506080]">
                          {t.noMedicinesFound}
                        </p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={clearFilters}
                            className="mt-3 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-[#104edf] hover:bg-blue-50"
                          >
                            {t.clearFilters}
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedMedicines.map((med) => (
                      <tr
                        key={med.id}
                        onClick={() => setSelectedMed(med)}
                        className="cursor-pointer transition hover:bg-[#f8faff]"
                      >
                        <td className="px-6 py-4">
                          <p className="font-semibold text-[#081d48]">
                            {med.brandName}
                          </p>
                          <p className="text-xs text-[#506080]">
                            {med.dosageForm} · {med.packSize}
                            {med.expiryMonth
                              ? ` · Exp ${formatExpiryMonth(med.expiryMonth)}`
                              : ""}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs font-medium text-[#081d48]">
                          {med.genericSalt}
                        </td>
                        <td className="px-4 py-4 text-xs text-[#506080]">
                          {med.manufacturer}
                        </td>
                        <td className="px-4 py-4">
                          {(() => {
                            const schOpt = getScheduleOption(med.scheduleType);
                            return (
                              <span
                                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#081d48]"
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: schOpt.color }}
                                />
                                {med.scheduleType}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-4">
                          <div className="space-y-1">
                            <span
                              className={`tabular-nums inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                med.stockStatus === "in_stock"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : med.stockStatus === "low_stock"
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  med.stockStatus === "in_stock"
                                    ? "bg-emerald-600"
                                    : med.stockStatus === "low_stock"
                                      ? "bg-amber-500"
                                      : "bg-rose-600"
                                }`}
                              />
                              {med.stockStatus === "in_stock"
                                ? `${t.inStock} · ${med.stockQty} ${med.stockUnit}`
                                : med.stockStatus === "low_stock"
                                  ? `${t.lowStock} · ${med.stockQty} ${med.stockUnit}`
                                  : t.outOfStock}
                            </span>
                            <div className="h-1 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  med.stockStatus === "in_stock"
                                    ? "bg-emerald-500"
                                    : med.stockStatus === "low_stock"
                                      ? "bg-amber-500"
                                      : "bg-rose-500"
                                }`}
                                style={{
                                  width: `${Math.min(100, Math.max(med.stockQty > 0 ? 12 : 0, Math.round((med.stockQty / 100) * 100)))}%`,
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        {showPtrPtc && (
                          <>
                            <td className="tabular-nums px-4 py-4 text-right font-mono text-xs text-[#506080]">
                              {formatINR(med.ptr)}
                            </td>
                            <td className="tabular-nums px-4 py-4 text-right font-mono text-xs font-semibold text-[#081d48]">
                              {formatINR(med.ptc)}
                            </td>
                          </>
                        )}
                        <td className="tabular-nums px-6 py-4 text-right font-mono text-sm font-bold text-[#081d48]">
                          {formatINR(med.mrp)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {paginatedMedicines.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm text-[#506080]">
                    {t.noMedicinesFound}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-3 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-[#104edf]"
                    >
                      {t.clearFilters}
                    </button>
                  )}
                </div>
              ) : (
                paginatedMedicines.map((med) => (
                  <button
                    key={med.id}
                    type="button"
                    onClick={() => setSelectedMed(med)}
                    className="block w-full space-y-2.5 p-4 text-left active:bg-[#f8faff]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#081d48]">
                          {med.brandName}
                        </p>
                        <p className="mt-0.5 text-xs text-[#506080]">
                          {med.genericSalt}
                        </p>
                      </div>
                      <span className="tabular-nums shrink-0 rounded-lg bg-[#f4f7ff] px-2.5 py-1 font-mono text-sm font-bold text-[#081d48]">
                        {formatINR(med.mrp)}
                      </span>
                    </div>

                    {showPtrPtc && (
                      <div className="tabular-nums flex items-center gap-3 font-mono text-[11px] text-[#506080]">
                        <span>PTR {formatINR(med.ptr)}</span>
                        <span>·</span>
                        <span>PTC {formatINR(med.ptc)}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs text-[#506080]">
                      <span className="truncate">
                        {med.manufacturer} · {med.scheduleType}
                      </span>
                      <span
                        className={`tabular-nums inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          med.stockStatus === "in_stock"
                            ? "bg-emerald-50 text-emerald-700"
                            : med.stockStatus === "low_stock"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            med.stockStatus === "in_stock"
                              ? "bg-emerald-600"
                              : med.stockStatus === "low_stock"
                                ? "bg-amber-500"
                                : "bg-rose-600"
                          }`}
                        />
                        {med.stockStatus === "out_of_stock"
                          ? t.outOfStock
                          : `${med.stockQty} ${med.stockUnit}`}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Pagination */}
            {filteredMedicines.length > 0 && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#f8faff] px-4 py-3 text-xs sm:px-6">
                <div className="flex items-center gap-2 text-[#506080]">
                  <span>Rows:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#081d48]"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-[#506080]">
                    Page <strong className="text-[#081d48]">{safePage}</strong> /{" "}
                    {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {t.previous}
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf] disabled:opacity-40"
                  >
                    {t.next}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 5. Weekly Audit Log */}
          <section
            id="audit"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
          >
            <div className="flex items-start gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#081d48]">
                  {t.auditSectionTitle}
                </h2>
                <p className="text-xs text-[#506080]">{t.auditSectionSub}</p>
              </div>
            </div>

            <div className="relative p-5 sm:px-6">
              <div
                aria-hidden="true"
                className="absolute bottom-7 left-[31px] top-7 w-0.5 bg-blue-100 sm:left-[35px]"
              />
              <div className="space-y-4">
                {auditLogs.slice(0, 6).map((log) => {
                  const Icon =
                    log.actionType === "csv_import"
                      ? FileSpreadsheet
                      : log.actionType === "license_update"
                        ? ShieldCheck
                        : log.actionType === "pharmacist_update"
                          ? UserCheck
                          : log.actionType === "store_update"
                            ? StoreIcon
                            : RefreshCw;
                  const tone =
                    log.actionType === "csv_import"
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : log.actionType === "license_update"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-[#eef4ff] text-[#104edf] border-blue-200";
                  return (
                    <div
                      key={log.id}
                      className="relative flex flex-col justify-between gap-1.5 pl-10 text-xs sm:flex-row sm:items-center"
                    >
                      <span
                        className={`absolute left-0 top-0 flex h-6 w-6 items-center justify-center rounded-full border ${tone}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-medium text-[#081d48]">
                        {log.summary}
                      </span>
                      <span className="tabular-nums shrink-0 font-mono text-[11px] text-[#506080]">
                        {formatIndianDateTime(log.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Clean Store Footer */}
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
              <a href="#pharmacists" className="hover:text-[#104edf]">
                {t.navPharmacists}
              </a>
              <a href="#licenses" className="hover:text-[#104edf]">
                {t.navLicenses}
              </a>
              <a href="#stock" className="hover:text-[#104edf]">
                {t.navStock}
              </a>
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

      {/* Mobile Bottom Nav (Large h-6 w-6 icons, active indicator) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 rounded-t-2xl border-t border-slate-200 bg-white/95 px-1.5 py-2 backdrop-blur-md shadow-[0_-6px_24px_rgba(8,29,72,0.08)] md:hidden"
      >
        {[
          {
            id: "overview",
            href: "#overview",
            label: lang === "hi" ? "मुख्य" : "Home",
            icon: <Home className="h-6 w-6" />,
          },
          {
            id: "pharmacists",
            href: "#pharmacists",
            label: lang === "hi" ? "स्टाफ" : "Staff",
            icon: <UserCheck className="h-6 w-6" />,
          },
          {
            id: "licenses",
            href: "#licenses",
            label: lang === "hi" ? "लाइसेंस" : "License",
            icon: <ShieldCheck className="h-6 w-6" />,
          },
          {
            id: "stock",
            href: "#stock",
            label: lang === "hi" ? "स्टॉक" : "Stock",
            icon: <Package className="h-6 w-6" />,
          },
        ].map((item) => {
          const isActive = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              onClick={() => setActiveSection(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition ${
                isActive
                  ? "bg-[#eef4ff] text-[#104edf]"
                  : "text-[#506080] active:bg-slate-50"
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </a>
          );
        })}

        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className="flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold text-[#104edf] active:bg-[#eef4ff]"
        >
          <QrCode className="h-6 w-6" />
          <span>QR</span>
        </button>
      </nav>

      {/* Medicine Detail Modal */}
      {selectedMed && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#081d48]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSelectedMed(null)}
        >
          <div
            className="animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-flex rounded-full bg-[#eef4ff] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#104edf]">
                  {selectedMed.scheduleType}
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-[#081d48]">
                  {selectedMed.brandName}
                </h3>
                <p className="text-xs font-medium text-[#506080]">
                  {selectedMed.genericSalt}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `med-${selectedMed.id}`,
                      `${selectedMed.brandName} (${selectedMed.genericSalt}) — MRP ${formatINR(selectedMed.mrp)}`,
                      "Medicine details"
                    )
                  }
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#104edf]"
                  title={t.copy}
                >
                  {copiedKey === `med-${selectedMed.id}` ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMed(null)}
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#081d48]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-[#f8faff] p-4 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.manufacturer}
                </p>
                <p className="mt-0.5 font-semibold text-[#081d48]">
                  {selectedMed.manufacturer}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.category}
                </p>
                <p className="mt-0.5 font-semibold text-[#081d48]">
                  {selectedMed.category}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.dosageForm}
                </p>
                <p className="mt-0.5 font-semibold text-[#081d48]">
                  {selectedMed.dosageForm}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.packSize}
                </p>
                <p className="mt-0.5 font-semibold text-[#081d48]">
                  {selectedMed.packSize}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.batchNumber}
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#081d48]">
                  {selectedMed.batchNumber || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.expiryDate}
                </p>
                <p className="mt-0.5 font-semibold text-[#081d48]">
                  {formatExpiryMonth(selectedMed.expiryMonth)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4">
              <div>
                <p className="text-xs text-[#506080]">{t.availability}</p>
                <p className="tabular-nums text-sm font-bold text-[#081d48]">
                  {selectedMed.stockStatus === "out_of_stock"
                    ? t.outOfStock
                    : `${selectedMed.stockQty} ${selectedMed.stockUnit}`}
                </p>
              </div>

              <div className="flex items-end gap-4 text-right">
                {showPtrPtc && (
                  <>
                    <div>
                      <p className="text-[11px] text-slate-400">{t.ptr}</p>
                      <p className="tabular-nums font-mono text-xs text-[#506080]">
                        {formatINR(selectedMed.ptr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">{t.ptc}</p>
                      <p className="tabular-nums font-mono text-xs font-semibold text-[#081d48]">
                        {formatINR(selectedMed.ptc)}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-[11px] text-slate-400">{t.mrp}</p>
                  <p className="tabular-nums font-mono text-lg font-bold text-[#104edf]">
                    {formatINR(selectedMed.mrp)}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-[#506080]">
              {selectedMed.scheduleType === "OTC"
                ? t.otcNote
                : t.prescriptionNote}
            </p>
          </div>
        </div>
      )}

      {/* Counter QR Modal */}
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
              <QrCodeDisplay url={publicUrl} size={190} />
              <p className="mt-4 text-sm font-bold text-[#081d48]">
                {store.storeName}
              </p>
              <div className="mt-2 flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
                <p className="max-w-[220px] truncate font-mono text-xs text-[#081d48]">
                  {publicUrl}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    copyText("portal-url", publicUrl, "Portal URL")
                  }
                  className="shrink-0 rounded p-0.5 text-slate-400 hover:text-[#104edf]"
                  title={t.copy}
                >
                  {copiedKey === "portal-url" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <p className="mt-3 text-xs text-[#506080]">
                Scan to verify Form 20/21 Drug Licenses, UPPC Pharmacist, and
                Weekly Stock Register.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* License Document Preview Modal (PDF & Images) */}
      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        title={previewDoc?.formTitle ?? "Drug License"}
        subtitle={previewDoc?.formType}
        licenseNumber={previewDoc?.licenseNumber}
        holderName={previewDoc?.holderName}
        issuingAuthority={previewDoc?.issuingAuthority}
        issueDate={
          previewDoc ? formatIndianDate(previewDoc.issueDate) : undefined
        }
        expiryDate={
          previewDoc ? formatIndianDate(previewDoc.expiryDate) : undefined
        }
        statusLabel={previewMeta?.statusLabel}
        statusTone={previewMeta?.statusTone}
        notes={previewDoc?.notes ?? undefined}
        url={previewDoc?.documentUrl ?? ""}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
