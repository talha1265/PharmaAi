"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Printer,
  Download,
  ShieldCheck,
  QrCode,
  Copy,
  Check,
  Globe,
  RefreshCw,
  Save,
  Loader2,
} from "lucide-react";
import type { DrugLicense, Pharmacist, Store } from "@/db/schema";
import { QrCodeDisplay } from "@/components/QrCodeDisplay";
import { useToast } from "@/components/ui/ToastProvider";
import {
  buildPortalTargetUrl,
  normalizePortalBaseUrl,
} from "@/lib/portal-url";

interface QrStandeeStudioProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  onRefresh?: () => void;
}

type ThemeId = "royal" | "navy" | "emerald";
type SizeId = "a4" | "a5" | "desk";

const QR_PAGE_TARGETS = [
  { id: "home", path: "/", label: "Full Store Portal" },
  { id: "licenses", path: "/licenses", label: "Drug Licenses" },
  { id: "stock", path: "/stock", label: "Live Stock" },
  { id: "pharmacists", path: "/pharmacists", label: "Pharmacists" },
  { id: "audit", path: "/audit", label: "Audit Log" },
];

const THEMES: Record<
  ThemeId,
  {
    label: string;
    border: string;
    header: string;
    badgeBg: string;
    badgeText: string;
    qrFrame: string;
    subtext: string;
  }
> = {
  royal: {
    label: "Royal Blue",
    border: "border-[#104edf]",
    header: "bg-[#104edf]",
    badgeBg: "bg-white/15",
    badgeText: "text-white",
    qrFrame: "border-blue-200 bg-[#f8faff]",
    subtext: "text-blue-100",
  },
  navy: {
    label: "Deep Navy",
    border: "border-[#081d48]",
    header: "bg-[#081d48]",
    badgeBg: "bg-white/10",
    badgeText: "text-slate-100",
    qrFrame: "border-slate-200 bg-[#f8faff]",
    subtext: "text-slate-200",
  },
  emerald: {
    label: "Medical Emerald",
    border: "border-emerald-800",
    header: "bg-emerald-800",
    badgeBg: "bg-white/15",
    badgeText: "text-emerald-50",
    qrFrame: "border-emerald-200 bg-emerald-50/40",
    subtext: "text-emerald-100",
  },
};

const SIZES: Record<SizeId, { label: string; width: string; qr: number }> = {
  a4: { label: "A4 Poster", width: "max-w-xl", qr: 240 },
  a5: { label: "A5 Counter", width: "max-w-md", qr: 200 },
  desk: { label: "Compact Tent", width: "max-w-sm", qr: 170 },
};

export function QrStandeeStudio({
  store,
  licenses,
  pharmacists,
  onRefresh,
}: QrStandeeStudioProps) {
  const toast = useToast();
  const [theme, setTheme] = useState<ThemeId>("royal");
  const [size, setSize] = useState<SizeId>("a4");
  const [targetPage, setTargetPage] = useState(QR_PAGE_TARGETS[0]);
  const [copied, setCopied] = useState(false);

  const [detectedOrigin, setDetectedOrigin] = useState(
    "https://pharmacy-portal.in"
  );
  const [customDomain, setCustomDomain] = useState(store.publicBaseUrl ?? "");
  const [savingDomain, setSavingDomain] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      setDetectedOrigin(window.location.origin.replace(/\/+$/, ""));
    }
  }, []);

  useEffect(() => {
    setCustomDomain(store.publicBaseUrl ?? "");
  }, [store.publicBaseUrl]);

  // Real-time auto-updating domain QR: uses custom domain as you type, or falls back automatically to live origin
  const effectiveBaseUrl =
    normalizePortalBaseUrl(customDomain) || detectedOrigin;
  const activeQrUrl = buildPortalTargetUrl(effectiveBaseUrl, targetPage.path);

  const primaryPharmacist =
    pharmacists.find((p) => p.isPrimary) ?? pharmacists[0];
  const form20 = licenses.find((l) => l.formType === "Form 20");
  const form21 = licenses.find((l) => l.formType === "Form 21");

  const tStyle = THEMES[theme];
  const sCfg = SIZES[size];

  async function saveDomainSetting(nextDomain: string, toastMsg: string) {
    setSavingDomain(true);
    try {
      const normalized = normalizePortalBaseUrl(nextDomain);
      const res = await fetch("/api/admin/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicBaseUrl: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save domain.");
      } else {
        setCustomDomain(normalized);
        toast.success(toastMsg);
        onRefresh?.();
      }
    } catch {
      toast.error("Network error while saving domain.");
    } finally {
      setSavingDomain(false);
    }
  }

  async function handleCopyUrl() {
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
    a.download = `${store.slug}-${targetPage.id}-qr.png`;
    a.click();
    toast.success("Downloaded high-res PNG QR code");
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
    a.download = `${store.slug}-${targetPage.id}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded vector SVG QR code");
  }

  return (
    <div className="space-y-6">
      {/* Studio Controls */}
      <div className="no-print space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#081d48]">
              <QrCode className="h-5 w-5 text-[#104edf]" />
              Automatic Domain &amp; Counter QR Studio
            </h2>
            <p className="text-xs text-[#506080]">
              QR codes automatically bind to your active website domain or any
              custom domain entered below ({store.fsdaCircularRef}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied" : "Copy URL"}
            </button>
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
              Print Standee
            </button>
          </div>
        </div>

        {/* Live Domain Auto-Sync Panel */}
        <div className="rounded-xl border border-slate-200/80 bg-[#f8faff] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#081d48]">
              <Globe className="h-4 w-4 text-[#104edf]" />
              Domain Binding (QR updates live as domain changes)
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#506080]">
              Detected Origin: {detectedOrigin}
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              placeholder={`Auto: ${detectedOrigin} (or enter custom domain like balajimedicos.in)`}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs text-[#081d48] focus:border-[#104edf] focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={savingDomain}
                onClick={() =>
                  saveDomainSetting(
                    customDomain,
                    customDomain.trim()
                      ? "Custom domain saved — all portal QRs updated!"
                      : "Switched to Auto-Detect domain mode!"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-60"
              >
                {savingDomain ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Domain
              </button>
              <button
                type="button"
                disabled={savingDomain}
                onClick={() =>
                  saveDomainSetting(
                    "",
                    `Auto-synced to live domain (${detectedOrigin})`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#104edf]" />
                Use Auto Current Domain
              </button>
            </div>
          </div>
        </div>

        {/* QR Target Route, Size & Theme Pickers */}
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#506080]">QR Destination:</span>
            {QR_PAGE_TARGETS.map((target) => (
              <button
                key={target.id}
                type="button"
                onClick={() => setTargetPage(target)}
                className={`rounded-full border px-3 py-1 font-semibold transition ${
                  targetPage.id === target.id
                    ? "border-[#104edf] bg-[#104edf] text-white"
                    : "border-slate-200 bg-white text-[#506080] hover:bg-slate-50"
                }`}
              >
                {target.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#506080]">Size:</span>
              {(Object.keys(SIZES) as SizeId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSize(id)}
                  className={`rounded-full border px-3 py-1 font-semibold transition ${
                    size === id
                      ? "border-[#081d48] bg-[#081d48] text-white"
                      : "border-slate-200 bg-[#f8faff] text-[#081d48] hover:bg-slate-100"
                  }`}
                >
                  {SIZES[id].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#506080]">Theme:</span>
              {(Object.keys(THEMES) as ThemeId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={`rounded-full border px-3 py-1 font-semibold transition ${
                    theme === id
                      ? "border-[#104edf] bg-[#eef4ff] text-[#104edf]"
                      : "border-slate-200 bg-white text-[#506080] hover:bg-slate-50"
                  }`}
                >
                  {THEMES[id].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Printable Counter Standee Card */}
      <div
        className={`mx-auto w-full ${sCfg.width} overflow-hidden rounded-3xl border-2 ${tStyle.border} bg-white shadow-xl transition-all print:shadow-none`}
      >
        <div className={`${tStyle.header} px-6 py-5 text-center text-white`}>
          <div
            className={`inline-flex items-center gap-1.5 rounded-full ${tStyle.badgeBg} px-3 py-1 font-mono text-[11px] font-semibold ${tStyle.badgeText}`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
            UP FSDA VERIFIED • {store.fsdaCircularRef}
          </div>
          <h3 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">
            {store.storeName}
          </h3>
          {store.storeNameHi && (
            <p className={`mt-0.5 text-sm ${tStyle.subtext}`}>
              {store.storeNameHi}
            </p>
          )}
          <p className="mt-1 text-xs opacity-90">
            {store.addressLine1}, {store.city}, {store.district} –{" "}
            {store.pincode}
          </p>
        </div>

        <div className="flex flex-col items-center px-7 py-6 text-center">
          <p className="text-sm font-bold text-[#081d48]">
            Scan to Verify {targetPage.label}
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#506080]">
            दवा लाइसेंस, फार्मासिस्ट एवं साप्ताहिक स्टॉक देखने के लिए स्कैन करें
          </p>

          <div
            className={`my-5 rounded-2xl border-2 border-dashed p-4 ${tStyle.qrFrame}`}
          >
            <QrCodeDisplay url={activeQrUrl} size={sCfg.qr} />
          </div>

          <p className="break-all rounded-full border border-slate-200 bg-[#f8faff] px-4 py-1.5 font-mono text-xs font-semibold text-[#081d48]">
            {activeQrUrl}
          </p>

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

          <p className="mt-4 text-[11px] text-[#506080]">
            Open Public Portal • Zero Login / OTP Required • Direct Consumer
            &amp; Drug Inspector Verification
          </p>
        </div>
      </div>
    </div>
  );
}
