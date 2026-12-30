"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  RotateCcw,
  Search,
  X,
  LayoutGrid,
  Table2,
  MessageCircle,
} from "lucide-react";
import type { DrugLicense, Medicine, Store } from "@/db/schema";
import {
  formatExpiryMonth,
  formatINR,
  getScheduleOption,
} from "@/lib/compliance";
import { dict } from "@/lib/i18n";
import { usePortalLang } from "@/lib/use-portal-lang";
import { buildMedicineInquiryUrl } from "@/lib/portal-url";
import { PublicShell } from "./PublicShell";
import { ScheduleDistributionStrip } from "./PublicStorefrontGraphics";
import { MedicineDetailModal, MedicineLiveCard } from "./PublicCards";
import { HorizontalScrollRow } from "./HorizontalScrollRow";
import { useToast } from "./ui/ToastProvider";

type SortOption = "name" | "mrp_asc" | "mrp_desc" | "qty_desc";

interface PublicStockViewProps {
  store: Store;
  licenses: DrugLicense[];
  medicines: Medicine[];
  initialBaseUrl: string;
  initialQuery?: string;
  initialStatus?: string;
  initialCategory?: string;
}

export function PublicStockView({
  store,
  licenses,
  medicines,
  initialBaseUrl,
  initialQuery = "",
  initialStatus = "all",
  initialCategory = "all",
}: PublicStockViewProps) {
  const toast = useToast();
  const [lang, setLang] = usePortalLang("en");
  const [query, setQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [scheduleFilter, setScheduleFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const t = dict[lang];
  const showPtrPtc =
    store.storeType === "hospital" || store.showWholesalePricing;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedMed(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function copyText(key: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      toast.error("Unable to copy");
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

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== "all" ||
    scheduleFilter !== "all" ||
    categoryFilter !== "all" ||
    sortBy !== "name";

  const filteredMedicines = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = medicines.filter((m) => {
      if (statusFilter !== "all" && m.stockStatus !== statusFilter) return false;
      if (scheduleFilter !== "all" && m.scheduleType !== scheduleFilter)
        return false;
      if (categoryFilter !== "all" && m.category !== categoryFilter)
        return false;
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

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setScheduleFilter("all");
    setCategoryFilter("all");
    setSortBy("name");
  }

  return (
    <PublicShell
      store={store}
      lang={lang}
      onChangeLang={setLang}
      activeRoute="stock"
      initialBaseUrl={initialBaseUrl}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {/* Header Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="no-print inline-flex items-center gap-1 text-xs font-semibold text-[#104edf] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Store Home
              </Link>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <Package className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#081d48] sm:text-2xl">
                    {t.stockSectionTitle}
                  </h1>
                  <p className="text-xs text-[#506080] sm:text-sm">
                    {t.stockSectionSub}
                  </p>
                </div>
              </div>
            </div>

            <a
              href="/api/public/stock-csv"
              className="no-print inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95"
            >
              <Download className="h-3.5 w-3.5" />
              {t.exportCsv}
            </a>
          </div>
        </div>

        {/* Inventory Table Container */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <ScheduleDistributionStrip
            medicines={medicines}
            licenses={licenses}
            activeSchedule={scheduleFilter}
            onSelectSchedule={setScheduleFilter}
          />

          <div className="border-b border-slate-200/80 p-4 sm:px-6">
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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
              <p className="tabular-nums text-xs text-[#506080]">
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

              <div className="no-print hidden items-center rounded-full border border-slate-200 bg-[#f8faff] p-0.5 text-xs font-semibold md:inline-flex">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                    viewMode === "table"
                      ? "bg-white text-[#104edf] shadow-xs"
                      : "text-[#506080]"
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 transition ${
                    viewMode === "cards"
                      ? "bg-white text-[#104edf] shadow-xs"
                      : "text-[#506080]"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Quick Category Strip */}
          {categories.length > 0 && (
            <div className="no-print border-b border-slate-100 bg-[#f8faff]/60 px-4 py-2.5 sm:px-6">
              <HorizontalScrollRow ariaLabel="Filter by category" showArrows={false}>
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className={`shrink-0 snap-start rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    categoryFilter === "all"
                      ? "border-[#104edf] bg-[#104edf] text-white"
                      : "border-slate-200 bg-white text-[#506080] hover:border-[#104edf]/40"
                  }`}
                >
                  {t.allCategories}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setCategoryFilter(categoryFilter === cat ? "all" : cat)
                    }
                    className={`shrink-0 snap-start rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      categoryFilter === cat
                        ? "border-[#104edf] bg-[#104edf] text-white"
                        : "border-slate-200 bg-white text-[#081d48] hover:border-[#104edf]/40"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </HorizontalScrollRow>
            </div>
          )}

          {/* Desktop Cards Grid View (when toggled) */}
          {viewMode === "cards" && (
            <div className="hidden grid-cols-3 gap-4 p-6 md:grid">
              {paginatedMedicines.length === 0 ? (
                <div className="col-span-3 py-10 text-center text-sm text-[#506080]">
                  {t.noMedicinesFound}
                </div>
              ) : (
                paginatedMedicines.map((med) => (
                  <MedicineLiveCard
                    key={med.id}
                    med={med}
                    lang={lang}
                    showPtrPtc={showPtrPtc}
                    inquiryUrl={buildMedicineInquiryUrl(store, med)}
                    onSelect={setSelectedMed}
                  />
                ))
              )}
            </div>
          )}

          {/* Desktop Table */}
          <div className={viewMode === "table" ? "hidden overflow-x-auto md:block" : "hidden"}>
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
                  <th className="px-4 py-3.5 text-right">{t.mrp}</th>
                  <th className="px-6 py-3.5 text-right">WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedMedicines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showPtrPtc ? 9 : 7}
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
                  paginatedMedicines.map((med) => {
                    const schOpt = getScheduleOption(med.scheduleType);
                    return (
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
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#081d48]">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: schOpt.color }}
                            />
                            {med.scheduleType}
                          </span>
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
                        <td className="tabular-nums px-4 py-4 text-right font-mono text-sm font-bold text-[#081d48]">
                          {formatINR(med.mrp)}
                        </td>
                        <td className="no-print px-6 py-4 text-right">
                          {(() => {
                            const waUrl = buildMedicineInquiryUrl(store, med);
                            return waUrl ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                Inquire
                              </a>
                            ) : null;
                          })()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {paginatedMedicines.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-[#506080]">{t.noMedicinesFound}</p>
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
              paginatedMedicines.map((med) => {
                const waUrl = buildMedicineInquiryUrl(store, med);
                return (
                  <div
                    key={med.id}
                    onClick={() => setSelectedMed(med)}
                    className="cursor-pointer space-y-2.5 p-4 text-left active:bg-[#f8faff]"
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
                    {waUrl && (
                      <div className="pt-0.5">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="no-print inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 active:bg-emerald-600 active:text-white"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp Inquire
                        </a>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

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
      </main>

      <MedicineDetailModal
        med={selectedMed}
        showPtrPtc={showPtrPtc}
        lang={lang}
        copiedKey={copiedKey}
        inquiryUrl={
          selectedMed ? buildMedicineInquiryUrl(store, selectedMed) : undefined
        }
        storePhone={store.phone}
        onCopy={copyText}
        onClose={() => setSelectedMed(null)}
      />
    </PublicShell>
  );
}
