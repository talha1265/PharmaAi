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
import { DocumentPreviewModal } from "./DocumentPreviewModal";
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

  const t = dict[lang];
  const weekly = getWeeklyComplianceInfo(store.lastStockSyncedAt);
  const weeklyProgressPct = Math.max(
    0,
    Math.min(100, Math.round((weekly.daysRemaining / 7) * 100))
  );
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
    <div className="flex min-h-screen flex-col bg-[#f8f9fb] pb-20 text-slate-900 md:pb-0">
      {/* Minimal Official Notice Bar */}
      <div className="bg-slate-900 text-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6">
          <span className="truncate font-medium">{t.topDirectiveBadge}</span>
          <span className="hidden text-slate-400 sm:inline">
            {t.publicAccessNote}
          </span>
        </div>
      </div>

      {/* Crisp Single-Row Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">
              {lang === "hi" && store.storeNameHi
                ? store.storeNameHi
                : store.storeName}
            </p>
            <p className="truncate text-xs text-slate-500">
              {store.city}, {store.district} – {store.pincode}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span>{lang === "en" ? "हिंदी" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="no-print hidden h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              <QrCode className="h-3.5 w-3.5 text-slate-600" />
              <span>{t.scanCounterQr}</span>
            </button>

            <Link
              href="/admin"
              className="no-print inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#143a60] px-3 text-xs font-medium text-white transition hover:bg-[#0f2d4c]"
            >
              <Lock className="h-3 w-3" />
              <span>{t.adminLogin}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        {/* Authoritative Two-Tone Hero Section */}
        <section
          id="overview"
          className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
        >
          {/* Upper Navy Institutional Banner */}
          <div className="bg-[#0f2942] px-5 py-6 text-white sm:px-8 sm:py-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
              <div className="max-w-2xl space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 font-medium text-slate-100 ring-1 ring-white/15">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                    {store.storeType === "hospital"
                      ? t.hospitalStoreBadge
                      : t.retailStoreBadge}
                  </span>
                  <span className="rounded-md bg-slate-950/30 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-200 ring-1 ring-white/10">
                    {store.fsdaCircularRef}
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
                    {lang === "hi" && store.storeNameHi
                      ? store.storeNameHi
                      : store.storeName}
                  </h1>
                  {store.storeNameHi && lang === "en" && (
                    <p className="mt-1 text-sm text-slate-300">
                      {store.storeNameHi}
                    </p>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="no-print flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 font-semibold text-slate-900 transition hover:bg-slate-100"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#143a60]" />
                    {t.callStore}
                  </a>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 font-medium text-white ring-1 ring-white/20 transition hover:bg-white/15"
                  >
                    <MapPin className="h-3.5 w-3.5 text-slate-200" />
                    {t.directions}
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 font-medium text-white ring-1 ring-white/20 transition hover:bg-white/15"
                  >
                    <QrCode className="h-3.5 w-3.5 text-slate-200" />
                    {t.scanCounterQr}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="hidden h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 font-medium text-white ring-1 ring-white/20 transition hover:bg-white/15 sm:inline-flex"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-200" />
                    {t.printSummary}
                  </button>
                </div>
              </div>

              {/* Right Weekly Verification Card */}
              <div className="w-full shrink-0 rounded-xl bg-white p-4 text-slate-900 shadow-sm lg:w-80">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        weekly.state === "compliant"
                          ? "bg-emerald-600"
                          : weekly.state === "due_soon"
                            ? "bg-amber-500"
                            : "bg-red-600"
                      }`}
                    />
                    <span className="text-xs font-bold text-slate-900">
                      {weekly.state === "compliant"
                        ? t.compliantLabel
                        : weekly.state === "due_soon"
                          ? t.dueSoonLabel
                          : t.overdueLabel}
                    </span>
                  </div>
                  <span className="tabular-nums rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {weekly.daysRemaining}d left
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {t.lastStockSync}:{" "}
                  <span className="font-semibold text-slate-900">
                    {formatIndianDateTime(store.lastStockSyncedAt)}
                  </span>
                </p>

                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        weekly.state === "compliant"
                          ? "bg-emerald-600"
                          : weekly.state === "due_soon"
                            ? "bg-amber-500"
                            : "bg-red-600"
                      }`}
                      style={{ width: `${weeklyProgressPct}%` }}
                    />
                  </div>
                </div>

                {/* Mini Store Stats inside Hero Card */}
                <div className="mt-3.5 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3 text-center">
                  <div>
                    <p className="tabular-nums font-mono text-sm font-bold text-slate-900">
                      {licenses.length}
                    </p>
                    <p className="text-[10px] font-medium text-slate-500">
                      {t.heroStatLicenses}
                    </p>
                  </div>
                  <div>
                    <p className="tabular-nums font-mono text-sm font-bold text-slate-900">
                      {pharmacists.length}
                    </p>
                    <p className="text-[10px] font-medium text-slate-500">
                      {t.heroStatPharmacists}
                    </p>
                  </div>
                  <div>
                    <p className="tabular-nums font-mono text-sm font-bold text-slate-900">
                      {medicines.length}
                    </p>
                    <p className="text-[10px] font-medium text-slate-500">
                      {t.heroStatMedicines}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Structured Store Metadata Tray */}
          <div className="grid gap-5 bg-white px-5 py-5 sm:grid-cols-2 sm:px-8 sm:py-6 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.proprietor}
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {store.proprietorName}
              </p>
              <p className="text-xs text-slate-500">
                {store.constitution}
                {store.gstin ? ` · GSTIN ${store.gstin}` : ""}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.premisesAddress}
              </p>
              <p className="text-sm font-medium text-slate-800">
                {store.addressLine1}
                {store.addressLine2 ? `, ${store.addressLine2}` : ""}
              </p>
              <p className="text-xs text-slate-500">
                {store.city}, {store.district}, {store.state} –{" "}
                <span className="font-mono font-semibold text-slate-700">
                  {store.pincode}
                </span>
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.openingHours}
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {store.openingHours}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <a
                  href={`tel:${store.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  <Phone className="h-3 w-3 text-slate-400" />
                  {store.phone}
                </a>
                {store.email && (
                  <span className="inline-flex items-center gap-1 break-all">
                    <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                    {store.email}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.fsdaDivision}
              </p>
              <p className="text-sm font-medium leading-snug text-slate-800">
                {store.fsdaDivision}
              </p>
            </div>
          </div>
        </section>

        {/* Licenses & Registered Pharmacists */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Drug Licenses */}
          <section id="licenses" className="scroll-mt-20 space-y-3 lg:col-span-7">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0f2942]/5 text-[#0f2942]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t.licensesSectionTitle}
                </h2>
                <p className="text-xs text-slate-500">{t.licensesSectionSub}</p>
              </div>
            </div>

            <div className="space-y-3">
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
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#143a60]">
                          {lic.formType}
                        </span>
                        <h3 className="mt-1 text-sm font-semibold text-slate-900">
                          {lic.formTitle}
                        </h3>
                      </div>

                      <span className="tabular-nums inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-700">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            validity === "active"
                              ? "bg-emerald-600"
                              : validity === "expired"
                                ? "bg-red-600"
                                : "bg-amber-500"
                          }`}
                        />
                        {validity === "active"
                          ? daysLeft !== null && daysLeft > 0
                            ? `Active (${daysLeft}d left)`
                            : "Active"
                          : validity === "expiring_soon"
                            ? `Expiring (${daysLeft}d)`
                            : validity === "renewal_pending"
                              ? "Renewal Pending"
                              : "Expired"}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5 text-xs sm:grid-cols-3">
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-slate-400">{t.licenseNumber}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p className="break-all font-mono font-semibold text-slate-900">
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
                            className="no-print shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
                        <p className="text-slate-400">{t.issueDate}</p>
                        <p className="mt-0.5 font-medium text-slate-800">
                          {formatIndianDate(lic.issueDate)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">{t.validUpto}</p>
                        <p className="mt-0.5 font-medium text-slate-800">
                          {formatIndianDate(lic.expiryDate)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {t.issuedBy}:{" "}
                        <span className="text-slate-700">
                          {lic.issuingAuthority}
                        </span>
                      </span>
                      {lic.documentUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(lic)}
                          className="no-print inline-flex items-center gap-1 font-medium text-[#143a60] hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {t.viewCopy}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Registered Pharmacists */}
          <section
            id="pharmacists"
            className="scroll-mt-20 space-y-3 lg:col-span-5"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0f2942]/5 text-[#0f2942]">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {t.pharmacistSectionTitle}
                </h2>
                <p className="text-xs text-slate-500">{t.pharmacistSectionSub}</p>
              </div>
            </div>

            <div className="space-y-3">
              {pharmacists.map((ph) => {
                const isCopied = copiedKey === `ph-${ph.id}`;
                return (
                  <div
                    key={ph.id}
                    className="flex flex-row items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition hover:border-slate-300 sm:p-5"
                  >
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 sm:h-28 sm:w-22">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ph.photoUrl || "/images/pharmacist-1.svg"}
                        alt={ph.fullName}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                            {ph.fullName}
                          </h3>
                          {ph.isOnDuty && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                              {t.onDutyNow}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {ph.qualification}
                          {ph.isPrimary ? ` · ${t.primaryInCharge}` : ""}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 text-xs sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] text-slate-400">
                            {t.uppcReg}
                          </p>
                          <div className="flex items-center gap-1">
                            <p className="font-mono font-semibold text-slate-900">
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
                              className="no-print rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
                          <p className="font-medium text-slate-800">
                            {formatIndianDate(ph.regValidUpto)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 sm:text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {ph.dutyShift}
                        </span>
                        <a
                          href="https://uppc.in"
                          target="_blank"
                          rel="noreferrer"
                          className="no-print inline-flex items-center gap-1 font-medium text-[#143a60] hover:underline"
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

        {/* Medicine Stock Register */}
        <section
          id="stock"
          className="scroll-mt-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
        >
          <div className="border-b border-slate-200 p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  {t.stockSectionTitle}
                </h2>
                <p className="text-xs text-slate-500">{t.stockSectionSub}</p>
              </div>

              <a
                href="/api/public/stock-csv"
                className="no-print inline-flex h-8 w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                {t.exportCsv}
              </a>
            </div>

            {/* Clean Segmented Status Filter */}
            <div className="no-print no-scrollbar -mx-4 mt-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 text-xs sm:mx-0 sm:flex-wrap sm:px-0">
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
                  className={`tabular-nums shrink-0 rounded-lg border px-3 py-1.5 font-medium transition ${
                    statusFilter === chip.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Search & Dropdowns */}
            <div className="no-print mt-3.5 grid gap-2.5 sm:grid-cols-12 sm:gap-3">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#143a60] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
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
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#143a60] focus:outline-none"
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
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#143a60] focus:outline-none"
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
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#143a60] focus:outline-none"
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
                    className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <p className="tabular-nums mt-3 text-xs text-slate-500">
              {t.showingResults}{" "}
              <span className="font-semibold text-slate-800">
                {filteredMedicines.length}
              </span>{" "}
              {t.of}{" "}
              <span className="font-semibold text-slate-800">
                {medicines.length}
              </span>{" "}
              {t.items}
            </p>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">{t.brandName}</th>
                  <th className="px-4 py-3">{t.genericSalt}</th>
                  <th className="px-4 py-3">{t.manufacturer}</th>
                  <th className="px-4 py-3">{t.schedule}</th>
                  <th className="px-4 py-3">{t.availability}</th>
                  {showPtrPtc && (
                    <>
                      <th className="px-4 py-3 text-right">{t.ptr}</th>
                      <th className="px-4 py-3 text-right">{t.ptc}</th>
                    </>
                  )}
                  <th className="px-6 py-3 text-right">{t.mrp}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedMedicines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showPtrPtc ? 8 : 6}
                      className="px-6 py-12 text-center"
                    >
                      <p className="text-sm text-slate-500">
                        {t.noMedicinesFound}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
                      className="cursor-pointer transition hover:bg-slate-50/80"
                    >
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {med.brandName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {med.dosageForm} · {med.packSize}
                          {med.expiryMonth
                            ? ` · Exp ${formatExpiryMonth(med.expiryMonth)}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {med.genericSalt}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {med.manufacturer}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {med.scheduleType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="tabular-nums inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              med.stockStatus === "in_stock"
                                ? "bg-emerald-600"
                                : med.stockStatus === "low_stock"
                                  ? "bg-amber-500"
                                  : "bg-red-600"
                            }`}
                          />
                          {med.stockStatus === "in_stock"
                            ? `${t.inStock} · ${med.stockQty} ${med.stockUnit}`
                            : med.stockStatus === "low_stock"
                              ? `${t.lowStock} · ${med.stockQty} ${med.stockUnit}`
                              : t.outOfStock}
                        </span>
                      </td>
                      {showPtrPtc && (
                        <>
                          <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs text-slate-600">
                            {formatINR(med.ptr)}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-800">
                            {formatINR(med.ptc)}
                          </td>
                        </>
                      )}
                      <td className="tabular-nums px-6 py-3.5 text-right font-mono text-sm font-semibold text-slate-900">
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
                    className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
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
                  className="block w-full space-y-2 p-4 text-left active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        {med.brandName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {med.genericSalt}
                      </p>
                    </div>
                    <p className="tabular-nums shrink-0 font-mono text-sm font-semibold text-slate-900">
                      {formatINR(med.mrp)}
                    </p>
                  </div>

                  {showPtrPtc && (
                    <div className="tabular-nums flex items-center gap-3 font-mono text-[11px] text-slate-500">
                      <span>PTR {formatINR(med.ptr)}</span>
                      <span>·</span>
                      <span>PTC {formatINR(med.ptc)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {med.manufacturer} · {med.scheduleType}
                    </span>
                    <span className="tabular-nums inline-flex shrink-0 items-center gap-1.5 font-medium text-slate-700">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          med.stockStatus === "in_stock"
                            ? "bg-emerald-600"
                            : med.stockStatus === "low_stock"
                              ? "bg-amber-500"
                              : "bg-red-600"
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
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-4 py-3 text-xs sm:px-6">
              <div className="flex items-center gap-2 text-slate-500">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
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
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  {t.previous}
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {t.next}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Weekly Audit Log (Clean Table List) */}
        <section
          id="audit"
          className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-6"
        >
          <h2 className="text-base font-bold text-slate-900">
            {t.auditSectionTitle}
          </h2>
          <p className="text-xs text-slate-500">{t.auditSectionSub}</p>

          <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {auditLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 py-2.5 text-xs sm:flex-row sm:items-center"
              >
                <span className="text-slate-800">{log.summary}</span>
                <span className="tabular-nums shrink-0 font-mono text-[11px] text-slate-500">
                  {formatIndianDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Institutional Multi-Column Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-[#0f2942] text-slate-300">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid gap-8 md:grid-cols-12">
            {/* Store Identity & Address */}
            <div className="space-y-3 md:col-span-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.footerStoreInfo}
              </p>
              <div>
                <h3 className="text-base font-bold text-white">
                  {lang === "hi" && store.storeNameHi
                    ? store.storeNameHi
                    : store.storeName}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {store.addressLine1}
                  {store.addressLine2 ? `, ${store.addressLine2}` : ""},{" "}
                  {store.city}, {store.district}, {store.state} –{" "}
                  {store.pincode}
                </p>
              </div>
              <div className="space-y-1.5 pt-1 text-xs text-slate-300">
                <p className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{store.openingHours}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="hover:text-white hover:underline"
                  >
                    {store.phone}
                  </a>
                </p>
                {store.email && (
                  <p className="flex items-center gap-2 break-all">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{store.email}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Quick Verification Links */}
            <div className="space-y-3 md:col-span-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.footerQuickLinks}
              </p>
              <ul className="space-y-2 text-xs">
                <li>
                  <a
                    href="#licenses"
                    className="text-slate-300 transition hover:text-white"
                  >
                    {t.navLicenses} ({licenses.length})
                  </a>
                </li>
                <li>
                  <a
                    href="#pharmacists"
                    className="text-slate-300 transition hover:text-white"
                  >
                    {t.navPharmacists} ({pharmacists.length})
                  </a>
                </li>
                <li>
                  <a
                    href="#stock"
                    className="text-slate-300 transition hover:text-white"
                  >
                    {t.navStock} ({medicines.length})
                  </a>
                </li>
                <li>
                  <a
                    href="/api/public/stock-csv"
                    className="text-slate-300 transition hover:text-white"
                  >
                    {t.exportCsv}
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="text-slate-300 transition hover:text-white"
                  >
                    {t.scanCounterQr}
                  </button>
                </li>
              </ul>
            </div>

            {/* Regulatory & Zero E-Commerce Notice */}
            <div className="space-y-3 md:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.footerComplianceTitle}
              </p>
              <div className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{t.disclaimerTitle}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {t.disclaimerBody}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-3 border-t border-white/10 pt-5 text-[11px] text-slate-400 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-mono font-semibold text-slate-200">
                {store.fsdaCircularRef}
              </span>
              <span>•</span>
              <span>{t.publicAccessNote}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="tabular-nums">
                {t.lastStockSync}:{" "}
                {formatIndianDateTime(store.lastStockSyncedAt)}
              </span>
              <Link
                href="/admin"
                className="no-print font-medium text-slate-200 underline-offset-4 hover:text-white hover:underline"
              >
                {t.adminLogin}
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur-sm md:hidden">
        <a
          href="#licenses"
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-slate-600 active:text-[#143a60]"
        >
          <ShieldCheck className="h-6 w-6 text-slate-700" />
          <span>{t.navLicenses}</span>
        </a>
        <a
          href="#pharmacists"
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-slate-600 active:text-[#143a60]"
        >
          <UserCheck className="h-6 w-6 text-slate-700" />
          <span>{t.navPharmacists}</span>
        </a>
        <a
          href="#stock"
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-slate-600 active:text-[#143a60]"
        >
          <Package className="h-6 w-6 text-slate-700" />
          <span>{t.navStock}</span>
        </a>
        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-[#143a60]"
        >
          <QrCode className="h-6 w-6" />
          <span>QR Code</span>
        </button>
      </nav>

      {/* Medicine Detail Modal */}
      {selectedMed && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
          onClick={() => setSelectedMed(null)}
        >
          <div
            className="animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase text-slate-500">
                  {selectedMed.scheduleType}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedMed.brandName}
                </h3>
                <p className="text-xs text-slate-600">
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
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-slate-400">{t.manufacturer}</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedMed.manufacturer}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.category}</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedMed.category}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.dosageForm}</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedMed.dosageForm}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.packSize}</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedMed.packSize}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.batchNumber}</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900">
                  {selectedMed.batchNumber || "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{t.expiryDate}</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {formatExpiryMonth(selectedMed.expiryMonth)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <p className="text-xs text-slate-500">{t.availability}</p>
                <p className="tabular-nums text-sm font-semibold text-slate-900">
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
                      <p className="tabular-nums font-mono text-xs text-slate-700">
                        {formatINR(selectedMed.ptr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">{t.ptc}</p>
                      <p className="tabular-nums font-mono text-xs font-medium text-slate-800">
                        {formatINR(selectedMed.ptc)}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-[11px] text-slate-400">{t.mrp}</p>
                  <p className="tabular-nums font-mono text-lg font-bold text-slate-900">
                    {formatINR(selectedMed.mrp)}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="animate-modal-in w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {store.fsdaCircularRef}
                </p>
                <h3 className="text-base font-bold text-slate-900">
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

            <div className="mt-4 flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
              <QrCodeDisplay url={publicUrl} size={190} />
              <p className="mt-4 text-sm font-semibold text-slate-900">
                {store.storeName}
              </p>
              <div className="mt-2 flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1">
                <p className="max-w-[220px] truncate font-mono text-xs text-slate-700">
                  {publicUrl}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    copyText("portal-url", publicUrl, "Portal URL")
                  }
                  className="shrink-0 rounded p-0.5 text-slate-400 hover:text-slate-700"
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

      {/* License Document Preview Modal (Supports PDF & Images) */}
      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        title={previewDoc?.formTitle ?? "Drug License"}
        subtitle={
          previewDoc
            ? `${previewDoc.formType} · ${previewDoc.licenseNumber}`
            : undefined
        }
        url={previewDoc?.documentUrl ?? ""}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
