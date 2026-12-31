"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  FileCheck2,
  Printer,
  ShieldCheck,
  QrCode,
  Copy,
  Check,
} from "lucide-react";
import type { DrugLicense, Store } from "@/db/schema";
import {
  formatIndianDate,
  getDaysUntilDate,
  getLicenseValidityState,
} from "@/lib/compliance";
import { dict } from "@/lib/i18n";
import { usePortalLang } from "@/lib/use-portal-lang";
import {
  buildPortalTargetUrl,
  resolveClientBaseUrl,
} from "@/lib/portal-url";
import { PublicShell } from "./PublicShell";
import { LicenseCard } from "./PublicCards";
import { LazyMount } from "./LazyMount";
import { useToast } from "./ui/ToastProvider";

const DocumentPreviewModal = dynamic(
  () =>
    import("./DocumentPreviewModal").then((m) => m.DocumentPreviewModal),
  { ssr: false }
);

const QrCodeDisplay = dynamic(
  () => import("./QrCodeDisplay").then((m) => m.QrCodeDisplay),
  {
    ssr: false,
    loading: () => (
      <div className="skeleton-shimmer h-[150px] w-[150px] rounded-xl border border-slate-200" />
    ),
  }
);

interface PublicLicensesViewProps {
  store: Store;
  licenses: DrugLicense[];
  initialBaseUrl: string;
}

export function PublicLicensesView({
  store,
  licenses,
  initialBaseUrl,
}: PublicLicensesViewProps) {
  const toast = useToast();
  const [lang, setLang] = usePortalLang("en");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DrugLicense | null>(null);
  const [baseUrl, setBaseUrl] = useState(() =>
    resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl)
  );

  useEffect(() => {
    setBaseUrl(resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl));
  }, [store.publicBaseUrl, initialBaseUrl]);

  const t = dict[lang];
  const verifyUrl = buildPortalTargetUrl(baseUrl, "/licenses");
  const activeCount = licenses.filter(
    (l) => getLicenseValidityState(l.expiryDate, l.status) === "active"
  ).length;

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

  const previewMeta = (() => {
    if (!previewDoc) return null;
    const validity = getLicenseValidityState(
      previewDoc.expiryDate,
      previewDoc.status
    );
    const daysLeft = getDaysUntilDate(previewDoc.expiryDate);
    return {
      statusLabel:
        validity === "active"
          ? daysLeft !== null && daysLeft > 0
            ? `Active · ${daysLeft}d left`
            : "Active"
          : validity === "expiring_soon"
            ? `Expiring (${daysLeft}d)`
            : validity === "renewal_pending"
              ? "Renewal Pending"
              : "Expired",
      statusTone: (validity === "active"
        ? "emerald"
        : validity === "expired"
          ? "rose"
          : "amber") as "emerald" | "amber" | "rose",
    };
  })();

  return (
    <PublicShell
      store={store}
      lang={lang}
      onChangeLang={setLang}
      activeRoute="licenses"
      initialBaseUrl={initialBaseUrl}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-7 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
        {/* Page Header Card */}
        <div className="animate-enter rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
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
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#081d48] sm:text-2xl">
                    {t.licensesSectionTitle}
                  </h1>
                  <p className="text-xs text-[#506080] sm:text-sm">
                    {t.licensesSectionSub}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <FileCheck2 className="h-3.5 w-3.5" />
                {activeCount}/{licenses.length} Active
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Verification Certificate
              </button>
            </div>
          </div>
        </div>

        {/* Licenses Grid */}
        {licenses.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-[#506080]">
            Drug license records are currently being updated.
          </div>
        ) : (
          <div className="animate-enter-1 grid gap-6 md:grid-cols-2">
            {licenses.map((lic) => (
              <LicenseCard
                key={lic.id}
                lic={lic}
                lang={lang}
                copiedKey={copiedKey}
                onCopy={copyText}
                onPreview={setPreviewDoc}
              />
            ))}
          </div>
        )}

        {/* Official Domain-Bound License QR Verification Strip */}
        <section className="flex flex-col items-center justify-between gap-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)] md:flex-row">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef4ff] px-3 py-1 text-[11px] font-bold text-[#104edf]">
              <QrCode className="h-3.5 w-3.5" />
              Drugs &amp; Cosmetics Rules, 1945
            </span>
            <h2 className="text-lg font-bold text-[#081d48]">
              Scan to Verify Official Drug Licenses
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-[#506080] sm:text-sm">
              Scan this live QR code with any smartphone camera to open this
              exact Drug License verification page for{" "}
              <strong className="text-[#081d48]">{store.storeName}</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="rounded-full border border-slate-200 bg-[#f8faff] px-3 py-1 font-mono text-xs text-[#081d48]">
                {verifyUrl}
              </span>
              <button
                type="button"
                onClick={() => copyText("lic-page-url", verifyUrl, "License verification URL")}
                className="no-print inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#104edf] hover:bg-blue-50"
              >
                {copiedKey === "lic-page-url" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {t.copy}
              </button>
            </div>
          </div>

          <div className="shrink-0 rounded-2xl border border-slate-200 bg-[#f8faff] p-4">
            <LazyMount
              minHeight={150}
              fallback={
                <div className="skeleton-shimmer h-[150px] w-[150px] rounded-xl border border-slate-200" />
              }
            >
              <QrCodeDisplay url={verifyUrl} size={150} />
            </LazyMount>
          </div>
        </section>
      </main>

      {previewDoc && (
        <DocumentPreviewModal
          open
          title={previewDoc.formTitle}
          subtitle={previewDoc.formType}
          licenseNumber={previewDoc.licenseNumber}
          holderName={previewDoc.holderName}
          issuingAuthority={previewDoc.issuingAuthority}
          issueDate={formatIndianDate(previewDoc.issueDate)}
          expiryDate={formatIndianDate(previewDoc.expiryDate)}
          statusLabel={previewMeta?.statusLabel}
          statusTone={previewMeta?.statusTone}
          notes={previewDoc.notes ?? undefined}
          url={previewDoc.documentUrl ?? ""}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </PublicShell>
  );
}
