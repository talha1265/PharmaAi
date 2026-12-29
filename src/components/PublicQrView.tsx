"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import type { DrugLicense, Pharmacist, Store } from "@/db/schema";
import { usePortalLang } from "@/lib/use-portal-lang";
import {
  buildPortalTargetUrl,
  resolveClientBaseUrl,
} from "@/lib/portal-url";
import { PublicShell } from "./PublicShell";
import { QrCodeDisplay } from "./QrCodeDisplay";
import { useToast } from "./ui/ToastProvider";

interface PublicQrViewProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  initialBaseUrl: string;
}

const QR_TARGETS = [
  {
    id: "home",
    path: "/",
    label: "Main Store Portal",
    desc: "Complete FSDA compliance overview, licenses, pharmacists & stock",
  },
  {
    id: "licenses",
    path: "/licenses",
    label: "Drug Licenses",
    desc: "Direct Form 20 / 21 certificate & PDF verification",
  },
  {
    id: "stock",
    path: "/stock",
    label: "Live Stock Register",
    desc: "Searchable weekly medicine inventory & MRP lookup",
  },
  {
    id: "pharmacists",
    path: "/pharmacists",
    label: "Registered Pharmacists",
    desc: "UPPC registration numbers, photos & duty shifts",
  },
  {
    id: "audit",
    path: "/audit",
    label: "Compliance & Audit Log",
    desc: "5-point UP FSDA checklist & weekly verification history",
  },
];

export function PublicQrView({
  store,
  licenses,
  pharmacists,
  initialBaseUrl,
}: PublicQrViewProps) {
  const toast = useToast();
  const [lang, setLang] = usePortalLang("en");
  const [selectedTarget, setSelectedTarget] = useState(QR_TARGETS[0]);
  const [copied, setCopied] = useState(false);
  const [baseUrl, setBaseUrl] = useState(() =>
    resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl)
  );

  useEffect(() => {
    setBaseUrl(resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl));
  }, [store.publicBaseUrl, initialBaseUrl]);

  const activeQrUrl = buildPortalTargetUrl(baseUrl, selectedTarget.path);
  const primaryPharmacist =
    pharmacists.find((p) => p.isPrimary) ?? pharmacists[0];
  const form20 = licenses.find((l) => l.formType === "Form 20");
  const form21 = licenses.find((l) => l.formType === "Form 21");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeQrUrl);
      setCopied(true);
      toast.success("QR URL copied!");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy URL.");
    }
  }

  async function handleDownloadPng() {
    const dataUrl = await QRCode.toDataURL(activeQrUrl, {
      width: 900,
      margin: 2,
      color: { dark: "#081d48", light: "#ffffff" },
      errorCorrectionLevel: "H",
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${store.slug}-${selectedTarget.id}-qr.png`;
    a.click();
    toast.success("Downloaded PNG QR code");
  }

  async function handleDownloadSvg() {
    const svg = await QRCode.toString(activeQrUrl, {
      type: "svg",
      width: 600,
      margin: 2,
      color: { dark: "#081d48", light: "#ffffff" },
      errorCorrectionLevel: "H",
    });
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${store.slug}-${selectedTarget.id}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded SVG QR code");
  }

  return (
    <PublicShell
      store={store}
      lang={lang}
      onChangeLang={setLang}
      activeRoute="qr"
      initialBaseUrl={initialBaseUrl}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="no-print rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#104edf] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Store Home
              </Link>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#081d48] sm:text-2xl">
                    Counter QR Verification System
                  </h1>
                  <p className="text-xs text-[#506080] sm:text-sm">
                    Auto-bound to active domain:{" "}
                    <span className="font-mono font-semibold text-[#104edf]">
                      {baseUrl}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
              >
                <Download className="h-3.5 w-3.5" />
                SVG
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
              >
                <Download className="h-3.5 w-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Card
              </button>
            </div>
          </div>

          {/* Target Page Selector */}
          <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {QR_TARGETS.map((target) => (
              <button
                key={target.id}
                type="button"
                onClick={() => setSelectedTarget(target)}
                className={`rounded-xl border p-3 text-left transition ${
                  selectedTarget.id === target.id
                    ? "border-[#104edf] bg-[#eef4ff] ring-1 ring-[#104edf]/20"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <p className="text-xs font-bold text-[#081d48]">
                  {target.label}
                </p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-[#104edf]">
                  {target.path}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Printable Standee Preview */}
        <div className="mx-auto max-w-xl overflow-hidden rounded-3xl border-2 border-[#081d48] bg-white shadow-xl print:shadow-none">
          <div className="bg-[#081d48] px-6 py-5 text-center text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] font-semibold text-blue-100">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              UP FSDA VERIFIED • {store.fsdaCircularRef}
            </span>
            <h2 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
              {store.storeName}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {store.addressLine1}, {store.city}, {store.district} –{" "}
              {store.pincode}
            </p>
          </div>

          <div className="flex flex-col items-center px-6 py-7 text-center">
            <p className="text-sm font-bold text-[#081d48]">
              {selectedTarget.label}
            </p>
            <p className="mt-0.5 text-xs text-[#506080]">
              {selectedTarget.desc}
            </p>

            <div className="my-5 rounded-2xl border-2 border-dashed border-blue-200 bg-[#f8faff] p-4">
              <QrCodeDisplay url={activeQrUrl} size={220} />
            </div>

            <div className="flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-[#f8faff] px-3.5 py-1.5">
              <span className="truncate font-mono text-xs font-semibold text-[#081d48]">
                {activeQrUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="no-print shrink-0 text-[#506080] hover:text-[#104edf]"
                title="Copy URL"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <Link
                href={selectedTarget.path}
                className="no-print shrink-0 text-[#104edf] hover:opacity-80"
                title="Open page"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-5 grid w-full grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-[#f8faff] p-4 text-left text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Form 20 License
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#081d48]">
                  {form20?.licenseNumber || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Form 21 License
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#081d48]">
                  {form21?.licenseNumber || "—"}
                </p>
              </div>
              <div className="col-span-2 border-t border-slate-200 pt-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Registered Pharmacist (UPPC)
                </p>
                <p className="mt-0.5 font-semibold text-[#081d48]">
                  {primaryPharmacist
                    ? `${primaryPharmacist.fullName} (${primaryPharmacist.qualification}) — ${primaryPharmacist.uppcRegNumber}`
                    : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
