"use client";

import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { DrugLicense, Medicine } from "@/db/schema";
import {
  getScheduleOption,
  isScheduleCoveredByLicenses,
  LICENSE_FORM_DETAILS,
  type WeeklyComplianceInfo,
} from "@/lib/compliance";

/* ── 1. Public Stock Health Ring + 7-Day Verification Cycle Meter ── */
export function PublicStockHealthStrip({
  total,
  inStock,
  lowStock,
  outOfStock,
  weekly,
  onFilterStatus,
}: {
  total: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  weekly: WeeklyComplianceInfo;
  onFilterStatus: (status: "in_stock" | "low_stock" | "out_of_stock") => void;
}) {
  const safeTotal = Math.max(1, total);
  const inPct = Math.round((inStock / safeTotal) * 100);
  const lowPct = Math.round((lowStock / safeTotal) * 100);
  const outPct = Math.max(0, 100 - inPct - lowPct);

  const r = 34;
  const circ = 2 * Math.PI * r;
  const inDash = (inStock / safeTotal) * circ;
  const lowDash = (lowStock / safeTotal) * circ;
  const outDash = (outOfStock / safeTotal) * circ;

  const daysFresh = Math.max(0, Math.min(7, weekly.daysRemaining));

  return (
    <div className="grid gap-4 border-b border-slate-100 bg-white p-4 sm:p-6 lg:grid-cols-12">
      {/* Left: Availability Donut + Stacked Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-[#f8faff] p-4 sm:flex-row sm:items-center lg:col-span-7">
        <div className="relative mx-auto h-24 w-24 shrink-0 sm:mx-0">
          <svg viewBox="0 0 84 84" className="h-24 w-24 -rotate-90">
            <circle
              cx="42"
              cy="42"
              r={r}
              fill="none"
              stroke="#e5ecf6"
              strokeWidth="10"
            />
            {total > 0 && (
              <>
                {inStock > 0 && (
                  <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke="#15803d"
                    strokeWidth="10"
                    strokeDasharray={`${inDash} ${circ}`}
                    strokeDashoffset={0}
                  />
                )}
                {lowStock > 0 && (
                  <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke="#d97706"
                    strokeWidth="10"
                    strokeDasharray={`${lowDash} ${circ}`}
                    strokeDashoffset={-inDash}
                  />
                )}
                {outOfStock > 0 && (
                  <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke="#e11d48"
                    strokeWidth="10"
                    strokeDasharray={`${outDash} ${circ}`}
                    strokeDashoffset={-(inDash + lowDash)}
                  />
                )}
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="tabular-nums font-mono text-lg font-extrabold leading-none text-[#081d48]">
              {total > 0 ? `${inPct}%` : "—"}
            </span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#506080]">
              Ready
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#081d48]">
              Live Stock Availability
            </p>
            <span className="tabular-nums font-mono text-[11px] font-semibold text-[#506080]">
              {total} total SKUs
            </span>
          </div>

          {/* Stacked Bar */}
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/80">
            {inStock > 0 && (
              <div
                style={{ width: `${inPct}%` }}
                className="bg-emerald-600 transition-all duration-500"
                title={`In Stock: ${inStock}`}
              />
            )}
            {lowStock > 0 && (
              <div
                style={{ width: `${lowPct}%` }}
                className="bg-amber-500 transition-all duration-500"
                title={`Low Stock: ${lowStock}`}
              />
            )}
            {outOfStock > 0 && (
              <div
                style={{ width: `${outPct}%` }}
                className="bg-rose-600 transition-all duration-500"
                title={`Out of Stock: ${outOfStock}`}
              />
            )}
          </div>

          {/* Interactive Legend Chips */}
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onFilterStatus("in_stock")}
              className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 font-semibold text-emerald-700 transition hover:bg-emerald-50"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              {inStock} In Stock
            </button>
            <button
              type="button"
              onClick={() => onFilterStatus("low_stock")}
              className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-2.5 py-0.5 font-semibold text-amber-800 transition hover:bg-amber-50"
            >
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              {lowStock} Low
            </button>
            <button
              type="button"
              onClick={() => onFilterStatus("out_of_stock")}
              className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-2.5 py-0.5 font-semibold text-rose-700 transition hover:bg-rose-50"
            >
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              {outOfStock} Out
            </button>
          </div>
        </div>
      </div>

      {/* Right: 7-Day Weekly Verification Freshness Meter */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-[#f8faff] p-4 lg:col-span-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#081d48]">
              7-Day Verification Cycle
            </p>
            <p className="mt-0.5 text-[11px] text-[#506080]">
              UP FSDA Circular 3208 requires weekly stock updates
            </p>
          </div>
          <CheckCircle2
            className={`h-5 w-5 shrink-0 ${
              weekly.state === "compliant"
                ? "text-emerald-600"
                : weekly.state === "due_soon"
                  ? "text-amber-500"
                  : "text-rose-600"
            }`}
          />
        </div>

        <div className="my-3 grid grid-cols-7 gap-1.5" aria-label="7-day freshness meter">
          {Array.from({ length: 7 }).map((_, idx) => {
            const active = idx < daysFresh;
            const fillColor =
              weekly.state === "compliant"
                ? "bg-emerald-500"
                : weekly.state === "due_soon"
                  ? "bg-amber-500"
                  : "bg-rose-500";
            return (
              <div key={idx} className="space-y-1 text-center">
                <div
                  className={`h-2.5 rounded-full transition ${
                    active ? fillColor : "bg-slate-200"
                  }`}
                />
                <span className="font-mono text-[9px] font-medium text-slate-400">
                  D{idx + 1}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-[#506080]">
            Verified {weekly.daysSinceSync}d ago
          </span>
          <span
            className={
              weekly.state === "compliant"
                ? "text-emerald-700"
                : weekly.state === "due_soon"
                  ? "text-amber-700"
                  : "text-rose-700"
            }
          >
            {weekly.state === "overdue"
              ? "Refresh overdue"
              : `${weekly.daysRemaining}d remaining`}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Standalone 7-Day Weekly Verification Cycle Card (Public Overview) ── */
export function WeeklyVerificationMeter({
  weekly,
}: {
  weekly: WeeklyComplianceInfo;
}) {
  const daysFresh = Math.max(0, Math.min(7, weekly.daysRemaining));
  const fillColor =
    weekly.state === "compliant"
      ? "bg-emerald-500"
      : weekly.state === "due_soon"
        ? "bg-amber-500"
        : "bg-rose-500";

  return (
    <div className="border-b border-slate-100 bg-white p-4 sm:px-6 sm:py-5">
      <div className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#081d48]">
              7-Day Verification Cycle
            </p>
            <p className="mt-0.5 text-[11px] text-[#506080]">
              UP FSDA Circular 3208 requires weekly stock updates
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-[#506080]">
              Verified {weekly.daysSinceSync}d ago ·{" "}
              <span
                className={
                  weekly.state === "compliant"
                    ? "text-emerald-700"
                    : weekly.state === "due_soon"
                      ? "text-amber-700"
                      : "text-rose-700"
                }
              >
                {weekly.state === "overdue"
                  ? "Refresh overdue"
                  : `${weekly.daysRemaining}d remaining`}
              </span>
            </span>
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${
                weekly.state === "compliant"
                  ? "text-emerald-600"
                  : weekly.state === "due_soon"
                    ? "text-amber-500"
                    : "text-rose-600"
              }`}
            />
          </div>
        </div>

        <div
          className="mt-3 grid grid-cols-7 gap-2"
          aria-label="7-day freshness meter"
        >
          {Array.from({ length: 7 }).map((_, idx) => {
            const active = idx < daysFresh;
            return (
              <div key={idx} className="space-y-1 text-center">
                <div
                  className={`h-2.5 rounded-full transition ${
                    active ? fillColor : "bg-slate-200"
                  }`}
                />
                <span className="font-mono text-[9px] font-medium text-slate-400">
                  D{idx + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── 2. License Validity Progress Meter & Coverage Pill ── */
export function LicenseValidityMeter({
  formType,
  issueDate,
  expiryDate,
  status,
}: {
  formType: string;
  issueDate: string;
  expiryDate: string;
  status: string;
}) {
  const startMs = new Date(issueDate).getTime();
  const endMs = new Date(expiryDate).getTime();
  const nowMs = Date.now();

  let remainingPct = 100;
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
    remainingPct = Math.round(
      Math.max(0, Math.min(100, ((endMs - nowMs) / (endMs - startMs)) * 100))
    );
  }
  if (status === "expired") remainingPct = 0;

  const barColor =
    status === "expired" || remainingPct === 0
      ? "bg-rose-500"
      : remainingPct <= 15 || status === "renewal_pending"
        ? "bg-amber-500"
        : "bg-emerald-500";

  const formInfo = LICENSE_FORM_DETAILS[formType];

  return (
    <div className="mt-3 space-y-2">
      {formInfo && (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#506080]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#104edf]" />
          <span>
            Authorizes:{" "}
            <strong className="font-semibold text-[#081d48]">
              {formInfo.coversLabel}
            </strong>
          </span>
        </div>
      )}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Validity Term Remaining</span>
          <span className="tabular-nums font-mono text-[#081d48]">
            {remainingPct}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${remainingPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/* ── 3. Interactive Schedule Distribution Visual Strip ── */
export function ScheduleDistributionStrip({
  medicines,
  licenses,
  activeSchedule,
  onSelectSchedule,
}: {
  medicines: Medicine[];
  licenses: DrugLicense[];
  activeSchedule: string;
  onSelectSchedule: (schedule: string) => void;
}) {
  if (medicines.length === 0) return null;

  const counts = new Map<string, number>();
  for (const m of medicines) {
    const key = m.scheduleType || "Schedule H";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const items = Array.from(counts.entries())
    .map(([scheduleType, count]) => {
      const opt = getScheduleOption(scheduleType);
      const cov = isScheduleCoveredByLicenses(scheduleType, licenses);
      return {
        scheduleType,
        shortLabel: opt.shortLabel,
        color: opt.color,
        count,
        pct: Math.max(4, Math.round((count / medicines.length) * 100)),
        covered: cov.covered,
        matchedForm: cov.matchedForm,
      };
    })
    .sort((a, b) => b.count - a.count);

  return (
    <div className="border-b border-slate-100 bg-white px-4 py-3.5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold uppercase tracking-wider text-[#506080]">
          Stock by Drug Schedule &amp; License
        </span>
        {activeSchedule !== "all" && (
          <button
            type="button"
            onClick={() => onSelectSchedule("all")}
            className="font-semibold text-[#104edf] hover:underline"
          >
            Show All Schedules
          </button>
        )}
      </div>

      {/* Multi-segment color bar */}
      <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        {items.map((item) => (
          <button
            key={item.scheduleType}
            type="button"
            onClick={() =>
              onSelectSchedule(
                activeSchedule === item.scheduleType ? "all" : item.scheduleType
              )
            }
            style={{ width: `${item.pct}%`, backgroundColor: item.color }}
            title={`${item.scheduleType}: ${item.count} medicines`}
            className={`h-full transition-opacity ${
              activeSchedule !== "all" && activeSchedule !== item.scheduleType
                ? "opacity-30"
                : "opacity-100"
            }`}
          />
        ))}
      </div>

      {/* Clickable Schedule Pills */}
      <div className="no-scrollbar mt-2.5 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
        {items.map((item) => {
          const isSelected = activeSchedule === item.scheduleType;
          return (
            <button
              key={item.scheduleType}
              type="button"
              onClick={() =>
                onSelectSchedule(isSelected ? "all" : item.scheduleType)
              }
              className={`tabular-nums inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                isSelected
                  ? "border-[#104edf] bg-[#eef4ff] text-[#104edf]"
                  : "border-slate-200 bg-[#f8faff] text-[#081d48] hover:border-slate-300"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.shortLabel}</span>
              <span className="font-mono text-[#506080]">{item.count}</span>
              {item.covered && item.matchedForm && (
                <span className="rounded bg-emerald-50 px-1 font-mono text-[9px] font-bold text-emerald-700">
                  {item.matchedForm}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── 4. Subtle Certificate Seal Watermark SVG ── */
export function CertificateSealWatermark() {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="pointer-events-none absolute -right-4 -top-4 h-24 w-24 text-[#104edf]/[0.05]"
    >
      <circle
        cx="60"
        cy="60"
        r="52"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="6 4"
      />
      <circle
        cx="60"
        cy="60"
        r="40"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        fill="currentColor"
        d="M60 28L82 38V56C82 72 72.5 84 60 90C47.5 84 38 72 38 56V38L60 28Z"
      />
      <path
        fill="#FFFFFF"
        d="M55 68L45 58L49.5 53.5L55 59L70.5 43.5L75 48L55 68Z"
      />
    </svg>
  );
}
