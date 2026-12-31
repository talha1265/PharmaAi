"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  Download,
  X,
  FileText,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  Printer,
} from "lucide-react";

export function isPdfDocumentUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes("type=pdf") ||
    lower.endsWith(".pdf") ||
    lower.includes(".pdf?") ||
    lower.startsWith("data:application/pdf")
  );
}

interface DocumentPreviewModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  url: string;
  licenseNumber?: string;
  holderName?: string;
  issuingAuthority?: string;
  issueDate?: string;
  expiryDate?: string;
  statusLabel?: string;
  statusTone?: "emerald" | "amber" | "rose";
  notes?: string;
  allowDownload?: boolean;
  onClose: () => void;
}

export function DocumentPreviewModal({
  open,
  title,
  subtitle,
  url,
  licenseNumber,
  holderName,
  issuingAuthority,
  issueDate,
  expiryDate,
  statusLabel,
  statusTone = "emerald",
  notes,
  allowDownload = false,
  onClose,
}: DocumentPreviewModalProps) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && url) {
      setZoom(100);
      setRotation(0);
      setExpanded(false);
      setLoading(true);
      setCopied(false);
    }
  }, [open, url]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !url) return null;

  const isPdf = isPdfDocumentUrl(url);
  const hasMetadata = Boolean(
    holderName || issuingAuthority || issueDate || expiryDate
  );

  const badgeToneClass =
    statusTone === "rose"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : statusTone === "amber"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-emerald-200 bg-emerald-50 text-emerald-700";

  const dotToneClass =
    statusTone === "rose"
      ? "bg-rose-600"
      : statusTone === "amber"
        ? "bg-amber-500"
        : "bg-emerald-600";

  async function handleCopyLicense() {
    if (!licenseNumber) return;
    try {
      await navigator.clipboard.writeText(licenseNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#081d48]/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-modal-in flex w-full flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl transition-all ${
          expanded
            ? "h-[95vh] max-w-6xl rounded-t-2xl sm:rounded-2xl"
            : "max-h-[92vh] max-w-4xl rounded-t-2xl sm:rounded-2xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Inspection Header */}
        <div className="border-b border-slate-200 bg-[#f8faff] px-4 py-3.5 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {subtitle && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef4ff] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#104edf]">
                    <ShieldCheck className="h-3 w-3" />
                    {subtitle}
                  </span>
                )}
                {statusLabel && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeToneClass}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${dotToneClass}`}
                    />
                    {statusLabel}
                  </span>
                )}
                {licenseNumber && (
                  <button
                    type="button"
                    onClick={handleCopyLicense}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
                    title="Copy license number"
                  >
                    {licenseNumber}
                    {copied ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3 text-slate-400" />
                    )}
                  </button>
                )}
              </div>

              <h3 className="mt-1.5 text-sm font-bold leading-snug text-[#081d48] sm:text-base">
                {title}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#081d48]"
              aria-label="Close document preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* License Metadata Summary */}
          {hasMetadata && (
            <dl className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 text-xs sm:grid-cols-4">
              {holderName && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    License Holder
                  </dt>
                  <dd className="mt-0.5 truncate font-semibold text-[#081d48]">
                    {holderName}
                  </dd>
                </div>
              )}
              {issuingAuthority && (
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Issuing Authority
                  </dt>
                  <dd className="mt-0.5 truncate font-medium text-[#506080]">
                    {issuingAuthority}
                  </dd>
                </div>
              )}
              {issueDate && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Issued On
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#081d48]">
                    {issueDate}
                  </dd>
                </div>
              )}
              {expiryDate && (
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Valid Upto
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#081d48]">
                    {expiryDate}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {/* Action Toolbar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {!isPdf ? (
                <>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(50, z - 25))}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-[#081d48] hover:bg-slate-50"
                    title="Zoom out"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="tabular-nums min-w-[44px] text-center font-mono text-xs font-semibold text-[#506080]">
                    {zoom}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(250, z + 25))}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-[#081d48] hover:bg-slate-50"
                    title="Zoom in"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#081d48] hover:bg-slate-50"
                    title="Rotate 90°"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Rotate</span>
                  </button>
                  {(zoom !== 100 || rotation !== 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(100);
                        setRotation(0);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#506080] hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#506080]">
                  <FileText className="h-3.5 w-3.5 text-[#104edf]" />
                  Official PDF Certificate
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="hidden h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#081d48] hover:bg-slate-50 sm:inline-flex"
                title={expanded ? "Restore size" : "Expand viewer"}
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span>{expanded ? "Compact" : "Expand"}</span>
              </button>

              {allowDownload && !isPdf && (
                <button
                  type="button"
                  onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
                  className="hidden h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#081d48] hover:bg-slate-50 sm:inline-flex"
                  title="Print or inspect in browser"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print View</span>
                </button>
              )}

              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#081d48] hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Tab</span>
              </a>

              {allowDownload && (
                <a
                  href={url}
                  download
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#104edf] px-3 text-xs font-semibold text-white hover:brightness-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Document Stage */}
        <div className="relative flex-1 overflow-auto bg-slate-900 p-3 sm:p-5">
          {loading && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-900/70 text-xs font-medium text-white">
              <Loader2 className="h-6 w-6 animate-spin text-blue-300" />
              <span>Loading official license copy...</span>
            </div>
          )}

          {isPdf ? (
            <div className="mx-auto flex h-full max-w-4xl flex-col gap-3">
              <iframe
                src={
                  allowDownload
                    ? url
                    : `${url.split("#")[0]}#toolbar=0&navpanes=0`
                }
                title={title}
                onLoad={() => setLoading(false)}
                className={`w-full rounded-lg bg-white shadow-2xl ${
                  expanded ? "h-[68vh]" : "h-[58vh]"
                }`}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-blue-300" />
                  If your mobile browser doesn&apos;t display embedded PDFs inline:
                </span>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#081d48] hover:bg-blue-50"
                >
                  Open Full-Screen PDF
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[340px] items-center justify-center overflow-auto p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={title}
                onLoad={() => setLoading(false)}
                onError={() => setLoading(false)}
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                  transformOrigin: "center center",
                }}
                className={`rounded-lg bg-white object-contain shadow-2xl transition-transform duration-150 ${
                  expanded ? "max-h-[70vh]" : "max-h-[58vh]"
                }`}
              />
            </div>
          )}
        </div>

        {notes && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-[#506080] sm:px-6">
            <strong className="font-semibold text-[#081d48]">Note:</strong>{" "}
            {notes}
          </div>
        )}
      </div>
    </div>
  );
}
