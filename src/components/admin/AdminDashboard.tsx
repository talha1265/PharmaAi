"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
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
  PackageCheck,
  AlertCircle,
  XCircle,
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
import { MedicinesManager } from "./MedicinesManager";
import { LicensesManager } from "./LicensesManager";
import { PharmacistsManager } from "./PharmacistsManager";
import { StoreSettingsManager } from "./StoreSettingsManager";
import { QrStandeeStudio } from "./QrStandeeStudio";

type TabId =
  | "overview"
  | "medicines"
  | "licenses"
  | "pharmacists"
  | "qr"
  | "settings";

interface AdminDashboardProps {
  admin: AdminSessionPayload;
  initialStore: Store;
  initialLicenses: DrugLicense[];
  initialPharmacists: Pharmacist[];
  initialMedicines: Medicine[];
  initialAuditLogs: StockAuditLog[];
}

export function AdminDashboard({
  admin,
  initialStore,
  initialLicenses,
  initialPharmacists,
  initialMedicines,
  initialAuditLogs,
}: AdminDashboardProps) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<TabId>("overview");
  const [store, setStore] = useState(initialStore);
  const [licenses, setLicenses] = useState(initialLicenses);
  const [pharmacists, setPharmacists] = useState(initialPharmacists);
  const [medicines, setMedicines] = useState(initialMedicines);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);
  const [verifying, setVerifying] = useState(false);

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
        toast.success("Weekly stock ledger verified & timestamped!");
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
    toast.info("Signed out safely.");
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
      return st === "expiring_soon" || st === "expired" || st === "renewal_pending";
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

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference - (checklist.score / 100) * circumference;

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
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
      id: "qr",
      label: "Counter QR",
      icon: <QrCode className="h-4 w-4" />,
    },
    {
      id: "settings",
      label: "Store & Security",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7f9] pb-20 md:pb-10">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 via-teal-800 to-emerald-800 text-white shadow-sm ring-1 ring-teal-950/15 sm:h-10 sm:w-10">
              <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <p className="truncate text-sm font-bold text-slate-900">
                  {store.storeName}
                </p>
                <span
                  className={`tabular-nums rounded-full px-2 py-0.5 font-mono text-[10px] font-bold sm:text-[11px] ${
                    checklist.score === 100
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {checklist.score}% Ready
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                {admin.name} • {admin.email}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/"
              target="_blank"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:bg-teal-50/40 sm:px-3"
              title="View Public Portal"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <ExternalLink className="h-3.5 w-3.5 text-teal-700" />
              <span className="hidden sm:inline">View Public Portal</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:px-3"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Pill Navigation Tabs */}
        <div className="no-scrollbar hidden mx-auto max-w-7xl gap-1.5 overflow-x-auto border-t border-slate-100/90 px-4 py-2 sm:px-6 md:flex">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? "bg-teal-50 text-teal-900 ring-1 ring-teal-200/80 shadow-2xs"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              <span className={tab === item.id ? "text-teal-700" : "text-slate-400"}>
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </div>

        {/* Compact Secondary Mobile Tabs (QR & Settings quick switch) */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-3.5 py-2 md:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                tab === item.id
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7">
        {tab === "overview" && (
          <div className="space-y-6">
            {/* Hero Compliance Score & Weekly Verify Card */}
            <div className="card-premium bg-clinical-grid flex flex-col justify-between gap-5 rounded-3xl bg-gradient-to-br from-white via-white to-teal-50/70 p-5 sm:p-7 lg:flex-row lg:items-center">
              <div className="flex items-center gap-4 sm:gap-5">
                {/* Circular Progress Ring */}
                <div className="relative h-16 w-16 shrink-0 sm:h-20 sm:w-20">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="7"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="none"
                      stroke={checklist.score === 100 ? "#0d9488" : "#d97706"}
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-sm font-extrabold text-slate-900 sm:text-base">
                      {checklist.score}%
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold text-teal-700 sm:text-xs">
                    {store.fsdaCircularRef} • 7-DAY MANDATE
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900 sm:text-xl">
                    Weekly Ledger:{" "}
                    {weekly.state === "compliant"
                      ? "Compliant"
                      : weekly.state === "due_soon"
                        ? "Update Due Soon"
                        : "Overdue"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Last verified{" "}
                    <strong className="text-slate-800">
                      {formatIndianDateTime(store.lastStockSyncedAt)}
                    </strong>{" "}
                    • {weekly.daysRemaining}d remaining.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => setTab("qr")}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <QrCode className="h-4 w-4 text-teal-700" />
                  Print QR Standee
                </button>
                <button
                  type="button"
                  onClick={handleVerifyWeekly}
                  disabled={verifying}
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
                >
                  {verifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Mark Weekly Stock Verified Now
                </button>
              </div>
            </div>

            {/* KPI Stat Cards (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setTab("medicines")}
                className="card-premium card-premium-hover group rounded-2xl p-4 text-left sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Total Medicines
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-200/60">
                    <PackageCheck className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.total}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  {stats.inStock} in stock
                  <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("medicines")}
                className="card-premium card-premium-hover group rounded-2xl p-4 text-left sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Stock Alerts
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-200/60">
                    <AlertCircle className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.lowStock + stats.outOfStock}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-semibold text-amber-700">
                    {stats.lowStock} low
                  </span>{" "}
                  •{" "}
                  <span className="font-semibold text-rose-700">
                    {stats.outOfStock} out
                  </span>
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("licenses")}
                className="card-premium card-premium-hover group rounded-2xl p-4 text-left sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Drug Licenses
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-200/60">
                    <FileBadge2 className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.activeLicenses}/{licenses.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {stats.expiringLicenses > 0 ? (
                    <span className="font-semibold text-amber-700">
                      {stats.expiringLicenses} need attention
                    </span>
                  ) : (
                    <span className="font-medium text-emerald-700">
                      All active &amp; valid
                    </span>
                  )}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTab("pharmacists")}
                className="card-premium card-premium-hover group rounded-2xl p-4 text-left sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    On-Duty Staff
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-200/60">
                    <UserCheck className="h-4 w-4" />
                  </span>
                </div>
                <p className="tabular-nums mt-2.5 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.onDutyPharmacists}/{pharmacists.length}
                </p>
                <p className="mt-1 text-xs font-medium text-teal-700">
                  UPPC registered roster
                </p>
              </button>
            </div>

            {/* Attention Strip (if low/out stock or expiring license) */}
            {(stats.outOfStock > 0 || stats.expiringLicenses > 0) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs text-amber-950">
                <div className="flex items-center gap-2.5">
                  <XCircle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>Action Recommended:</strong>{" "}
                    {stats.outOfStock > 0
                      ? `${stats.outOfStock} medicine(s) marked out of stock.`
                      : ""}{" "}
                    {stats.expiringLicenses > 0
                      ? `${stats.expiringLicenses} drug license(s) nearing expiry or renewal.`
                      : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTab(stats.outOfStock > 0 ? "medicines" : "licenses")
                  }
                  className="font-bold text-amber-900 underline hover:text-amber-700"
                >
                  Review Now
                </button>
              </div>
            )}

            {/* 5-Point Compliance Checklist */}
            <div className="card-premium rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  UP FSDA Inspection Readiness Checklist
                </h3>
                <span className="tabular-nums font-mono text-sm font-bold text-teal-700">
                  {checklist.score}%
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {checklist.items.map((item) => (
                  <div
                    key={item.key}
                    className={`flex items-start gap-3 rounded-xl border p-4 ${
                      item.passed
                        ? "border-emerald-200/80 bg-emerald-50/50"
                        : "border-amber-200 bg-amber-50/60"
                    }`}
                  >
                    {item.passed ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Audit Logs Timeline */}
            <div className="card-premium rounded-3xl p-5 sm:p-6">
              <h3 className="text-base font-bold text-slate-900">
                Recent Compliance &amp; Stock Audit Trail
              </h3>
              <div className="relative mt-4 space-y-3 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-slate-200">
                {auditLogs.map((log, i) => (
                  <div key={log.id} className="relative">
                    <span
                      className={`absolute -left-6 top-2 h-3 w-3 rounded-full border-2 border-white ${
                        i === 0 ? "bg-teal-600" : "bg-slate-300"
                      }`}
                    />
                    <div className="flex flex-col justify-between gap-1 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs sm:flex-row sm:items-center">
                      <div>
                        <span className="font-semibold text-slate-900">
                          {log.summary}
                        </span>{" "}
                        <span className="text-slate-500">
                          by {log.performedBy}
                        </span>
                      </div>
                      <span className="tabular-nums shrink-0 font-mono text-[11px] text-slate-500">
                        {formatIndianDateTime(log.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "medicines" && (
          <MedicinesManager medicines={medicines} onRefresh={refreshAll} />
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
        {tab === "qr" && (
          <QrStandeeStudio
            store={store}
            licenses={licenses}
            pharmacists={pharmacists}
          />
        )}
        {tab === "settings" && (
          <StoreSettingsManager store={store} onRefresh={refreshAll} />
        )}
      </main>

      {/* Mobile Sticky Bottom Admin Nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md md:hidden">
        {[
          { id: "overview" as TabId, label: "Home", icon: <LayoutDashboard className="h-4 w-4" /> },
          { id: "medicines" as TabId, label: "Stock", icon: <Package className="h-4 w-4" /> },
          { id: "licenses" as TabId, label: "Licenses", icon: <FileBadge2 className="h-4 w-4" /> },
          { id: "pharmacists" as TabId, label: "Staff", icon: <UserCheck className="h-4 w-4" /> },
          { id: "qr" as TabId, label: "QR", icon: <QrCode className="h-4 w-4" /> },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[10px] font-semibold transition ${
              tab === item.id
                ? "text-teal-800"
                : "text-slate-500 active:bg-slate-100"
            }`}
          >
            <span className={tab === item.id ? "text-teal-700" : "text-slate-400"}>
              {item.icon}
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
