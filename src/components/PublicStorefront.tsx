"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  Clock,
  Building2,
  UserCheck,
  FileBadge2,
  Search,
  Download,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Globe,
  Lock,
  History,
  X,
  ExternalLink,
  PackageCheck,
  Copy,
  Check,
  Printer,
  Navigation,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Pill,
  Info,
  BadgeCheck,
  Sparkles,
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
  getWeeklyComplianceInfo,
} from "@/lib/compliance";
import { dict, type Lang } from "@/lib/i18n";
import { QrCodeDisplay } from "./QrCodeDisplay";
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
  const weeklyProgressPct = Math.max(
    0,
    Math.min(100, Math.round((weekly.daysRemaining / 7) * 100))
  );
  const showPtrPtc =
    store.storeType === "hospital" || store.showWholesalePricing;

  const storeMonogram = useMemo(() => {
    const words = store.storeName.trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}`.toUpperCase();
    }
    return store.storeName.slice(0, 2).toUpperCase();
  }, [store.storeName]);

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
    const ids = ["overview", "licenses", "pharmacists", "stock", "audit"];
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
    for (const id of ids) {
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

  return (
    <div className="min-h-screen bg-[#f4f7f9] pb-20 text-slate-900 md:pb-10">
      {/* Top Official Compliance Strip & Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="bg-gradient-to-r from-[#042f2e] via-teal-900 to-emerald-900 text-teal-50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 text-[11px] sm:px-6 sm:py-2 sm:text-xs">
            <div className="flex items-center gap-2 font-medium">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <span className="truncate">{t.topDirectiveBadge}</span>
            </div>
            <span className="hidden items-center gap-1.5 text-teal-200/90 sm:inline-flex">
              <BadgeCheck className="h-3.5 w-3.5 text-emerald-300" />
              {t.publicAccessNote}
            </span>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 via-teal-800 to-emerald-800 font-mono text-xs font-extrabold tracking-tight text-white shadow-sm ring-1 ring-teal-950/15 sm:h-11 sm:w-11 sm:text-sm">
              {storeMonogram}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold leading-tight text-slate-900 sm:text-base">
                  {lang === "hi" && store.storeNameHi
                    ? store.storeNameHi
                    : store.storeName}
                </p>
                <BadgeCheck className="hidden h-4 w-4 shrink-0 text-teal-600 sm:inline" />
              </div>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                {store.city}, {store.district} ({store.state} – {store.pincode})
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:bg-teal-50/60"
              title="Switch English / Hindi"
            >
              <Globe className="h-3.5 w-3.5 text-teal-700" />
              <span>{lang === "en" ? "हिंदी" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="no-print hidden min-h-[36px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/90 px-3 py-1.5 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 sm:inline-flex"
            >
              <QrCode className="h-3.5 w-3.5 text-teal-700" />
              <span>{t.scanCounterQr}</span>
            </button>

            <Link
              href="/admin"
              className="no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.adminLogin}</span>
            </Link>
          </div>
        </div>

        {/* Section Quick-Jump Nav (Desktop & Tablet with Active Scroll-Spy) */}
        <nav className="no-print no-scrollbar mx-auto hidden max-w-7xl items-center gap-1 overflow-x-auto border-t border-slate-100/90 px-4 py-1.5 text-xs font-medium text-slate-600 sm:flex sm:px-6">
          {[
            { id: "overview", label: t.navOverview },
            { id: "licenses", label: `${t.navLicenses} (${licenses.length})` },
            {
              id: "pharmacists",
              label: `${t.navPharmacists} (${pharmacists.length})`,
            },
            { id: "stock", label: `${t.navStock} (${medicines.length})` },
            { id: "audit", label: t.navAudit },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`shrink-0 rounded-lg px-3 py-1 transition ${
                activeSection === item.id
                  ? "bg-teal-50 font-semibold text-teal-900 ring-1 ring-teal-200/80"
                  : "hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-3.5 py-5 sm:space-y-9 sm:px-6 sm:py-8">
        {/* Executive Hero Store Identity Card */}
        <section
          id="overview"
          className="card-premium scroll-mt-28 overflow-hidden rounded-3xl sm:scroll-mt-36"
        >
          <div className="bg-clinical-grid relative border-b border-slate-100 bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/40 px-4 py-6 sm:px-8 sm:py-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/90 bg-white/90 px-3 py-1 text-[11px] font-bold text-teal-900 shadow-2xs backdrop-blur sm:text-xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                    {store.storeType === "hospital"
                      ? t.hospitalStoreBadge
                      : t.retailStoreBadge}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 shadow-2xs sm:text-xs">
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    {store.fsdaCircularRef}
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                    {lang === "hi" && store.storeNameHi
                      ? store.storeNameHi
                      : store.storeName}
                  </h1>
                  {store.storeNameHi && lang === "en" && (
                    <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
                      {store.storeNameHi}
                    </p>
                  )}
                </div>

                {/* Quick Contact & Action Buttons */}
                <div className="no-print grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-teal-900/15 transition hover:bg-teal-800"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {t.callStore}
                  </a>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-800"
                  >
                    <Navigation className="h-3.5 w-3.5 text-teal-700" />
                    {t.directions}
                  </a>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="col-span-2 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-800 sm:col-span-1"
                  >
                    <Printer className="h-3.5 w-3.5 text-teal-700" />
                    {t.printSummary}
                  </button>
                </div>
              </div>

              {/* Elevated 7-Day Compliance Shield Card */}
              <div
                className={`w-full rounded-2xl border p-4.5 shadow-sm backdrop-blur lg:w-84 ${
                  weekly.state === "compliant"
                    ? "border-emerald-200/90 bg-white/95 text-emerald-950 ring-1 ring-emerald-500/10"
                    : weekly.state === "due_soon"
                      ? "border-amber-200 bg-amber-50/90 text-amber-950"
                      : "border-rose-200 bg-rose-50/90 text-rose-950"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      weekly.state === "compliant"
                        ? "bg-emerald-100 text-emerald-700"
                        : weekly.state === "due_soon"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {weekly.state === "compliant" ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : weekly.state === "due_soon" ? (
                      <AlertTriangle className="h-5 w-5" />
                    ) : (
                      <XCircle className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold uppercase tracking-wider">
                      {weekly.state === "compliant"
                        ? t.compliantLabel
                        : weekly.state === "due_soon"
                          ? t.dueSoonLabel
                          : t.overdueLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {t.lastStockSync}:{" "}
                      <span className="font-semibold text-slate-900">
                        {formatIndianDateTime(store.lastStockSyncedAt)}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>{t.nextSyncDue}</span>
                    <span className="tabular-nums font-bold text-slate-900">
                      {weekly.daysRemaining} {t.days}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        weekly.state === "compliant"
                          ? "bg-gradient-to-r from-teal-600 to-emerald-500"
                          : weekly.state === "due_soon"
                            ? "bg-amber-500"
                            : "bg-rose-600"
                      }`}
                      style={{ width: `${weeklyProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Store Metadata Grid */}
          <div className="grid gap-5 px-4 py-5 sm:grid-cols-2 sm:gap-6 sm:px-8 sm:py-6 lg:grid-cols-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t.proprietor}
              </p>
              <p className="text-sm font-bold text-slate-900">
                {store.proprietorName}
              </p>
              <p className="text-xs text-slate-500">
                {store.constitution}
                {store.gstin ? ` • GSTIN: ${store.gstin}` : ""}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-teal-700" />
                {t.premisesAddress}
              </p>
              <p className="text-sm font-semibold text-slate-800">
                {store.addressLine1}
                {store.addressLine2 ? `, ${store.addressLine2}` : ""}
              </p>
              <p className="text-xs text-slate-500">
                {store.city}, Dist. {store.district}, {store.state} –{" "}
                <span className="font-mono font-bold text-slate-700">
                  {store.pincode}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <Clock className="h-3.5 w-3.5 text-teal-700" />
                {t.openingHours}
              </p>
              <p className="text-sm font-bold text-slate-900">
                {store.openingHours}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-slate-600">
                <a
                  href={`tel:${store.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-1 font-medium hover:text-teal-700"
                >
                  <Phone className="h-3 w-3 text-teal-700" />
                  {store.phone}
                </a>
                {store.email && (
                  <span className="inline-flex items-center gap-1 break-all">
                    <Mail className="h-3 w-3 shrink-0 text-teal-700" />
                    {store.email}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t.fsdaDivision}
              </p>
              <p className="text-sm font-semibold leading-snug text-slate-800">
                {store.fsdaDivision}
              </p>
            </div>
          </div>
        </section>

        {/* Statutory Drug Licenses & Registered Pharmacists */}
        <div className="grid gap-6 sm:gap-8 lg:grid-cols-12">
          {/* Drug Licenses (7 cols) */}
          <section
            id="licenses"
            className="scroll-mt-28 space-y-4 sm:scroll-mt-36 lg:col-span-7"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                <FileBadge2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {t.licensesSectionTitle}
                </h2>
                <p className="text-xs text-slate-500">{t.licensesSectionSub}</p>
              </div>
            </div>

            <div className="space-y-4">
              {licenses.map((lic) => {
                const validity = getLicenseValidityState(
                  lic.expiryDate,
                  lic.status
                );
                const daysLeft = getDaysUntilDate(lic.expiryDate);
                const isCopied = copiedKey === `lic-${lic.id}`;
                return (
                  <div
                    key={lic.id}
                    className="card-premium card-premium-hover relative overflow-hidden rounded-2xl p-4 pl-5 sm:p-5 sm:pl-6"
                  >
                    <div
                      className={`absolute inset-y-0 left-0 w-1.5 ${
                        validity === "active"
                          ? "bg-gradient-to-b from-teal-600 to-emerald-500"
                          : validity === "expiring_soon" ||
                              validity === "renewal_pending"
                            ? "bg-amber-500"
                            : "bg-rose-500"
                      }`}
                    />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1.5">
                        <span className="inline-block rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-white shadow-2xs">
                          {lic.formType}
                        </span>
                        <h3 className="text-xs font-semibold leading-snug text-slate-900 sm:text-sm">
                          {lic.formTitle}
                        </h3>
                      </div>

                      <span
                        className={`tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:text-xs ${
                          validity === "active"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : validity === "expiring_soon" ||
                                validity === "renewal_pending"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {validity === "active"
                          ? daysLeft !== null && daysLeft > 0
                            ? `Active • ${daysLeft}d left`
                            : "Active & Valid"
                          : validity === "expiring_soon"
                            ? `Expiring (${daysLeft}d)`
                            : validity === "renewal_pending"
                              ? "Renewal Pending"
                              : "Expired"}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/90 p-3 text-xs sm:grid-cols-3 sm:p-3.5">
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-[11px] text-slate-400">
                          {t.licenseNumber}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p className="break-all font-mono font-bold text-slate-900">
                            {lic.licenseNumber}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `lic-${lic.id}`,
                                lic.licenseNumber,
                                `${lic.formType} license number`
                              )
                            }
                            className="no-print shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-white hover:text-teal-700"
                            title={t.copy}
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">
                          {t.issueDate}
                        </p>
                        <p className="mt-0.5 font-semibold text-slate-800">
                          {formatIndianDate(lic.issueDate)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">
                          {t.validUpto}
                        </p>
                        <p className="mt-0.5 font-semibold text-slate-800">
                          {formatIndianDate(lic.expiryDate)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        <strong className="text-slate-700">{t.issuedBy}:</strong>{" "}
                        {lic.issuingAuthority}
                      </span>
                      {lic.documentUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(lic)}
                          className="no-print inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 font-semibold text-teal-700 transition hover:bg-teal-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {t.viewCopy}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Registered Pharmacists (5 cols) */}
          <section
            id="pharmacists"
            className="scroll-mt-28 space-y-4 sm:scroll-mt-36 lg:col-span-5"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {t.pharmacistSectionTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  {t.pharmacistSectionSub}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {pharmacists.map((ph) => {
                const isCopied = copiedKey === `ph-${ph.id}`;
                return (
                  <div
                    key={ph.id}
                    className="card-premium card-premium-hover flex flex-row items-start gap-3.5 rounded-2xl p-4 sm:items-center sm:gap-4 sm:p-5"
                  >
                    <div className="relative h-24 w-20 shrink-0 sm:h-28 sm:w-24">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ph.photoUrl || "/images/pharmacist-1.svg"}
                        alt={ph.fullName}
                        className="h-full w-full rounded-xl border border-slate-200 bg-slate-100 object-cover ring-2 ring-teal-500/15"
                      />
                      <span
                        title="UPPC Verified"
                        className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-teal-600 text-white shadow-sm"
                      >
                        <BadgeCheck className="h-3.5 w-3.5" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ph.isPrimary && (
                          <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 sm:px-2.5 sm:text-[11px]">
                            {t.primaryInCharge}
                          </span>
                        )}
                        {ph.isOnDuty && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:px-2.5 sm:text-[11px]">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                            {t.onDutyNow}
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                          {ph.fullName}
                        </h3>
                        <p className="text-xs font-medium text-slate-600">
                          {ph.qualification}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-100 bg-slate-50/90 p-2.5 text-xs sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] text-slate-400">
                            {t.uppcReg}
                          </p>
                          <div className="flex items-center gap-1">
                            <p className="font-mono font-bold text-teal-800">
                              {ph.uppcRegNumber}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  `ph-${ph.id}`,
                                  ph.uppcRegNumber,
                                  "UPPC Registration No."
                                )
                              }
                              className="no-print rounded p-0.5 text-slate-400 transition hover:bg-white hover:text-teal-700"
                              title={t.copy}
                            >
                              {isCopied ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">
                            {t.validTill}
                          </p>
                          <p className="font-semibold text-slate-800">
                            {formatIndianDate(ph.regValidUpto)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 sm:text-xs">
                        <span>
                          <strong className="text-slate-700">
                            {t.dutyShift}:
                          </strong>{" "}
                          {ph.dutyShift}
                        </span>
                        <a
                          href="https://uppc.in"
                          target="_blank"
                          rel="noreferrer"
                          className="no-print inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                        >
                          {t.verifyUppc}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Weekly Medicine Stock Ledger */}
        <section
          id="stock"
          className="card-premium scroll-mt-28 overflow-hidden rounded-3xl sm:scroll-mt-36"
        >
          <div className="border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/50 p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                  <PackageCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                    {t.stockSectionTitle}
                  </h2>
                  <p className="text-xs text-slate-500">{t.stockSectionSub}</p>
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2 text-xs">
                <a
                  href="/api/public/stock-csv"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:bg-teal-50/40"
                >
                  <Download className="h-3.5 w-3.5 text-teal-700" />
                  {t.exportCsv}
                </a>
              </div>
            </div>

            {/* Interactive Status Filter Chips */}
            <div className="no-print no-scrollbar -mx-4 mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 text-xs sm:mx-0 sm:flex-wrap sm:px-0">
              {[
                {
                  id: "all",
                  label: `${t.allStatuses} (${stockStats.total})`,
                  activeClass:
                    "bg-slate-900 text-white border-slate-900 shadow-sm",
                },
                {
                  id: "in_stock",
                  label: `${t.inStock} (${stockStats.inStock})`,
                  activeClass:
                    "bg-emerald-600 text-white border-emerald-600 shadow-sm",
                },
                {
                  id: "low_stock",
                  label: `${t.lowStock} (${stockStats.lowStock})`,
                  activeClass:
                    "bg-amber-500 text-white border-amber-500 shadow-sm",
                },
                {
                  id: "out_of_stock",
                  label: `${t.outOfStock} (${stockStats.outOfStock})`,
                  activeClass:
                    "bg-rose-600 text-white border-rose-600 shadow-sm",
                },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={`tabular-nums shrink-0 rounded-full border px-3.5 py-1.5 font-semibold transition ${
                    statusFilter === chip.id
                      ? chip.activeClass
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Search & Secondary Filters */}
            <div className="no-print mt-3.5 grid gap-2.5 sm:mt-4 sm:grid-cols-12 sm:gap-3">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 shadow-2xs focus:border-teal-600 focus:outline-none"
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
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 shadow-2xs focus:border-teal-600 focus:outline-none"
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
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 shadow-2xs focus:border-teal-600 focus:outline-none"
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
                    className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-slate-600 shadow-2xs transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="tabular-nums">
                {t.showingResults}{" "}
                <strong className="text-slate-800">
                  {filteredMedicines.length}
                </strong>{" "}
                {t.of}{" "}
                <strong className="text-slate-800">{medicines.length}</strong>{" "}
                {t.items}
              </span>
              <span className="no-print text-[11px] text-slate-400">
                Tap any medicine for batch, expiry &amp; schedule guidance
              </span>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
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
                      className="px-6 py-14 text-center"
                    >
                      <p className="text-sm font-medium text-slate-600">
                        {t.noMedicinesFound}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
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
                      className="group cursor-pointer transition hover:bg-teal-50/45"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900 transition group-hover:text-teal-900">
                          {med.brandName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {med.dosageForm} • {med.packSize}
                          {med.expiryMonth
                            ? ` • Exp ${formatExpiryMonth(med.expiryMonth)}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-slate-700">
                        {med.genericSalt}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        {med.manufacturer}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            med.scheduleType === "Schedule C/C1"
                              ? "border-sky-200 bg-sky-50 text-sky-800"
                              : med.scheduleType === "Schedule H1"
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : med.scheduleType === "OTC"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                        >
                          {med.scheduleType}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`tabular-nums inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            med.stockStatus === "in_stock"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : med.stockStatus === "low_stock"
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {med.stockStatus === "in_stock"
                            ? `${t.inStock} (${med.stockQty} ${med.stockUnit})`
                            : med.stockStatus === "low_stock"
                              ? `${t.lowStock} (${med.stockQty} ${med.stockUnit})`
                              : t.outOfStock}
                        </span>
                      </td>
                      {showPtrPtc && (
                        <>
                          <td className="tabular-nums px-4 py-4 text-right font-mono text-xs text-slate-600">
                            {formatINR(med.ptr)}
                          </td>
                          <td className="tabular-nums px-4 py-4 text-right font-mono text-xs font-semibold text-slate-800">
                            {formatINR(med.ptc)}
                          </td>
                        </>
                      )}
                      <td className="tabular-nums px-6 py-4 text-right font-mono text-sm font-bold text-slate-900">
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
                <p className="text-sm text-slate-500">{t.noMedicinesFound}</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800"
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
                  className="block w-full space-y-2.5 p-4 text-left transition active:bg-teal-50/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            med.scheduleType === "Schedule C/C1"
                              ? "bg-sky-50 text-sky-800"
                              : med.scheduleType === "Schedule H1"
                                ? "bg-amber-50 text-amber-800"
                                : med.scheduleType === "OTC"
                                  ? "bg-emerald-50 text-emerald-800"
                                  : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {med.scheduleType}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {med.packSize}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {med.brandName}
                      </p>
                      <p className="mt-0.5 text-xs leading-snug text-teal-800">
                        {med.genericSalt}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums font-mono text-sm font-extrabold text-slate-900">
                        {formatINR(med.mrp)}
                      </p>
                      <p className="text-[10px] uppercase text-slate-400">
                        MRP
                      </p>
                    </div>
                  </div>

                  {showPtrPtc && (
                    <div className="tabular-nums flex items-center gap-3 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                      <span>PTR: {formatINR(med.ptr)}</span>
                      <span>•</span>
                      <span>PTC: {formatINR(med.ptc)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-500">
                      {med.manufacturer}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          med.stockStatus === "in_stock"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : med.stockStatus === "low_stock"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                        }`}
                      >
                        {med.stockStatus === "out_of_stock"
                          ? t.outOfStock
                          : `${med.stockQty} ${med.stockUnit}`}
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-300" />
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Pagination Footer */}
          {filteredMedicines.length > 0 && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs sm:px-6">
              <div className="flex items-center gap-2 text-slate-600">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="tabular-nums text-slate-500">
                  Page <strong className="text-slate-800">{safePage}</strong> /{" "}
                  {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  {t.previous}
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                >
                  {t.next}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Weekly Audit Log Visual Timeline */}
        <section
          id="audit"
          className="card-premium scroll-mt-28 rounded-3xl p-5 sm:scroll-mt-36 sm:p-6"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t.auditSectionTitle}
              </h2>
              <p className="text-xs text-slate-500">{t.auditSectionSub}</p>
            </div>
          </div>

          <div className="relative mt-5 space-y-4 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-slate-200">
            {auditLogs.slice(0, 6).map((log, i) => (
              <div key={log.id} className="relative">
                <span
                  className={`absolute -left-6 top-1.5 h-3 w-3 rounded-full border-2 border-white shadow-2xs ${
                    i === 0 ? "bg-teal-600" : "bg-slate-300"
                  }`}
                />
                <div className="flex flex-col justify-between gap-1 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs sm:flex-row sm:items-center">
                  <span className="font-medium text-slate-800">
                    {log.summary}
                  </span>
                  <span className="tabular-nums shrink-0 font-mono text-[11px] text-slate-500">
                    {formatIndianDateTime(log.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Regulatory Zero E-Commerce Footer */}
        <footer className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 text-xs text-slate-600 backdrop-blur sm:p-6">
          <p className="font-bold text-slate-800">{t.disclaimerTitle}</p>
          <p className="mt-1.5 leading-relaxed">{t.disclaimerBody}</p>
        </footer>
      </main>

      {/* Mobile Sticky Bottom Verification Bar */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-lg md:hidden">
        <a
          href="#licenses"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold text-slate-600 active:bg-slate-100 active:text-teal-800"
        >
          <FileBadge2 className="h-4 w-4 text-teal-700" />
          <span>{t.navLicenses}</span>
        </a>
        <a
          href="#pharmacists"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold text-slate-600 active:bg-slate-100 active:text-teal-800"
        >
          <UserCheck className="h-4 w-4 text-teal-700" />
          <span>{t.navPharmacists}</span>
        </a>
        <a
          href="#stock"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold text-slate-600 active:bg-slate-100 active:text-teal-800"
        >
          <PackageCheck className="h-4 w-4 text-teal-700" />
          <span>{t.navStock}</span>
        </a>
        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold text-teal-800 active:bg-teal-50"
        >
          <QrCode className="h-4 w-4 text-teal-700" />
          <span>QR Code</span>
        </button>
      </nav>

      {/* Medicine Detail Modal */}
      {selectedMed && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedMed(null)}
        >
          <div
            className="animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Pill className="h-5 w-5" />
                </div>
                <div>
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {selectedMed.scheduleType}
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                    {selectedMed.brandName}
                  </h3>
                  <p className="text-xs font-medium text-teal-800">
                    {selectedMed.genericSalt}
                  </p>
                </div>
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
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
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
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-slate-400">{t.manufacturer}</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedMed.manufacturer}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.category}</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedMed.category}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.dosageForm}</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedMed.dosageForm}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.packSize}</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedMed.packSize}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.batchNumber}</p>
                <p className="mt-0.5 font-mono font-bold text-slate-900">
                  {selectedMed.batchNumber || "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.expiryDate}</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {formatExpiryMonth(selectedMed.expiryMonth)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <p className="text-xs text-slate-500">{t.availability}</p>
                <p
                  className={`tabular-nums text-sm font-bold ${
                    selectedMed.stockStatus === "in_stock"
                      ? "text-emerald-700"
                      : selectedMed.stockStatus === "low_stock"
                        ? "text-amber-700"
                        : "text-rose-700"
                  }`}
                >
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
                      <p className="tabular-nums font-mono text-xs font-semibold text-slate-700">
                        {formatINR(selectedMed.ptr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">{t.ptc}</p>
                      <p className="tabular-nums font-mono text-xs font-semibold text-slate-800">
                        {formatINR(selectedMed.ptc)}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-[11px] text-slate-400">{t.mrp}</p>
                  <p className="tabular-nums font-mono text-xl font-extrabold text-slate-900">
                    {formatINR(selectedMed.mrp)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-teal-50/70 p-3 text-xs text-teal-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <p>
                {selectedMed.scheduleType === "OTC"
                  ? t.otcNote
                  : t.prescriptionNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Counter QR Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="animate-modal-in w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs font-semibold text-teal-700">
                  {store.fsdaCircularRef}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  {t.scanCounterQr}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center sm:mt-5 sm:p-6">
              <QrCodeDisplay url={publicUrl} size={190} />
              <p className="mt-4 text-sm font-bold text-slate-900">
                {store.storeName}
              </p>
              <div className="mt-2 flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1">
                <p className="max-w-[220px] truncate font-mono text-xs text-teal-700">
                  {publicUrl}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    copyText("portal-url", publicUrl, "Portal URL")
                  }
                  className="shrink-0 rounded p-0.5 text-slate-400 hover:text-teal-700"
                  title={t.copy}
                >
                  {copiedKey === "portal-url" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Scan to verify Form 20/21 Drug Licenses, UPPC Pharmacist, and
                Weekly Stock Register.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* License Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="animate-modal-in w-full max-w-2xl rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-xs font-bold text-teal-700">
                  {previewDoc.formType} • {previewDoc.licenseNumber}
                </span>
                <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                  {previewDoc.formTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex max-h-[65vh] items-center justify-center overflow-auto rounded-xl bg-slate-50 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewDoc.documentUrl || ""}
                alt={`${previewDoc.formType} Copy`}
                className="max-h-[60vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
