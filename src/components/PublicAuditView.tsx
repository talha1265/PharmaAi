"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Printer,
} from "lucide-react";
import type {
  DrugLicense,
  Pharmacist,
  StockAuditLog,
  Store,
} from "@/db/schema";
import {
  computeComplianceChecklist,
  formatIndianDateTime,
  getWeeklyComplianceInfo,
} from "@/lib/compliance";
import { dict } from "@/lib/i18n";
import { usePortalLang } from "@/lib/use-portal-lang";
import { PublicShell } from "./PublicShell";
import { AuditTimelineList } from "./PublicCards";

interface PublicAuditViewProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  medicineCount: number;
  auditLogs: StockAuditLog[];
  initialBaseUrl: string;
}

export function PublicAuditView({
  store,
  licenses,
  pharmacists,
  medicineCount,
  auditLogs,
  initialBaseUrl,
}: PublicAuditViewProps) {
  const [lang, setLang] = usePortalLang("en");
  const t = dict[lang];

  const checklist = computeComplianceChecklist({
    store,
    licenses,
    pharmacists,
    medicineCount,
  });
  const weekly = getWeeklyComplianceInfo(store.lastStockSyncedAt);

  return (
    <PublicShell
      store={store}
      lang={lang}
      onChangeLang={setLang}
      activeRoute="audit"
      initialBaseUrl={initialBaseUrl}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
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
                  <ClipboardList className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#081d48] sm:text-2xl">
                    {t.auditSectionTitle}
                  </h1>
                  <p className="text-xs text-[#506080] sm:text-sm">
                    {t.auditSectionSub} · Verified{" "}
                    {formatIndianDateTime(store.lastStockSyncedAt)} (
                    {weekly.daysRemaining} {t.days} remaining)
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95"
            >
              <Printer className="h-3.5 w-3.5" />
              {t.printSummary}
            </button>
          </div>
        </div>

        {/* 5-Point UP FSDA Readiness Checklist */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-base font-bold text-[#081d48]">
                5-Point UP FSDA Inspection Checklist
              </h2>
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
                className="flex items-start justify-between gap-4 py-4 text-xs"
              >
                <div className="flex items-start gap-3">
                  {item.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-[#081d48]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-[#506080]">{item.detail}</p>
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

        {/* Full Audit Log Timeline */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-[#081d48]">
              Timestamped Verification &amp; Stock Sync History
            </h2>
          </div>
          {auditLogs.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#506080]">
              No audit events recorded yet.
            </p>
          ) : (
            <AuditTimelineList logs={auditLogs} />
          )}
        </section>
      </main>
    </PublicShell>
  );
}
