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
    <div
      id="home"
      className="flex min-h-screen flex-col bg-white pb-24 text-[#081d48] md:pb-0"
    >
      {/* Top Regulatory Bar */}
      <div className="border-b border-slate-200/80 bg-[#f6f8fc] text-[#506080]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6">
          <span className="truncate font-medium">{t.topDirectiveBadge}</span>
          <span className="hidden sm:inline">{t.publicAccessNote}</span>
        </div>
      </div>

      {/* AnandPharmacy-Style Clean Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[74px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Cross + Heart Brand Mark */}
          <a
            href="#home"
            className="flex min-w-0 items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#081d48] sm:text-xl"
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
            <span className="truncate">
              {lang === "hi" && store.storeNameHi
                ? store.storeNameHi
                : store.storeName}
            </span>
          </a>

          {/* Center Nav Links */}
          <nav className="no-print hidden items-center gap-6 text-sm font-semibold text-[#081d48] lg:flex">
            <a
              href="#home"
              className="relative text-[#104edf] after:absolute after:-bottom-1.5 after:left-1/5 after:right-1/5 after:h-[3px] after:rounded-full after:bg-[#104edf]"
            >
              {t.navOverview}
            </a>
            <a href="#pharmacists" className="transition hover:text-[#104edf]">
              {t.navPharmacists}
            </a>
            <a href="#licenses" className="transition hover:text-[#104edf]">
              {t.navLicenses}
            </a>
            <a href="#stock" className="transition hover:text-[#104edf]">
              {t.navStock}
            </a>
            <a href="#audit" className="transition hover:text-[#104edf]">
              {t.navAudit}
            </a>
          </nav>

          {/* Right Action Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang === "en" ? "हिंदी" : "EN"}</span>
            </button>

            <a
              href={`tel:${store.phone.replace(/\s+/g, "")}`}
              className="no-print hidden h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-4 text-xs font-semibold text-white transition hover:brightness-95 sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{t.callNow}</span>
            </a>

            <Link
              href="/admin"
              className="no-print inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#081d48] transition hover:bg-slate-50"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.adminLogin}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Storefront Illustration Banner + Curved White Arch */}
      <div className="relative w-full overflow-hidden bg-[#dce8ff]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/pharmacy-storefront.svg"
          alt={`${store.storeName} storefront illustration`}
          className="block max-h-[340px] w-full object-cover object-center sm:max-h-[380px]"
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

      {/* Centered Bold Editorial Hero Intro */}
      <section className="bg-white px-4 pb-10 pt-6 text-center sm:px-6 sm:pb-14 sm:pt-10">
        <div className="mx-auto max-w-4xl">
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
        </div>
      </section>

      <main className="w-full flex-1 bg-[#f7f8fb] py-8">
        <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
          {/* Store Compliance Record Strip */}
          <section
            id="overview"
            className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white"
          >
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#081d48]">
                {weekly.state === "compliant" ? (
                  <CheckCircle2 className="h-4 w-4 text-[#15803d]" />
                ) : weekly.state === "due_soon" ? (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600" />
                )}
                <span>
                  {weekly.state === "compliant"
                    ? t.compliantLabel
                    : weekly.state === "due_soon"
                      ? t.dueSoonLabel
                      : t.overdueLabel}
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-normal text-[#506080]">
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
                  className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-[#081d48] hover:bg-slate-50 sm:inline-flex"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {t.printSummary}
                </button>
              </div>
            </div>

            <dl className="grid divide-y divide-slate-100 text-xs sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="p-4 sm:px-6">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.proprietor}
                </dt>
                <dd className="mt-1 font-semibold text-[#081d48]">
                  {store.proprietorName}
                </dd>
                <dd className="mt-0.5 text-[#506080]">
                  {store.constitution}
                  {store.gstin ? ` · GSTIN ${store.gstin}` : ""}
                </dd>
              </div>

              <div className="p-4 sm:px-6">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.openingHours}
                </dt>
                <dd className="mt-1 font-semibold text-[#081d48]">
                  {store.openingHours}
                </dd>
                <dd className="mt-0.5 text-[#506080]">
                  <Clock className="mr-1 inline h-3 w-3 text-slate-400" />
                  {store.city}
                </dd>
              </div>

              <div className="p-4 sm:px-6">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.contact}
                </dt>
                <dd className="mt-1 font-semibold text-[#081d48]">
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="hover:text-[#104edf]"
                  >
                    {store.phone}
                  </a>
                </dd>
                {store.email && (
                  <dd className="mt-0.5 break-all text-[#506080]">
                    <Mail className="mr-1 inline h-3 w-3 text-slate-400" />
                    {store.email}
                  </dd>
                )}
              </div>

              <div className="p-4 sm:px-6">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.fsdaDivision}
                </dt>
                <dd className="mt-1 font-medium leading-snug text-[#081d48]">
                  {store.fsdaDivision}
                </dd>
              </div>
            </dl>
          </section>

        {/* Licenses & Registered Pharmacists (Registry Panels) */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Drug Licenses */}
          <section
            id="licenses"
            className="scroll-mt-20 overflow-hidden rounded-lg border border-zinc-200 bg-white lg:col-span-7"
          >
            <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3">
              <h2 className="text-sm font-bold text-zinc-900">
                {t.licensesSectionTitle}
              </h2>
              <p className="text-xs text-zinc-500">{t.licensesSectionSub}</p>
            </div>

            <div className="divide-y divide-zinc-200">
              {licenses.map((lic) => {
                const validity = getLicenseValidityState(
                  lic.expiryDate,
                  lic.status
                );
                const daysLeft = getDaysUntilDate(lic.expiryDate);
                const isCopied = copiedKey === `lic-${lic.id}`;
                return (
                  <div key={lic.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold uppercase text-[#15803d]">
                          {lic.formType}
                        </span>
                        <h3 className="mt-0.5 text-sm font-semibold text-zinc-900">
                          {lic.formTitle}
                        </h3>
                      </div>

                      <span className="tabular-nums inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-700">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            validity === "active"
                              ? "bg-[#15803d]"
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

                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                      <div className="col-span-2 sm:col-span-1">
                        <p className="text-zinc-400">{t.licenseNumber}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <p className="break-all font-mono font-semibold text-zinc-900">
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
                            className="no-print shrink-0 rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                            title={t.copy}
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-[#15803d]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <p className="text-zinc-400">{t.issueDate}</p>
                        <p className="mt-0.5 font-medium text-zinc-800">
                          {formatIndianDate(lic.issueDate)}
                        </p>
                      </div>
                      <div>
                        <p className="text-zinc-400">{t.validUpto}</p>
                        <p className="mt-0.5 font-medium text-zinc-800">
                          {formatIndianDate(lic.expiryDate)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                      <span>
                        {t.issuedBy}:{" "}
                        <span className="text-zinc-700">
                          {lic.issuingAuthority}
                        </span>
                      </span>
                      {lic.documentUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(lic)}
                          className="no-print inline-flex items-center gap-1 font-medium text-[#15803d] hover:underline"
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
            className="scroll-mt-20 overflow-hidden rounded-lg border border-zinc-200 bg-white lg:col-span-5"
          >
            <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3">
              <h2 className="text-sm font-bold text-zinc-900">
                {t.pharmacistSectionTitle}
              </h2>
              <p className="text-xs text-zinc-500">{t.pharmacistSectionSub}</p>
            </div>

            <div className="divide-y divide-zinc-200">
              {pharmacists.map((ph) => {
                const isCopied = copiedKey === `ph-${ph.id}`;
                return (
                  <div
                    key={ph.id}
                    className="flex flex-row items-start gap-4 p-4 sm:p-5"
                  >
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded border border-zinc-200 bg-zinc-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ph.photoUrl || "/images/pharmacist-1.svg"}
                        alt={ph.fullName}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-zinc-900">
                          {ph.fullName}
                        </h3>
                        {ph.isOnDuty && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803d]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#15803d]" />
                            {t.onDutyNow}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-zinc-600">
                        {ph.qualification}
                        {ph.isPrimary ? ` · ${t.primaryInCharge}` : ""}
                      </p>

                      <div className="grid grid-cols-1 gap-2 pt-1 text-xs sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] text-zinc-400">
                            {t.uppcReg}
                          </p>
                          <div className="flex items-center gap-1">
                            <p className="font-mono font-semibold text-zinc-900">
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
                              className="no-print rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                              title={t.copy}
                            >
                              {isCopied ? (
                                <Check className="h-3 w-3 text-[#15803d]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] text-zinc-400">
                            {t.validTill}
                          </p>
                          <p className="font-medium text-zinc-800">
                            {formatIndianDate(ph.regValidUpto)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500">
                        <span>{ph.dutyShift}</span>
                        <a
                          href="https://uppc.in"
                          target="_blank"
                          rel="noreferrer"
                          className="no-print inline-flex items-center gap-1 font-medium text-[#15803d] hover:underline"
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
          className="scroll-mt-20 overflow-hidden rounded-lg border border-zinc-200 bg-white"
        >
          <div className="border-b border-zinc-200 bg-zinc-50 px-4 py-3.5 sm:px-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-bold text-zinc-900 sm:text-base">
                  {t.stockSectionTitle}
                </h2>
                <p className="text-xs text-zinc-500">{t.stockSectionSub}</p>
              </div>

              <a
                href="/api/public/stock-csv"
                className="no-print inline-flex h-8 w-fit items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <Download className="h-3.5 w-3.5 text-zinc-500" />
                {t.exportCsv}
              </a>
            </div>
          </div>

          <div className="border-b border-zinc-200 p-4 sm:px-6">
            {/* Simple Status Filter Tabs */}
            <div className="no-print no-scrollbar -mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 text-xs sm:mx-0 sm:flex-wrap sm:px-0">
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
                  className={`tabular-nums shrink-0 rounded-md border px-3 py-1.5 font-medium transition ${
                    statusFilter === chip.id
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Search & Filters */}
            <div className="no-print mt-3 grid gap-2.5 sm:grid-cols-12 sm:gap-3">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-md border border-zinc-300 bg-white py-2 pl-9 pr-8 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#15803d] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700"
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
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 focus:border-[#15803d] focus:outline-none"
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
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 focus:border-[#15803d] focus:outline-none"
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
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 focus:border-[#15803d] focus:outline-none"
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
                    className="inline-flex shrink-0 items-center justify-center rounded-md border border-zinc-300 bg-white px-2.5 text-zinc-600 hover:bg-zinc-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <p className="tabular-nums mt-3 text-xs text-zinc-500">
              {t.showingResults}{" "}
              <span className="font-semibold text-zinc-800">
                {filteredMedicines.length}
              </span>{" "}
              {t.of}{" "}
              <span className="font-semibold text-zinc-800">
                {medicines.length}
              </span>{" "}
              {t.items}
            </p>
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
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
              <tbody className="divide-y divide-zinc-100">
                {paginatedMedicines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showPtrPtc ? 8 : 6}
                      className="px-6 py-12 text-center"
                    >
                      <p className="text-sm text-zinc-500">
                        {t.noMedicinesFound}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="mt-3 rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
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
                      className="cursor-pointer transition hover:bg-zinc-50"
                    >
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-zinc-900">
                          {med.brandName}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {med.dosageForm} · {med.packSize}
                          {med.expiryMonth
                            ? ` · Exp ${formatExpiryMonth(med.expiryMonth)}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-700">
                        {med.genericSalt}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-500">
                        {med.manufacturer}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-block rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                          {med.scheduleType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="tabular-nums inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              med.stockStatus === "in_stock"
                                ? "bg-[#15803d]"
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
                          <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs text-zinc-600">
                            {formatINR(med.ptr)}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs font-medium text-zinc-800">
                            {formatINR(med.ptc)}
                          </td>
                        </>
                      )}
                      <td className="tabular-nums px-6 py-3.5 text-right font-mono text-sm font-semibold text-zinc-900">
                        {formatINR(med.mrp)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-zinc-100 md:hidden">
            {paginatedMedicines.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-zinc-500">{t.noMedicinesFound}</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700"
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
                  className="block w-full space-y-2 p-4 text-left active:bg-zinc-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900">
                        {med.brandName}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600">
                        {med.genericSalt}
                      </p>
                    </div>
                    <p className="tabular-nums shrink-0 font-mono text-sm font-semibold text-zinc-900">
                      {formatINR(med.mrp)}
                    </p>
                  </div>

                  {showPtrPtc && (
                    <div className="tabular-nums flex items-center gap-3 font-mono text-[11px] text-zinc-500">
                      <span>PTR {formatINR(med.ptr)}</span>
                      <span>·</span>
                      <span>PTC {formatINR(med.ptc)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                    <span className="truncate">
                      {med.manufacturer} · {med.scheduleType}
                    </span>
                    <span className="tabular-nums inline-flex shrink-0 items-center gap-1.5 font-medium text-zinc-700">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          med.stockStatus === "in_stock"
                            ? "bg-[#15803d]"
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
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-xs sm:px-6">
              <div className="flex items-center gap-2 text-zinc-500">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs font-medium text-zinc-700"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="tabular-nums text-zinc-500">
                  Page <strong className="text-zinc-800">{safePage}</strong> /{" "}
                  {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  {t.previous}
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
                >
                  {t.next}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Weekly Audit Log */}
        <section
          id="audit"
          className="scroll-mt-20 overflow-hidden rounded-lg border border-zinc-200 bg-white"
        >
          <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3">
            <h2 className="text-sm font-bold text-zinc-900">
              {t.auditSectionTitle}
            </h2>
            <p className="text-xs text-zinc-500">{t.auditSectionSub}</p>
          </div>

          <div className="divide-y divide-zinc-100 px-5">
            {auditLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-center"
              >
                <span className="text-zinc-800">{log.summary}</span>
                <span className="tabular-nums shrink-0 font-mono text-[11px] text-zinc-500">
                  {formatIndianDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
        </div>
      </main>

      {/* Plain, Authentic Light Store Footer (No Dark SaaS Columns) */}
      <footer className="mt-8 border-t border-zinc-200 bg-white text-xs text-zinc-600">
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-7 sm:px-6">
          <div className="flex flex-col justify-between gap-4 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-bold text-zinc-900">
                {lang === "hi" && store.storeNameHi
                  ? store.storeNameHi
                  : store.storeName}
              </p>
              <p className="mt-0.5 text-zinc-500">
                {store.addressLine1}, {store.city}, {store.district} –{" "}
                {store.pincode} · {store.phone}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium text-zinc-700">
              <a href="#licenses" className="hover:text-[#15803d]">
                {t.navLicenses}
              </a>
              <a href="#pharmacists" className="hover:text-[#15803d]">
                {t.navPharmacists}
              </a>
              <a href="#stock" className="hover:text-[#15803d]">
                {t.navStock}
              </a>
              <a href="/api/public/stock-csv" className="hover:text-[#15803d]">
                {t.exportCsv}
              </a>
              <Link href="/admin" className="no-print hover:text-[#15803d]">
                {t.adminLogin}
              </Link>
            </div>
          </div>

          <div className="space-y-1 text-[11px] leading-relaxed text-zinc-500">
            <p className="font-semibold text-zinc-700">{t.disclaimerTitle}</p>
            <p>{t.disclaimerBody}</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Nav (Large h-6 w-6 icons) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-zinc-200 bg-white px-2 py-2 md:hidden">
        <a
          href="#licenses"
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-zinc-600 active:text-[#15803d]"
        >
          <ShieldCheck className="h-6 w-6 text-zinc-700" />
          <span>{t.navLicenses}</span>
        </a>
        <a
          href="#pharmacists"
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-zinc-600 active:text-[#15803d]"
        >
          <UserCheck className="h-6 w-6 text-zinc-700" />
          <span>{t.navPharmacists}</span>
        </a>
        <a
          href="#stock"
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-zinc-600 active:text-[#15803d]"
        >
          <Package className="h-6 w-6 text-zinc-700" />
          <span>{t.navStock}</span>
        </a>
        <button
          type="button"
          onClick={() => setShowQrModal(true)}
          className="flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold text-[#15803d]"
        >
          <QrCode className="h-6 w-6" />
          <span>QR Code</span>
        </button>
      </nav>

      {/* Medicine Detail Modal */}
      {selectedMed && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 sm:items-center sm:p-4"
          onClick={() => setSelectedMed(null)}
        >
          <div
            className="animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-xl border border-zinc-200 bg-white p-5 shadow-xl sm:rounded-lg sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase text-zinc-500">
                  {selectedMed.scheduleType}
                </span>
                <h3 className="mt-1 text-lg font-bold text-zinc-900">
                  {selectedMed.brandName}
                </h3>
                <p className="text-xs text-zinc-600">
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
                  className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                  title={t.copy}
                >
                  {copiedKey === `med-${selectedMed.id}` ? (
                    <Check className="h-4 w-4 text-[#15803d]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMed(null)}
                  className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-xs">
              <div>
                <p className="text-zinc-400">{t.manufacturer}</p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {selectedMed.manufacturer}
                </p>
              </div>
              <div>
                <p className="text-zinc-400">{t.category}</p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {selectedMed.category}
                </p>
              </div>
              <div>
                <p className="text-zinc-400">{t.dosageForm}</p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {selectedMed.dosageForm}
                </p>
              </div>
              <div>
                <p className="text-zinc-400">{t.packSize}</p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {selectedMed.packSize}
                </p>
              </div>
              <div>
                <p className="text-zinc-400">{t.batchNumber}</p>
                <p className="mt-0.5 font-mono font-semibold text-zinc-900">
                  {selectedMed.batchNumber || "—"}
                </p>
              </div>
              <div>
                <p className="text-zinc-400">{t.expiryDate}</p>
                <p className="mt-0.5 font-medium text-zinc-900">
                  {formatExpiryMonth(selectedMed.expiryMonth)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white p-4">
              <div>
                <p className="text-xs text-zinc-500">{t.availability}</p>
                <p className="tabular-nums text-sm font-semibold text-zinc-900">
                  {selectedMed.stockStatus === "out_of_stock"
                    ? t.outOfStock
                    : `${selectedMed.stockQty} ${selectedMed.stockUnit}`}
                </p>
              </div>

              <div className="flex items-end gap-4 text-right">
                {showPtrPtc && (
                  <>
                    <div>
                      <p className="text-[11px] text-zinc-400">{t.ptr}</p>
                      <p className="tabular-nums font-mono text-xs text-zinc-700">
                        {formatINR(selectedMed.ptr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-400">{t.ptc}</p>
                      <p className="tabular-nums font-mono text-xs font-medium text-zinc-800">
                        {formatINR(selectedMed.ptc)}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-[11px] text-zinc-400">{t.mrp}</p>
                  <p className="tabular-nums font-mono text-lg font-bold text-zinc-900">
                    {formatINR(selectedMed.mrp)}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-zinc-500">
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 sm:items-center sm:p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="animate-modal-in w-full max-w-md rounded-t-xl border border-zinc-200 bg-white p-5 shadow-xl sm:rounded-lg sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-zinc-500">
                  {store.fsdaCircularRef}
                </p>
                <h3 className="text-base font-bold text-zinc-900">
                  {t.scanCounterQr}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-md border border-zinc-200 bg-zinc-50 p-6 text-center">
              <QrCodeDisplay url={publicUrl} size={190} />
              <p className="mt-4 text-sm font-semibold text-zinc-900">
                {store.storeName}
              </p>
              <div className="mt-2 flex max-w-full items-center gap-1.5 rounded border border-zinc-200 bg-white px-2.5 py-1">
                <p className="max-w-[220px] truncate font-mono text-xs text-zinc-700">
                  {publicUrl}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    copyText("portal-url", publicUrl, "Portal URL")
                  }
                  className="shrink-0 rounded p-0.5 text-zinc-400 hover:text-zinc-700"
                  title={t.copy}
                >
                  {copiedKey === "portal-url" ? (
                    <Check className="h-3.5 w-3.5 text-[#15803d]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <p className="mt-3 text-xs text-zinc-500">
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
