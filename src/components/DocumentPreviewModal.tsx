"use client";

import { ExternalLink, Download, X, FileText } from "lucide-react";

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
  onClose: () => void;
}

export function DocumentPreviewModal({
  open,
  title,
  subtitle,
  url,
  onClose,
}: DocumentPreviewModalProps) {
  if (!open || !url) return null;

  const isPdf = isPdfDocumentUrl(url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-in flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-2xl border border-slate-200 bg-white p-4 shadow-xl sm:rounded-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="min-w-0">
            {subtitle && (
              <span className="font-mono text-xs font-semibold text-slate-500">
                {subtitle}
              </span>
            )}
            <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              {title}
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open in New Tab</span>
            </a>
            <a
              href={url}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close document preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-4 flex-1 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-2 sm:p-3">
          {isPdf ? (
            <div className="space-y-2">
              <iframe
                src={url}
                title={title}
                className="h-[64vh] w-full rounded bg-white"
              />
              <div className="flex items-center justify-between px-1 text-xs text-slate-500 sm:hidden">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  PDF Document
                </span>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#143a60] underline"
                >
                  Tap to open full-screen PDF
                </a>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={title}
                className="max-h-[65vh] rounded object-contain"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
