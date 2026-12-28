"use client";

import { useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Printer,
  Download,
  ShieldCheck,
  QrCode,
  Copy,
  Check,
} from "lucide-react";
import type { DrugLicense, Pharmacist, Store } from "@/db/schema";
import { QrCodeDisplay } from "@/components/QrCodeDisplay";
import { useToast } from "@/components/ui/ToastProvider";

interface QrStandeeStudioProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
}

type ThemeId = "teal" | "navy" | "slate";
type SizeId = "a4" | "a5" | "desk";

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
  teal: {
    label: "Clinical Teal",
    border: "border-teal-800",
    header: "bg-gradient-to-br from-teal-900 to-emerald-800",
    badgeBg: "bg-teal-950/60",
    badgeText: "text-teal-100",
    qrFrame: "border-teal-300 bg-teal-50/40",
    subtext: "text-teal-100",
  },
  navy: {
    label: "Executive Navy",
    border: "border-indigo-950",
    header: "bg-gradient-to-br from-slate-900 to-indigo-950",
    badgeBg: "bg-white/10",
    badgeText: "text-indigo-100",
    qrFrame: "border-indigo-200 bg-indigo-50/40",
    subtext: "text-indigo-100",
  },
  slate: {
    label: "Classic Slate",
    border: "border-slate-800",
    header: "bg-slate-900",
    badgeBg: "bg-white/10",
    badgeText: "text-slate-200",
    qrFrame: "border-slate-300 bg-slate-50",
    subtext: "text-slate-300",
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
}: QrStandeeStudioProps) {
  const toast = useToast();
  const [theme, setTheme] = useState<ThemeId>("teal");
  const [size, setSize] = useState<SizeId>("a4");
  const [copied, setCopied] = useState(false);

  const publicUrl = useMemo(() => {
    if (store.publicBaseUrl && store.publicBaseUrl.trim()) {
      return store.publicBaseUrl.trim();
    }
    if (typeof window !== "undefined") {
      return window.location.origin;
    }
    return "https://pharmacy-portal.in";
  }, [store.publicBaseUrl]);

  const primaryPharmacist =
    pharmacists.find((p) => p.isPrimary) ?? pharmacists[0];
  const form20 = licenses.find((l) => l.formType === "Form 20");
  const form21 = licenses.find((l) => l.formType === "Form 21");

  const tStyle = THEMES[theme];
  const sCfg = SIZES[size];

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success("Public portal URL copied!");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy URL.");
    }
  }

  async function handleDownloadPng() {
    const dataUrl = await QRCode.toDataURL(publicUrl, {
      width: 900,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
      errorCorrectionLevel: "H",
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${store.slug}-counter-qr.png`;
    a.click();
    toast.success("Downloaded high-res PNG QR code");
  }

  async function handleDownloadSvg() {
    const svg = await QRCode.toString(publicUrl, {
      type: "svg",
      width: 600,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
      errorCorrectionLevel: "H",
    });
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${store.slug}-counter-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded vector SVG QR code");
  }

  return (
    <div className="space-y-6">
      {/* Studio Controls */}
      <div className="no-print space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <QrCode className="h-5 w-5 text-teal-700" />
              Billing Counter QR Standee Studio
            </h2>
            <p className="text-xs text-slate-500">
              Customize, download, and print your standee for the billing
              counter as required by {store.fsdaCircularRef}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Standee
            </button>
          </div>
        </div>

        {/* Size & Theme Pickers */}
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-500">Size:</span>
            {(Object.keys(SIZES) as SizeId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSize(id)}
                className={`rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                  size === id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {SIZES[id].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-500">Theme:</span>
            {(Object.keys(THEMES) as ThemeId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={`rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                  theme === id
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {THEMES[id].label}
              </button>
            ))}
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
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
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
          <p className={`mt-1 text-xs opacity-85`}>
            {store.addressLine1}, {store.city}, {store.district} –{" "}
            {store.pincode}
          </p>
        </div>

        <div className="flex flex-col items-center px-7 py-6 text-center">
          <p className="text-sm font-bold text-slate-900">
            Scan to Verify License, Pharmacist &amp; Weekly Stock
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-600">
            दवा लाइसेंस, फार्मासिस्ट एवं साप्ताहिक स्टॉक देखने के लिए स्कैन करें
          </p>

          <div
            className={`my-5 rounded-2xl border-2 border-dashed p-4 ${tStyle.qrFrame}`}
          >
            <QrCodeDisplay url={publicUrl} size={sCfg.qr} />
          </div>

          <p className="break-all rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800">
            {publicUrl}
          </p>

          <div className="mt-5 grid w-full grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Form 20 License
              </p>
              <p className="mt-0.5 font-mono font-bold text-slate-900">
                {form20?.licenseNumber || "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Form 21 License
              </p>
              <p className="mt-0.5 font-mono font-bold text-slate-900">
                {form21?.licenseNumber || "—"}
              </p>
            </div>
            <div className="col-span-2 border-t border-slate-200 pt-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Registered Pharmacist (UPPC)
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {primaryPharmacist
                  ? `${primaryPharmacist.fullName} (${primaryPharmacist.qualification}) — ${primaryPharmacist.uppcRegNumber}`
                  : "—"}
              </p>
            </div>
          </div>

          <p className="mt-4 text-[11px] text-slate-500">
            Open Public Portal • Zero Login / OTP Required • Direct Consumer
            &amp; Drug Inspector Verification
          </p>
        </div>
      </div>
    </div>
  );
}
