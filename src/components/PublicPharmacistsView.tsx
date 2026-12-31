"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, UserCheck } from "lucide-react";
import type { Pharmacist, Store } from "@/db/schema";
import { dict } from "@/lib/i18n";
import { usePortalLang } from "@/lib/use-portal-lang";
import { PublicShell } from "./PublicShell";
import { PharmacistCard } from "./PublicCards";
import { useToast } from "./ui/ToastProvider";

interface PublicPharmacistsViewProps {
  store: Store;
  pharmacists: Pharmacist[];
  initialBaseUrl: string;
}

export function PublicPharmacistsView({
  store,
  pharmacists,
  initialBaseUrl,
}: PublicPharmacistsViewProps) {
  const toast = useToast();
  const [lang, setLang] = usePortalLang("en");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const t = dict[lang];

  const onDutyCount = pharmacists.filter((p) => p.isOnDuty).length;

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

  return (
    <PublicShell
      store={store}
      lang={lang}
      onChangeLang={setLang}
      activeRoute="pharmacists"
      initialBaseUrl={initialBaseUrl}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-7 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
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
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#081d48] sm:text-2xl">
                    {t.pharmacistSectionTitle}
                  </h1>
                  <p className="text-xs text-[#506080] sm:text-sm">
                    {t.pharmacistSectionSub}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                {onDutyCount}/{pharmacists.length} {t.onDutyNow}
              </span>
              <a
                href="https://uppc.up.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="no-print inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white hover:brightness-95"
              >
                Verify at UPPC Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        {pharmacists.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-[#506080]">
            No registered pharmacist records are currently published.
          </div>
        ) : (
          <div
            className={
              pharmacists.length === 1
                ? "animate-enter-1 max-w-2xl"
                : "animate-enter-1 grid gap-6 md:grid-cols-2"
            }
          >
            {pharmacists.map((ph) => (
              <PharmacistCard
                key={ph.id}
                ph={ph}
                lang={lang}
                copiedKey={copiedKey}
                onCopy={copyText}
              />
            ))}
          </div>
        )}
      </main>
    </PublicShell>
  );
}
