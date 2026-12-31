"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  LayoutDashboard,
  Package,
  FileBadge2,
  UserCheck,
  Settings,
  QrCode,
  LogOut,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Loader2,
  ArrowRight,
  Upload,
  ClipboardList,
} from "lucide-react";
import type {
  DrugLicense,
  Medicine,
  Pharmacist,
  StockAuditLog,
  Store,
} from "@/db/schema";
import type { AdminSessionPayload } from "@/lib/auth";
import {
  computeComplianceChecklist,
  formatIndianDateTime,
  getLicenseValidityState,
  getWeeklyComplianceInfo,
} from "@/lib/compliance";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ComplianceRadialGauge,
  ScheduleLicenseBarChart,
  StockDonutChart,
} from "./AdminCharts";
import { AuditTimelineList } from "@/components/PublicCards";
import { StoreBrandLogo } from "@/components/StoreBrandLogo";

function AdminTabSkeleton() {
  return (
    <div className="space-y-4">
      <div className="skeleton-shimmer h-20 w-full rounded-2xl border border-slate-200/80" />
      <div className="skeleton-shimmer h-72 w-full rounded-2xl border border-slate-200/80" />
    </div>
  );
}

const MedicinesManager = dynamic(
  () => import("./MedicinesManager").then((m) => m.MedicinesManager),
  { ssr: false, loading: () => <AdminTabSkeleton /> }
);
const LicensesManager = dynamic(
  () => import("./LicensesManager").then((m) => m.LicensesManager),
  { ssr: false, loading: () => <AdminTabSkeleton /> }
);
const PharmacistsManager = dynamic(
  () => import("./PharmacistsManager").then((m) => m.PharmacistsManager),
  { ssr: false, loading: () => <AdminTabSkeleton /> }
);
const StoreSettingsManager = dynamic(
  () => import("./StoreSettingsManager").then((m) => m.StoreSettingsManager),
  { ssr: false, loading: () => <AdminTabSkeleton /> }
);
const QrStandeeStudio = dynamic(
  () => import("./QrStandeeStudio").then((m) => m.QrStandeeStudio),
  { ssr: false, loading: () => <AdminTabSkeleton /> }
);

export type AdminTabId =
  | "overview"
  | "medicines"
  | "licenses"
  | "pharmacists"
  | "audit"
  | "qr"
  | "settings";

interface AdminDashboardProps {
  admin: AdminSessionPayload;
  initialTab?: AdminTabId;
  initialStore: Store;
  initialLicenses: DrugLicense[];
  initialPharmacists: Pharmacist[];
  initialMedicines: Medicine[];
  initialAuditLogs: StockAuditLog[];
}

export function AdminDashboard({
  admin,
  initialTab = "overview",
  initialStore,
  initialLicenses,
  initialPharmacists,
  initialMedicines,
  initialAuditLogs,
}: AdminDashboardProps) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<AdminTabId>(initialTab);
  const [adminState, setAdminState] = useState<AdminSessionPayload>(admin);
  const [store, setStore] = useState(initialStore);
  const [licenses, setLicenses] = useState(initialLicenses);
  const [pharmacists, setPharmacists] = useState(initialPharmacists);
  const [medicines, setMedicines] = useState(initialMedicines);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);
  const [verifying, setVerifying] = useState(false);
  const [stockInitialFilter, setStockInitialFilter] = useState<string>("all");
  const [openCsvCounter, setOpenCsvCounter] = useState(0);

  function jumpToMedicines(filter = "all", openCsv = false) {
    setStockInitialFilter(filter);
    if (openCsv) setOpenCsvCounter((c) => c + 1);
    setTab("medicines");
  }

  async function refreshAll() {
    const res = await fetch("/api/public/portal", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data.store) setStore(data.store);
      if (data.licenses) setLicenses(data.licenses);
      if (data.pharmacists) setPharmacists(data.pharmacists);
      if (data.medicines) setMedicines(data.medicines);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
    }
    router.refresh();
  }

  async function handleVerifyWeekly() {
    setVerifying(true);
    try {
      const res = await fetch("/api/admin/medicines/verify-weekly", {
        method: "POST",
      });
      if (res.ok) {
        toast.success("Weekly stock ledger verified.");
        await refreshAll();
      } else {
        toast.error("Failed to verify weekly stock ledger.");
      }
    } catch {
      toast.error("Network error while verifying stock.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.info("Signed out.");
    router.push("/admin/login");
    router.refresh();
  }

  const checklist = computeComplianceChecklist({
    store,
    licenses,
    pharmacists,
    medicineCount: medicines.length,
  });
  const weekly = getWeeklyComplianceInfo(store.lastStockSyncedAt);

  const stats = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const m of medicines) {
      if (m.stockStatus === "in_stock") inStock++;
      else if (m.stockStatus === "low_stock") lowStock++;
      else outOfStock++;
    }
    const activeLicenses = licenses.filter(
      (l) => getLicenseValidityState(l.expiryDate, l.status) === "active"
    ).length;
    const expiringLicenses = licenses.filter((l) => {
      const st = getLicenseValidityState(l.expiryDate, l.status);
      return (
        st === "expiring_soon" ||
        st === "expired" ||
        st === "renewal_pending"
      );
    }).length;
    const onDutyPharmacists = pharmacists.filter((p) => p.isOnDuty).length;
    return {
      total: medicines.length,
      inStock,
      lowStock,
      outOfStock,
      activeLicenses,
      expiringLicenses,
      onDutyPharmacists,
    };
  }, [medicines, licenses, pharmacists]);

  const navItems: { id: AdminTabId; label: string; icon: React.ReactNode }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "medicines",
      label: `Medicines (${medicines.length})`,
      icon: <Package className="h-4 w-4" />,
    },
    {
      id: "licenses",
      label: `Licenses (${licenses.length})`,
      icon: <FileBadge2 className="h-4 w-4" />,
    },
    {
      id: "pharmacists",
      label: `Pharmacists (${pharmacists.length})`,
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      id: "audit",
      label: `Audit Log (${auditLogs.length})`,
      icon: <ClipboardList className="h-4 w-4" />,
    },
    {
      id: "qr",
      label: "Counter QR",
      icon: <QrCode className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Store & Hero",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8fb] pb-24 text-[#081d48] md:pb-10">
      {/* Cohesive Brand Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-[0_1px_12px_rgba(8,29,72,0.04)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <StoreBrandLogo
              logoUrl={store.logoUrl}
              storeName={store.storeName}
              sizeClass="h-8 w-8"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-extrabold text-[#081d48]">
                  {store.storeName}
                </p>
                <span className="tabular-nums hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 sm:inline">
                  {checklist.score}% Compliant
                </span>
              </div>
              <p className="truncate text-xs text-[#506080]">
                {adminState.name} · {adminState.email}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Public Portal</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#081d48] px-3.5 text-xs font-semibold text-white transition hover:bg-[#104edf]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Clean Pill Tabs */}
        <div className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 sm:px-6">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === item.id
                  ? "bg-[#104edf] text-white shadow-xs"
                  : "text-[#506080] hover:bg-[#f4f7ff] hover:text-[#081d48]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {tab === "overview" && (
          <div className="space-y-6">
            {/* Verification + Quick CSV Sync Banner */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)] sm:flex-row sm:items-center sm:p-6">
              <div>
                <p className="font-mono text-xs font-semibold text-[#104edf]">
                  {store.fsdaCircularRef} · 7-Day Stock Verification
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-[#081d48]">
                  Weekly Ledger:{" "}
                  {weekly.state === "compliant"
                    ? "Compliant"
                    : weekly.state === "due_soon"
                      ? "Update Due Soon"
                      : "Overdue"}
                </h2>
                <p className="mt-0.5 text-xs text-[#506080]">
                  Last verified{" "}
                  <span className="font-semibold text-[#081d48]">
                    {formatIndianDateTime(store.lastStockSyncedAt)}
                  </span>{" "}
                  · {weekly.daysRemaining} day(s) remaining.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab("settings")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#104edf]" />
                  Edit Store &amp; Hero
                </button>
                <button
                  type="button"
                  onClick={() => jumpToMedicines("all", true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-4 text-xs font-semibold text-white transition hover:brightness-95"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Update Stock via CSV
                </button>
                <button
                  type="button"
                  onClick={() => setTab("qr")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  QR Standee
                </button>
                <button
                  type="button"
                  onClick={handleVerifyWeekly}
                  disabled={verifying}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#15803d] px-4 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {verifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Verify Weekly Now
                </button>
              </div>
            </div>

            {/* Visual Analytics Graphics Grid */}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-3">
                <ComplianceRadialGauge
                  score={checklist.score}
                  passedCount={checklist.items.filter((i) => i.passed).length}
                  totalCount={checklist.items.length}
                />
              </div>
              <div className="lg:col-span-4">
                <StockDonutChart
                  inStock={stats.inStock}
                  lowStock={stats.lowStock}
                  outOfStock={stats.outOfStock}
                  onSelectFilter={(status) => jumpToMedicines(status, false)}
                />
              </div>
              <div className="lg:col-span-5">
                <ScheduleLicenseBarChart
                  medicines={medicines}
                  licenses={licenses}
                  onManageLicenses={() => setTab("licenses")}
                />
              </div>
            </div>

            {/* Clean Typographic KPI Grid */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setTab("medicines")}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 sm:p-5"
              >
                <p className="text-xs font-medium text-slate-500">
                  Total Medicines
                </p>
                <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-slate-900">
                  {stats.total}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-600">
                  {stats.inStock} in stock
                  <ArrowRight className="h-3 w-3" />
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("medicines")}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 sm:p-5"
              >
                <p className="text-xs font-medium text-slate-500">
                  Stock Alerts
                </p>
                <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-slate-900">
                  {stats.lowStock + stats.outOfStock}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {stats.lowStock} low · {stats.outOfStock} out
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("licenses")}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 sm:p-5"
              >
                <p className="text-xs font-medium text-slate-500">
                  Drug Licenses
                </p>
                <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-slate-900">
                  {stats.activeLicenses}/{licenses.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {stats.expiringLicenses > 0
                    ? `${stats.expiringLicenses} need attention`
                    : "All valid"}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("pharmacists")}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 sm:p-5"
              >
                <p className="text-xs font-medium text-slate-500">
                  On-Duty Staff
                </p>
                <p className="tabular-nums mt-2 font-mono text-2xl font-bold text-slate-900">
                  {stats.onDutyPharmacists}/{pharmacists.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">UPPC registered</p>
              </button>
            </div>

            {/* 5-Point Checklist */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  UP FSDA Inspection Readiness Checklist
                </h3>
                <span className="tabular-nums font-mono text-xs font-semibold text-slate-700">
                  {checklist.score}%
                </span>
              </div>
              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {checklist.items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-4 py-3 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">
                          {item.label}
                        </p>
                        <p className="text-slate-500">{item.detail}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-medium ${
                        item.passed ? "text-emerald-700" : "text-amber-700"
                      }`}
                    >
                      {item.passed ? "Pass" : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Audit Trail */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h3 className="text-sm font-bold text-slate-900">
                Recent Audit Trail
              </h3>
              <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-1 py-2.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="text-slate-800">{log.summary}</span>{" "}
                      <span className="text-slate-400">
                        ({log.performedBy})
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 font-mono text-[11px] text-slate-500">
                      {formatIndianDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "medicines" && (
          <MedicinesManager
            medicines={medicines}
            licenses={licenses}
            initialStatusFilter={stockInitialFilter}
            openCsvSignal={openCsvCounter}
            onRefresh={refreshAll}
          />
        )}
        {tab === "licenses" && (
          <LicensesManager licenses={licenses} onRefresh={refreshAll} />
        )}
        {tab === "pharmacists" && (
          <PharmacistsManager
            pharmacists={pharmacists}
            onRefresh={refreshAll}
          />
        )}
        {tab === "audit" && (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                    <ClipboardList className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[#081d48]">
                      Weekly Verification &amp; Audit Log
                    </h2>
                    <p className="text-xs text-[#506080]">
                      Last verified {formatIndianDateTime(store.lastStockSyncedAt)} ·{" "}
                      {weekly.daysRemaining} day(s) remaining in 7-day cycle
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleVerifyWeekly}
                  disabled={verifying}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {verifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Verify Stock Now
                </button>
              </div>
              {auditLogs.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#506080]">
                  No audit events recorded yet.
                </p>
              ) : (
                <AuditTimelineList logs={auditLogs} />
              )}
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
                <div>
                  <h3 className="text-sm font-bold text-[#081d48]">
                    5-Point UP FSDA Inspection Readiness Checklist
                  </h3>
                  <p className="text-xs text-[#506080]">
                    Circular {store.fsdaCircularRef} mandatory statutory disclosures
                  </p>
                </div>
                <span className="tabular-nums rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-xs font-bold text-emerald-700">
                  {checklist.score}% Ready
                </span>
              </div>
              <div className="divide-y divide-slate-100 px-5 sm:px-6">
                {checklist.items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-4 py-3.5 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      )}
                      <div>
                        <p className="font-semibold text-[#081d48]">
                          {item.label}
                        </p>
                        <p className="text-[#506080]">{item.detail}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-semibold ${
                        item.passed
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {item.passed ? "Verified" : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
        {tab === "qr" && (
          <QrStandeeStudio
            store={store}
            licenses={licenses}
            pharmacists={pharmacists}
            onRefresh={refreshAll}
          />
        )}
        {tab === "settings" && (
          <StoreSettingsManager
            store={store}
            admin={adminState}
            onRefresh={refreshAll}
            onAdminUpdated={(next) => setAdminState(next)}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 py-2 backdrop-blur-sm md:hidden">
        {[
          {
            id: "overview" as AdminTabId,
            label: "Home",
            icon: <LayoutDashboard className="h-6 w-6" />,
          },
          {
            id: "medicines" as AdminTabId,
            label: "Stock",
            icon: <Package className="h-6 w-6" />,
          },
          {
            id: "licenses" as AdminTabId,
            label: "Licenses",
            icon: <FileBadge2 className="h-6 w-6" />,
          },
          {
            id: "pharmacists" as AdminTabId,
            label: "Staff",
            icon: <UserCheck className="h-6 w-6" />,
          },
          {
            id: "qr" as AdminTabId,
            label: "QR",
            icon: <QrCode className="h-6 w-6" />,
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition ${
              tab === item.id
                ? "bg-[#eef4ff] text-[#104edf]"
                : "text-[#506080]"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
