"use client";

import { CheckCircle2, AlertTriangle } from "lucide-react";
import type { DrugLicense, Medicine } from "@/db/schema";
import {
  getScheduleOption,
  isScheduleCoveredByLicenses,
} from "@/lib/compliance";

/* ── 1. Compliance Radial Gauge ── */
export function ComplianceRadialGauge({
  score,
  passedCount,
  totalCount,
}: {
  score: number;
  passedCount: number;
  totalCount: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor =
    clamped === 100 ? "#15803d" : clamped >= 60 ? "#104edf" : "#d97706";

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#506080]">
        FSDA Readiness Score
      </p>

      <div className="relative mt-3 flex h-32 w-32 items-center justify-center">
        <svg viewBox="0 0 112 112" className="h-32 w-32 -rotate-90">
          <circle
            cx="56"
            cy="56"
            r={r}
            fill="none"
            stroke="#e8eef7"
            strokeWidth="10"
          />
          <circle
            cx="56"
            cy="56"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-nums font-mono text-2xl font-extrabold text-[#081d48]">
            {clamped}%
          </span>
          <span className="text-[10px] font-semibold text-[#506080]">
            {passedCount}/{totalCount} Checks
          </span>
        </div>
      </div>

      <p
        className={`mt-2 rounded-full px-3 py-0.5 text-[11px] font-semibold ${
          clamped === 100
            ? "bg-emerald-50 text-emerald-700"
            : clamped >= 60
              ? "bg-[#eef4ff] text-[#104edf]"
              : "bg-amber-50 text-amber-800"
        }`}
      >
        {clamped === 100
          ? "Inspection Ready"
          : clamped >= 60
            ? "Mostly Compliant"
            : "Action Needed"}
      </p>
    </div>
  );
}

/* ── 2. Stock Availability Donut Ring Chart ── */
export function StockDonutChart({
  inStock,
  lowStock,
  outOfStock,
  onSelectFilter,
}: {
  inStock: number;
  lowStock: number;
  outOfStock: number;
  onSelectFilter?: (status: "in_stock" | "low_stock" | "out_of_stock") => void;
}) {
  const total = inStock + lowStock + outOfStock;
  const r = 42;
  const circumference = 2 * Math.PI * r;

  const segments = [
    {
      key: "in_stock" as const,
      label: "In Stock",
      count: inStock,
      color: "#15803d",
      dotClass: "bg-emerald-600",
    },
    {
      key: "low_stock" as const,
      label: "Low Stock",
      count: lowStock,
      color: "#d97706",
      dotClass: "bg-amber-500",
    },
    {
      key: "out_of_stock" as const,
      label: "Out of Stock",
      count: outOfStock,
      color: "#e11d48",
      dotClass: "bg-rose-600",
    },
  ];

  let cumulativeOffset = 0;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#506080]">
        Stock Availability Breakdown
      </p>

      <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 104 104" className="h-28 w-28 -rotate-90">
            <circle
              cx="52"
              cy="52"
              r={r}
              fill="none"
              stroke="#eef2f7"
              strokeWidth="12"
            />
            {total > 0 &&
              segments.map((seg) => {
                if (seg.count === 0) return null;
                const frac = seg.count / total;
                const dash = frac * circumference;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += dash;
                return (
                  <circle
                    key={seg.key}
                    cx="52"
                    cy="52"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-500"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="tabular-nums font-mono text-xl font-extrabold text-[#081d48]">
              {total}
            </span>
            <span className="text-[10px] font-medium text-[#506080]">
              Items
            </span>
          </div>
        </div>

        <div className="w-full space-y-2">
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
            return (
              <button
                key={seg.key}
                type="button"
                onClick={() => onSelectFilter?.(seg.key)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-100 bg-[#f8faff] px-3 py-1.5 text-xs transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <span className="flex items-center gap-2 font-semibold text-[#081d48]">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                  {seg.label}
                </span>
                <span className="tabular-nums font-mono font-bold text-[#081d48]">
                  {seg.count}{" "}
                  <span className="font-normal text-[#506080]">({pct}%)</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── 3. Drugs by Schedule & License Coverage Horizontal Bar Chart ── */
export function ScheduleLicenseBarChart({
  medicines,
  licenses,
  onManageLicenses,
}: {
  medicines: Medicine[];
  licenses: DrugLicense[];
  onManageLicenses?: () => void;
}) {
  const counts = new Map<string, number>();
  for (const m of medicines) {
    const key = m.scheduleType || "Schedule H";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const rows = Array.from(counts.entries())
    .map(([scheduleType, count]) => {
      const opt = getScheduleOption(scheduleType);
      const coverage = isScheduleCoveredByLicenses(scheduleType, licenses);
      return {
        scheduleType,
        shortLabel: opt.shortLabel,
        color: opt.color,
        count,
        coverage,
      };
    })
    .sort((a, b) => b.count - a.count);

  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const missingCount = rows.filter((r) => !r.coverage.covered).length;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#506080]">
            Drug Classes &amp; License Coverage
          </p>
          <p className="mt-0.5 text-xs text-[#506080]">
            Stock distribution mapped to Form 20/21/20F/20C/Ayush licenses
          </p>
        </div>

        {missingCount > 0 && onManageLicenses ? (
          <button
            type="button"
            onClick={onManageLicenses}
            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
          >
            <AlertTriangle className="h-3 w-3" />
            {missingCount} Class Needs License
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            All Covered
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 text-center text-xs text-slate-400">
          Add medicines or import CSV to view drug class analytics.
        </p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {rows.map((row) => {
            const widthPct = Math.max(6, Math.round((row.count / maxCount) * 100));
            return (
              <div key={row.scheduleType} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-[#081d48]">
                    <span>{row.scheduleType}</span>
                    {row.coverage.covered ? (
                      <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                        {row.coverage.matchedForm} ✓
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                        Needs {row.coverage.requiredForms[0]}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums font-mono font-bold text-[#081d48]">
                    {row.count}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: row.coverage.covered
                        ? row.color
                        : "#f59e0b",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
