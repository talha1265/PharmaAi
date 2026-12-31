"use client";

import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  ShieldCheck,
  Store as StoreIcon,
  UserCheck,
  X,
  MessageCircle,
  Phone,
} from "lucide-react";
import type {
  DrugLicense,
  Medicine,
  Pharmacist,
  StockAuditLog,
} from "@/db/schema";
import {
  formatExpiryMonth,
  formatIndianDate,
  formatIndianDateTime,
  formatINR,
  getDaysUntilDate,
  getLicenseValidityState,
  getScheduleOption,
} from "@/lib/compliance";
import { dict, type Lang } from "@/lib/i18n";
import {
  CertificateSealWatermark,
  LicenseValidityMeter,
} from "./PublicStorefrontGraphics";

/* ── Form-specific Statutory Theme Accent ── */
function getLicenseTheme(formType: string) {
  if (formType === "FSSAI License") {
    return {
      topBorder: "border-t-[#0d9488]",
      badge: "border border-teal-200/80 bg-teal-50 text-teal-800",
      subTag: "FSS Act, 2006",
      button: "bg-[#0d9488] hover:bg-[#0f766e]",
    };
  }
  if (formType === "UPPC Green Card") {
    return {
      topBorder: "border-t-[#15803d]",
      badge: "border border-emerald-200/80 bg-emerald-50 text-emerald-800",
      subTag: "UP Pharmacy Council",
      button: "bg-[#15803d] hover:bg-[#166534]",
    };
  }
  return {
    topBorder: "border-t-[#104edf]",
    badge: "border border-blue-200/80 bg-[#eef4ff] text-[#104edf]",
    subTag: "UP FSDA · Rule 61",
    button: "bg-[#104edf] hover:bg-[#0c3eb8]",
  };
}

/* ── Shared Drug License Card ── */
export function LicenseCard({
  lic,
  lang,
  copiedKey,
  onCopy,
  onPreview,
}: {
  lic: DrugLicense;
  lang: Lang;
  copiedKey: string | null;
  onCopy: (key: string, value: string, label: string) => void;
  onPreview: (lic: DrugLicense) => void;
}) {
  const t = dict[lang];
  const theme = getLicenseTheme(lic.formType);
  const validity = getLicenseValidityState(lic.expiryDate, lic.status);
  const daysLeft = getDaysUntilDate(lic.expiryDate);
  const isCopied = copiedKey === `lic-${lic.id}`;
  const statusBadgeText =
    validity === "active"
      ? daysLeft !== null && daysLeft > 0
        ? `Active (${daysLeft}d left)`
        : "Active"
      : validity === "expiring_soon"
        ? `Expiring (${daysLeft}d)`
        : validity === "renewal_pending"
          ? "Renewal Pending"
          : "Expired";

  return (
    <article
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 border-t-[3px] ${theme.topBorder} bg-white p-5 shadow-[0_4px_16px_rgba(8,29,72,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_28px_rgba(8,29,72,0.09)]`}
    >
      <CertificateSealWatermark />

      <div className="relative flex flex-1 flex-col">
        {/* Top Statutory Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 font-mono text-xs font-extrabold uppercase tracking-wide ${theme.badge}`}
            >
              {lic.formType}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {theme.subTag}
            </span>
          </div>

          <span
            className={`tabular-nums inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              validity === "active"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : validity === "expired"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                validity === "active"
                  ? "bg-emerald-600"
                  : validity === "expired"
                    ? "bg-rose-600"
                    : "bg-amber-500"
              }`}
            />
            {statusBadgeText}
          </span>
        </div>

        {/* Form Title & Licensee */}
        <h3
          title={lic.formTitle}
          className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-[#081d48]"
        >
          {lic.formTitle}
        </h3>

        {lic.holderName && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#506080]">
            <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate" title={lic.holderName}>
              {lic.holderName}
            </span>
          </p>
        )}

        {/* Structured 2-Row Credential Panel */}
        <div className="mt-3.5 overflow-hidden rounded-xl border border-slate-200/80 bg-[#f8faff]">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.licenseNumber}
              </div>
              <div className="mt-0.5 truncate font-mono text-[13px] font-extrabold tracking-wide text-[#081d48] sm:text-sm">
                {lic.licenseNumber}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onCopy(
                  `lic-${lic.id}`,
                  lic.licenseNumber,
                  `${lic.formType} number`
                )
              }
              className="no-print inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#506080] shadow-2xs transition hover:border-[#104edf]/40 hover:text-[#104edf]"
              title={t.copy}
            >
              {isCopied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{t.copy}</span>
                </>
              )}
            </button>
          </div>

          <dl className="grid grid-cols-2 divide-x divide-slate-200/70 border-t border-slate-200/70 bg-white/60 text-xs">
            <div className="px-3.5 py-2">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.issueDate}
              </dt>
              <dd className="tabular-nums mt-0.5 font-semibold text-[#081d48]">
                {formatIndianDate(lic.issueDate)}
              </dd>
            </div>
            <div className="px-3.5 py-2">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.validUpto}
              </dt>
              <dd className="tabular-nums mt-0.5 font-semibold text-[#081d48]">
                {formatIndianDate(lic.expiryDate)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-auto pt-1">
          <LicenseValidityMeter
            formType={lic.formType}
            issueDate={lic.issueDate}
            expiryDate={lic.expiryDate}
            status={validity}
          />
        </div>
      </div>

      {/* Footer: Issuing Authority + Document Preview */}
      <div className="relative mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
        <span
          title={lic.issuingAuthority}
          className="line-clamp-2 min-w-0 flex-1 text-[11px] leading-relaxed text-[#506080]"
        >
          {t.issuedBy}:{" "}
          <span className="font-semibold text-[#081d48]">
            {lic.issuingAuthority}
          </span>
        </span>

        {lic.documentUrl ? (
          <button
            type="button"
            onClick={() => onPreview(lic)}
            className={`no-print btn-press inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-full ${theme.button} px-4 py-2 text-xs font-semibold text-white shadow-xs transition sm:w-auto sm:py-1.5`}
          >
            <Eye className="h-3.5 w-3.5" />
            {t.viewCopy}
          </button>
        ) : (
          <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-500">
            <FileText className="h-3 w-3" />
            Scan Pending
          </span>
        )}
      </div>
    </article>
  );
}

/* ── Shared Pharmacist Card ── */
export function PharmacistCard({
  ph,
  lang,
  copiedKey,
  onCopy,
}: {
  ph: Pharmacist;
  lang: Lang;
  copiedKey: string | null;
  onCopy: (key: string, value: string, label: string) => void;
}) {
  const t = dict[lang];
  const isCopied = copiedKey === `ph-${ph.id}`;

  return (
    <div className="flex h-full flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/90 border-t-[3px] border-t-emerald-600 bg-white p-4 shadow-[0_4px_16px_rgba(8,29,72,0.05)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_28px_rgba(8,29,72,0.09)] sm:p-5">
      <div className="flex items-start gap-4 sm:gap-5">
        <div className="relative h-28 w-24 shrink-0 sm:h-32 sm:w-[110px]">
          <div className="h-full w-full overflow-hidden rounded-2xl border-2 border-white bg-slate-50 shadow-sm ring-1 ring-emerald-200/90">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ph.photoUrl || "/images/pharmacist-1.svg"}
              alt={ph.fullName}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
          </div>
          {ph.isOnDuty && (
            <span
              className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white bg-emerald-500 shadow-xs"
              title={t.onDutyNow}
            />
          )}
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-[#081d48] sm:text-lg">
              {ph.fullName}
            </h3>
            {ph.isOnDuty && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                {t.onDutyNow}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-xs font-semibold text-[#506080] sm:text-[13px]">
            {ph.qualification}
          </p>

          {ph.isPrimary && (
            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-blue-200/70 bg-[#eef4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#104edf]">
              <ShieldCheck className="h-3 w-3" />
              {t.primaryInCharge}
            </span>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-[#f8faff]">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.uppcReg}
            </div>
            <div className="mt-0.5 truncate font-mono text-[13px] font-extrabold tracking-wide text-[#081d48]">
              {ph.uppcRegNumber}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onCopy(`ph-${ph.id}`, ph.uppcRegNumber, "UPPC Registration No.")
            }
            className="no-print inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#506080] shadow-2xs transition hover:border-[#104edf]/40 hover:text-[#104edf]"
            title={t.copy}
          >
            {isCopied ? (
              <>
                <Check className="h-3 w-3 text-emerald-600" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{t.copy}</span>
              </>
            )}
          </button>
        </div>

        <dl className="grid grid-cols-2 divide-x divide-slate-200/70 border-t border-slate-200/70 bg-white/60 text-xs">
          <div className="px-3.5 py-2">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.validTill}
            </dt>
            <dd className="tabular-nums mt-0.5 font-semibold text-[#081d48]">
              {formatIndianDate(ph.regValidUpto)}
            </dd>
          </div>

          <div className="px-3.5 py-2">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.dutyShift}
            </dt>
            <dd className="mt-0.5 font-medium text-[#506080]">
              {ph.dutyShift}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-[#506080]">
        <span>UP Pharmacy Council</span>
        <div className="flex items-center gap-3">
          {ph.phone && (
            <a
              href={`tel:${ph.phone.replace(/\s+/g, "")}`}
              className="no-print inline-flex items-center gap-1 font-semibold text-[#506080] hover:text-[#081d48]"
            >
              <Phone className="h-3 w-3" />
              {ph.phone}
            </a>
          )}
          <a
            href="https://uppc.up.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="no-print inline-flex items-center gap-1 font-semibold text-[#104edf] hover:underline"
          >
            {t.verifyUppc}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

/* ── Shared Vertical Audit Timeline ── */
export function AuditTimelineList({ logs }: { logs: StockAuditLog[] }) {
  return (
    <div className="relative p-5 sm:px-6">
      <div
        aria-hidden="true"
        className="absolute bottom-7 left-[31px] top-7 w-0.5 bg-blue-100 sm:left-[35px]"
      />
      <div className="space-y-4">
        {logs.map((log) => {
          const Icon =
            log.actionType === "csv_import"
              ? FileSpreadsheet
              : log.actionType === "license_update"
                ? ShieldCheck
                : log.actionType === "pharmacist_update"
                  ? UserCheck
                  : log.actionType === "store_update"
                    ? StoreIcon
                    : RefreshCw;
          const tone =
            log.actionType === "csv_import"
              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
              : log.actionType === "license_update"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-[#eef4ff] text-[#104edf] border-blue-200";
          return (
            <div
              key={log.id}
              className="relative flex flex-col justify-between gap-1.5 pl-10 text-xs sm:flex-row sm:items-center"
            >
              <span
                className={`absolute left-0 top-0 flex h-6 w-6 items-center justify-center rounded-full border ${tone}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="font-medium text-[#081d48]">{log.summary}</span>
              <span className="tabular-nums shrink-0 font-mono text-[11px] text-[#506080]">
                {formatIndianDateTime(log.createdAt)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Shared Medicine Detail Modal ── */
export function MedicineDetailModal({
  med,
  showPtrPtc,
  lang,
  copiedKey,
  inquiryUrl,
  storePhone,
  onCopy,
  onClose,
}: {
  med: Medicine | null;
  showPtrPtc: boolean;
  lang: Lang;
  copiedKey: string | null;
  inquiryUrl?: string;
  storePhone?: string;
  onCopy: (key: string, value: string, label: string) => void;
  onClose: () => void;
}) {
  if (!med) return null;
  const t = dict[lang];
  const telHref = storePhone ? `tel:${storePhone.replace(/\s+/g, "")}` : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#081d48]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex rounded-full bg-[#eef4ff] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#104edf]">
              {med.scheduleType}
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-[#081d48]">
              {med.brandName}
            </h3>
            <p className="text-xs font-medium text-[#506080]">
              {med.genericSalt}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onCopy(
                  `med-${med.id}`,
                  `${med.brandName} (${med.genericSalt}) — MRP ${formatINR(med.mrp)}`,
                  "Medicine details"
                )
              }
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#104edf]"
              title={t.copy}
            >
              {copiedKey === `med-${med.id}` ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#081d48]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-[#f8faff] p-4 text-xs">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.manufacturer}
            </p>
            <p className="mt-0.5 font-semibold text-[#081d48]">
              {med.manufacturer}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.category}
            </p>
            <p className="mt-0.5 font-semibold text-[#081d48]">
              {med.category}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.dosageForm}
            </p>
            <p className="mt-0.5 font-semibold text-[#081d48]">
              {med.dosageForm}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.packSize}
            </p>
            <p className="mt-0.5 font-semibold text-[#081d48]">
              {med.packSize}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.batchNumber}
            </p>
            <p className="mt-0.5 font-mono font-bold text-[#081d48]">
              {med.batchNumber || "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.expiryDate}
            </p>
            <p className="mt-0.5 font-semibold text-[#081d48]">
              {formatExpiryMonth(med.expiryMonth)}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4">
          <div>
            <p className="text-xs text-[#506080]">{t.availability}</p>
            <p className="tabular-nums text-sm font-bold text-[#081d48]">
              {med.stockStatus === "out_of_stock"
                ? t.outOfStock
                : `${med.stockQty} ${med.stockUnit}`}
            </p>
          </div>

          <div className="flex items-end gap-4 text-right">
            {showPtrPtc && (
              <>
                <div>
                  <p className="text-[11px] text-slate-400">{t.ptr}</p>
                  <p className="tabular-nums font-mono text-xs text-[#506080]">
                    {formatINR(med.ptr)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">{t.ptc}</p>
                  <p className="tabular-nums font-mono text-xs font-semibold text-[#081d48]">
                    {formatINR(med.ptc)}
                  </p>
                </div>
              </>
            )}
            <div>
              <p className="text-[11px] text-slate-400">{t.mrp}</p>
              <p className="tabular-nums font-mono text-lg font-bold text-[#104edf]">
                {formatINR(med.mrp)}
              </p>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs text-[#506080]">
          {med.scheduleType === "OTC" ? t.otcNote : t.prescriptionNote}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3.5">
          {telHref && (
            <a
              href={telHref}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf]"
            >
              <Phone className="h-3 w-3 text-[#104edf]" />
              {lang === "hi" ? "कॉल" : "Call"}
            </a>
          )}

          {inquiryUrl ? (
            <a
              href={inquiryUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              {lang === "hi" ? "WhatsApp पूछताछ" : "WhatsApp Enquire"}
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-500">
              <MessageCircle className="h-3.5 w-3.5" />
              {lang === "hi"
                ? "WhatsApp नंबर उपलब्ध नहीं"
                : "WhatsApp not configured"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Shared Interactive Live Medicine Card (for Horizontal Scroll & Grid) ── */
export function MedicineLiveCard({
  med,
  lang,
  showPtrPtc,
  onSelect,
  className = "",
}: {
  med: Medicine;
  lang: Lang;
  showPtrPtc: boolean;
  onSelect: (med: Medicine) => void;
  className?: string;
}) {
  const t = dict[lang];
  const schOpt = getScheduleOption(med.scheduleType);
  const stockBarPct = Math.min(
    100,
    Math.max(med.stockQty > 0 ? 14 : 0, Math.round((med.stockQty / 120) * 100))
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(med)}
      className={`group flex snap-start flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-[0_1px_3px_rgba(8,29,72,0.04)] transition hover:-translate-y-0.5 hover:border-[#104edf]/50 hover:shadow-md active:scale-[0.99] ${className}`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#f8faff] px-2.5 py-0.5 text-[10px] font-bold text-[#081d48]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: schOpt.color }}
            />
            {med.scheduleType}
          </span>
          {med.expiryMonth && (
            <span className="font-mono text-[10px] font-semibold text-[#506080]">
              Exp {formatExpiryMonth(med.expiryMonth)}
            </span>
          )}
        </div>

        <h3 className="mt-3 line-clamp-1 text-sm font-extrabold text-[#081d48] group-hover:text-[#104edf]">
          {med.brandName}
        </h3>
        <p className="mt-0.5 line-clamp-2 min-h-[32px] text-xs font-medium text-[#506080]">
          {med.genericSalt}
        </p>
        <p className="mt-1 truncate text-[11px] text-slate-400">
          {med.manufacturer} · {med.packSize}
        </p>
      </div>

      <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              med.stockStatus === "in_stock"
                ? "bg-emerald-500"
                : med.stockStatus === "low_stock"
                  ? "bg-amber-500"
                  : "bg-rose-500"
            }`}
            style={{ width: `${stockBarPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <span
            className={`tabular-nums inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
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

          <div className="text-right">
            <span className="tabular-nums font-mono text-sm font-extrabold text-[#081d48]">
              {formatINR(med.mrp)}
            </span>
            {showPtrPtc && (
              <span className="block font-mono text-[10px] text-slate-400">
                PTC {formatINR(med.ptc)}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
