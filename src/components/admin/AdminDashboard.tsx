"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
      label: "Settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8f9fb] pb-24 md:pb-10">
      {/* Clean White Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-bold text-slate-900">
                {store.storeName}
              </p>
              <span className="tabular-nums rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                {checklist.score}% Compliant
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">
              {admin.name} · {admin.email}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Public Portal</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Classic Underline Tabs */}
        <div className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto border-t border-slate-100 px-4 sm:px-6">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                tab === item.id
                  ? "border-[#143a60] text-[#143a60]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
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
            {/* Clean Verification Banner */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {store.fsdaCircularRef} · 7-Day Stock Verification
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  Weekly Ledger:{" "}
                  {weekly.state === "compliant"
                    ? "Compliant"
                    : weekly.state === "due_soon"
                      ? "Update Due Soon"
                      : "Overdue"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Last verified{" "}
                  <span className="font-medium text-slate-800">
                    {formatIndianDateTime(store.lastStockSyncedAt)}
                  </span>{" "}
                  · {weekly.daysRemaining} day(s) remaining.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab("qr")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Print QR Standee
                </button>
                <button
                  type="button"
                  onClick={handleVerifyWeekly}
                  disabled={verifying}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#143a60] px-4 text-xs font-medium text-white hover:bg-[#0f2d4c] disabled:opacity-60"
                >
                  {verifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Verify Weekly Stock Now
                </button>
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

      {/* Mobile Bottom Nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 py-2 backdrop-blur-sm md:hidden">
        {[
          {
            id: "overview" as TabId,
            label: "Home",
            icon: <LayoutDashboard className="h-6 w-6" />,
          },
          {
            id: "medicines" as TabId,
            label: "Stock",
            icon: <Package className="h-6 w-6" />,
          },
          {
            id: "licenses" as TabId,
            label: "Licenses",
            icon: <FileBadge2 className="h-6 w-6" />,
          },
          {
            id: "pharmacists" as TabId,
            label: "Staff",
            icon: <UserCheck className="h-6 w-6" />,
          },
          {
            id: "qr" as TabId,
            label: "QR",
            icon: <QrCode className="h-6 w-6" />,
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex flex-col items-center justify-center gap-1 py-0.5 text-[11px] font-semibold ${
              tab === item.id ? "text-[#143a60]" : "text-slate-500"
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
