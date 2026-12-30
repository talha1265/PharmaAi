"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Mail,
  Clock,
  Search,
  Download,
  QrCode,
  Printer,
  ChevronRight,
  ChevronDown,
  UserCheck,
  Package,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  ClipboardList,
  ThermometerSnowflake,
  BadgeCheck,
  FileCheck2,
  HelpCircle,
  X,
} from "lucide-react";
import type {
  DrugLicense,
  Medicine,
  Pharmacist,
  StockAuditLog,
  Store,
} from "@/db/schema";
import {
  formatExpiryMonth,
  formatIndianDate,
  formatIndianDateTime,
  formatINR,
  getDaysUntilDate,
  getLicenseValidityState,
  getScheduleOption,
  getWeeklyComplianceInfo,
} from "@/lib/compliance";
import { dict } from "@/lib/i18n";
import { usePortalLang } from "@/lib/use-portal-lang";
import {
  buildMedicineInquiryUrl,
  resolveClientBaseUrl,
} from "@/lib/portal-url";
import { DocumentPreviewModal } from "./DocumentPreviewModal";
import {
  ScheduleDistributionStrip,
  WeeklyVerificationMeter,
} from "./PublicStorefrontGraphics";
import { PublicShell } from "./PublicShell";
import {
  AuditTimelineList,
  LicenseCard,
  MedicineDetailModal,
  PharmacistCard,
} from "./PublicCards";
import { HorizontalScrollRow } from "./HorizontalScrollRow";
import { StoreLocationMapSection } from "./StoreLocationMapSection";
import { TherapeuticCategoryIcon } from "./TherapeuticCategoryIcon";
import { useToast } from "./ui/ToastProvider";

interface PublicStorefrontProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  medicines: Medicine[];
  auditLogs: StockAuditLog[];
  initialBaseUrl?: string;
}

const CLINICAL_GUARANTEES = [
  {
    title: "100% Genuine Sourcing",
    desc: "Procured exclusively from authorized pharmaceutical distributors with verifiable batch and GST invoices.",
    icon: BadgeCheck,
  },
  {
    title: "2°C–8°C Cold-Chain",
    desc: "Temperature-sensitive insulins and vaccines stored in calibrated medical refrigerators.",
    icon: ThermometerSnowflake,
  },
  {
    title: "Pharmacist-Supervised",
    desc: "All Schedule H, H1 & X prescriptions verified and dispensed under an active UPPC pharmacist.",
    icon: UserCheck,
  },
  {
    title: "Transparent Registry",
    desc: "Weekly stock updates, license scans, and registration numbers openly verifiable without login.",
    icon: FileCheck2,
  },
];

const PORTAL_FAQS = [
  {
    q: "How can I verify Form 20 & Form 21 drug licenses?",
    a: "Every active Form 20 and Form 21 license, issuing authority, validity dates, and uploaded PDF/scan copy is available openly on the Drug Licenses page and via the Counter QR code.",
  },
  {
    q: "Are online orders or home delivery processed on this portal?",
    a: "No. Pursuant to UP FSDA Circular FSDA/OC/2026-27/3208, this is strictly a regulatory transparency and live stock verification portal with zero e-commerce.",
  },
  {
    q: "How frequently is the medicine stock updated?",
    a: "The stock register is verified and updated at least once every 7 days by the store administrator, with timestamped entries logged in the public Audit Log.",
  },
  {
    q: "Can I verify the pharmacist's UPPC registration independently?",
    a: "Yes. Copy any pharmacist's UPPC Registration Number and verify it directly on the Uttar Pradesh Pharmacy Council portal (uppc.in) linked on the Pharmacists page.",
  },
];

export function PublicStorefront({
  store,
  licenses,
  pharmacists,
  medicines,
  auditLogs,
  initialBaseUrl,
}: PublicStorefrontProps) {
  const router = useRouter();
  const toast = useToast();
  const [lang, setLang] = usePortalLang("en");
  const [heroSearch, setHeroSearch] = useState("");
  const [stockSearch, setStockSearch] = useState("");
  const [scheduleFilter, setScheduleFilter] = useState("all");
  const [previewDoc, setPreviewDoc] = useState<DrugLicense | null>(null);
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [baseUrl, setBaseUrl] = useState(() =>
    resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl)
  );

  useEffect(() => {
    setBaseUrl(resolveClientBaseUrl(store.publicBaseUrl, initialBaseUrl));
  }, [store.publicBaseUrl, initialBaseUrl]);

  const t = dict[lang];
  const weekly = getWeeklyComplianceInfo(store.lastStockSyncedAt);
  const showPtrPtc =
    store.storeType === "hospital" || store.showWholesalePricing;

  const mapsUrl = useMemo(() => {
    if (store.mapDirectionsUrl && store.mapDirectionsUrl.trim()) {
      return store.mapDirectionsUrl.trim();
    }
    const addr = `${store.storeName}, ${store.addressLine1}, ${store.city}, ${store.district}, ${store.state} ${store.pincode}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
  }, [store]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPreviewDoc(null);
        setSelectedMed(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function copyText(key: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied`);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  }

  const stockStats = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const m of medicines) {
      if (m.stockStatus === "in_stock") inStock++;
      else if (m.stockStatus === "low_stock") lowStock++;
      else outOfStock++;
    }
    return { total: medicines.length, inStock, lowStock, outOfStock };
  }, [medicines]);

  const highlightedMedicines = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return medicines.filter((m) => {
      if (scheduleFilter !== "all" && m.scheduleType !== scheduleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.brandName.toLowerCase().includes(q) ||
        m.genericSalt.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [medicines, scheduleFilter, stockSearch]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of medicines) {
      const cat = m.category?.trim() || "General";
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [medicines]);

  const activeLicenseCount = useMemo(
    () =>
      licenses.filter(
        (l) => getLicenseValidityState(l.expiryDate, l.status) === "active"
      ).length,
    [licenses]
  );

  const onDutyPharmacistCount = useMemo(
    () => pharmacists.filter((p) => p.isOnDuty).length,
    [pharmacists]
  );

  const previewMeta = useMemo(() => {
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
  }, [previewDoc]);

  function handleHeroSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = heroSearch.trim();
    router.push(q ? `/stock?q=${encodeURIComponent(q)}` : "/stock");
  }

  return (
    <PublicShell
      store={store}
      lang={lang}
      onChangeLang={setLang}
      activeRoute="home"
      initialBaseUrl={baseUrl}
    >
      {store.emergencyNotice && store.emergencyNotice.trim() && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-900 sm:px-6">
          {store.emergencyNotice.trim()}
        </div>
      )}

      {/* Storefront Banner + Curved White Arch (Preserved Hero) */}
      <div className="relative w-full overflow-hidden bg-[#dce8ff]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={store.heroImageUrl?.trim() || "default-hero"}
          src={store.heroImageUrl?.trim() || "/images/pharmacy-storefront.svg"}
          alt={`${store.storeName} storefront`}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = "1";
              img.src = "/images/pharmacy-storefront.svg";
            }
          }}
          className="block h-[220px] w-full object-cover object-center sm:h-[320px] lg:h-[360px]"
        />
        <svg
          viewBox="0 0 1000 50"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px left-0 h-[6vw] min-h-[26px] w-full sm:h-[4vw]"
        >
          <path fill="#ffffff" d="M0 0Q500 96 1000 0V50H0Z" />
        </svg>
      </div>

      {/* Centered Bold Editorial Hero Intro + Live Stock Search */}
      <section className="relative overflow-hidden bg-white px-4 pb-10 pt-6 text-center sm:px-6 sm:pb-14 sm:pt-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(#104edf22_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        />
        <div className="relative mx-auto max-w-4xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#104edf]">
            {store.storeType === "hospital"
              ? t.hospitalStoreBadge
              : t.retailStoreBadge}{" "}
            · {store.fsdaCircularRef}
          </p>

          <h1 className="mt-3 text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-[#081d48] sm:text-6xl lg:text-[68px]">
            <span>
              {lang === "en" && store.heroTitle?.trim()
                ? store.heroTitle.trim()
                : t.heroLine1}
            </span>
            <em className="block not-italic text-[#104edf]">
              {lang === "en" && store.heroHighlight?.trim()
                ? store.heroHighlight.trim()
                : t.heroLine2}
            </em>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#506080] sm:text-base">
            <strong className="font-semibold text-[#081d48]">
              {lang === "hi" && store.storeNameHi
                ? store.storeNameHi
                : store.storeName}
            </strong>{" "}
            — {store.addressLine1}
            {store.addressLine2 ? `, ${store.addressLine2}` : ""}, {store.city},{" "}
            {store.district} ({store.pincode})
          </p>
          {store.aboutText && store.aboutText.trim() && (
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#506080] sm:text-sm">
              {store.aboutText.trim()}
            </p>
          )}

          {/* Direct Stock Search Bar -> /stock?q=... */}
          <form
            onSubmit={handleHeroSearchSubmit}
            className="no-print mx-auto mt-6 flex max-w-xl items-center gap-2 rounded-full border border-slate-200 bg-[#f8faff] p-1.5 shadow-xs focus-within:border-[#104edf] focus-within:bg-white"
          >
            <Search className="ml-3 h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={heroSearch}
              onChange={(e) => setHeroSearch(e.target.value)}
              placeholder={
                lang === "hi"
                  ? "दवा, ब्रांड या जेनेरिक साल्ट खोजें..."
                  : "Search medicine, brand, or generic salt..."
              }
              className="w-full bg-transparent px-1 py-2 text-sm text-[#081d48] placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#104edf] px-5 py-2 text-xs font-semibold text-white transition hover:brightness-95 sm:text-sm"
            >
              {lang === "hi" ? "स्टॉक देखें" : "Check Stock"}
            </button>
          </form>

          {/* Rounded Pill Hero CTAs */}
          <div className="no-print mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/stock"
              className="inline-flex items-center gap-2 rounded-full bg-[#104edf] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:brightness-95"
            >
              <Package className="h-4 w-4" />
              {t.medicineStockBtn} ({medicines.length})
            </Link>

            <Link
              href="/licenses"
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#104edf] bg-white px-6 py-3 text-sm font-semibold text-[#104edf] transition hover:-translate-y-0.5 hover:bg-blue-50/50"
            >
              <ShieldCheck className="h-4 w-4" />
              {t.drugLicenceBtn}
            </Link>

            <Link
              href="/qr"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#081d48] transition hover:-translate-y-0.5 hover:border-[#104edf] hover:text-[#104edf]"
            >
              <QrCode className="h-4 w-4" />
              {t.scanCounterQr}
            </Link>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#081d48] transition hover:-translate-y-0.5 hover:border-[#104edf] hover:text-[#104edf]"
            >
              <MapPin className="h-4 w-4" />
              {t.directions}
            </a>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#506080]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Form 20 / 21 Verified
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-[#104edf]" />
              UPPC Registered Pharmacist
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Zero E-Commerce · In-Store Only
            </span>
          </div>
        </div>
      </section>

      <main className="w-full flex-1 bg-[#f7f8fb] py-8 sm:py-10">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
          {/* 1. Store Overview & Live Compliance Dock */}
          <section
            id="overview"
            className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold ${
                    weekly.state === "compliant"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : weekly.state === "due_soon"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {weekly.state === "compliant" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ) : weekly.state === "due_soon" ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-rose-600" />
                  )}
                  {weekly.state === "compliant"
                    ? t.compliantLabel
                    : weekly.state === "due_soon"
                      ? t.dueSoonLabel
                      : t.overdueLabel}
                </span>

                <span className="text-[#506080]">
                  {t.lastStockSync}:{" "}
                  <strong className="font-semibold text-[#081d48]">
                    {formatIndianDateTime(store.lastStockSyncedAt)}
                  </strong>
                </span>
              </div>

              <div className="no-print flex items-center gap-3 text-xs">
                <span className="tabular-nums text-[#506080]">
                  {t.nextSyncDue}:{" "}
                  <strong className="text-[#081d48]">
                    {weekly.daysRemaining} {t.days}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf] sm:inline-flex"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {t.printSummary}
                </button>
              </div>
            </div>

            {/* 4-Metric Trust Dock Linking to Dedicated Pages */}
            <div className="grid grid-cols-2 gap-3 border-b border-slate-100 p-4 sm:p-6 lg:grid-cols-4">
              <Link
                href="/licenses"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatLicenses}
                </p>
                <p className="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {activeLicenseCount}/{licenses.length}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#104edf]">
                  View Licenses <ChevronRight className="h-3 w-3" />
                </p>
              </Link>

              <Link
                href="/pharmacists"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatPharmacists}
                </p>
                <p className="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {onDutyPharmacistCount}/{pharmacists.length}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#104edf]">
                  View Staff Roster <ChevronRight className="h-3 w-3" />
                </p>
              </Link>

              <Link
                href="/stock"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatMedicines}
                </p>
                <p className="tabular-nums mt-1.5 font-mono text-2xl font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {stockStats.inStock}/{stockStats.total}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#104edf]">
                  Browse Inventory <ChevronRight className="h-3 w-3" />
                </p>
              </Link>

              <Link
                href="/audit"
                className="group rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5 transition hover:border-[#104edf]/40 hover:bg-white"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                  {t.heroStatDistrict}
                </p>
                <p className="mt-1.5 truncate text-lg font-bold text-[#081d48] group-hover:text-[#104edf]">
                  {store.district}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#104edf]">
                  Compliance Report <ChevronRight className="h-3 w-3" />
                </p>
              </Link>
            </div>

            <WeeklyVerificationMeter weekly={weekly} />

            <dl className="grid divide-y divide-slate-100 text-xs sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.proprietor}
                </dt>
                <dd className="mt-1.5 text-sm font-bold text-[#081d48]">
                  {store.proprietorName}
                </dd>
                <dd className="mt-1 text-[#506080]">
                  {store.constitution}
                  {store.gstin ? ` · GSTIN ${store.gstin}` : ""}
                </dd>
              </div>

              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.openingHours}
                </dt>
                <dd className="mt-1.5 text-sm font-bold text-[#081d48]">
                  {store.openingHours}
                </dd>
                <dd className="mt-1 flex items-center gap-1 text-[#506080]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#104edf]" />
                  <span>
                    {store.city}, {store.pincode}
                  </span>
                </dd>
              </div>

              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.contact}
                </dt>
                <dd className="mt-1.5 text-sm font-bold text-[#081d48]">
                  <a
                    href={`tel:${store.phone.replace(/\s+/g, "")}`}
                    className="transition hover:text-[#104edf]"
                  >
                    {store.phone}
                  </a>
                </dd>
                {store.email && (
                  <dd className="mt-1 flex items-center gap-1 break-all text-[#506080]">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#104edf]" />
                    <span>{store.email}</span>
                  </dd>
                )}
              </div>

              <div className="p-4 sm:px-6 sm:py-5">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.fsdaDivision}
                </dt>
                <dd className="mt-1.5 font-semibold leading-relaxed text-[#081d48]">
                  {store.fsdaDivision}
                </dd>
              </div>
            </dl>
          </section>

          {/* 2. Clinical & Regulatory Guarantees (Horizontal Scroll Cards) */}
          <section className="space-y-3">
            <HorizontalScrollRow
              ariaLabel="Clinical and regulatory guarantees"
              fadeFrom="surface"
              className="-mx-4 px-4 sm:mx-0 sm:px-0"
            >
              {CLINICAL_GUARANTEES.map((g) => {
                const Icon = g.icon;
                return (
                  <div
                    key={g.title}
                    className="w-[min(76vw,275px)] shrink-0 snap-start rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)] transition hover:-translate-y-0.5 hover:border-[#104edf]/40 hover:shadow-md sm:w-[270px] lg:w-auto lg:flex-1"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="mt-3 text-sm font-bold text-[#081d48]">
                      {g.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#506080]">
                      {g.desc}
                    </p>
                  </div>
                );
              })}
            </HorizontalScrollRow>
          </section>

          {/* 3. Browse by Health Category (Horizontal Scroll Cards -> /stock?category=...) */}
          {categoryBreakdown.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#081d48]">
                    Browse by Therapeutic Category
                  </h2>
                  <p className="text-xs text-[#506080]">
                    Tap any category to filter live medicine inventory
                  </p>
                </div>
                <Link
                  href="/stock"
                  className="text-xs font-semibold text-[#104edf] hover:underline"
                >
                  All Categories →
                </Link>
              </div>

              <HorizontalScrollRow
                ariaLabel="Health categories"
                fadeFrom="surface"
                className="-mx-4 px-4 sm:mx-0 sm:px-0"
              >
                {categoryBreakdown.map((cat) => (
                  <Link
                    key={cat.name}
                    href={`/stock?category=${encodeURIComponent(cat.name)}`}
                    className="group flex w-[min(64vw,230px)] shrink-0 snap-start items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(8,29,72,0.04)] transition hover:-translate-y-0.5 hover:border-[#104edf]/50 hover:shadow-md sm:w-[235px]"
                  >
                    <TherapeuticCategoryIcon category={cat.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#081d48] group-hover:text-[#104edf]">
                        {cat.name}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[11px] font-medium text-[#506080]">
                        {cat.count} item{cat.count > 1 ? "s" : ""}
                      </p>
                    </div>
                  </Link>
                ))}
              </HorizontalScrollRow>
            </section>
          )}

          {/* 4. Registered Pharmacists Highlights -> /pharmacists (Horizontal Scroll) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#081d48]">
                    {t.pharmacistSectionTitle}
                  </h2>
                  <p className="text-xs text-[#506080]">
                    {t.pharmacistSectionSub}
                  </p>
                </div>
              </div>

              <Link
                href="/pharmacists"
                className="no-print inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#104edf] transition hover:border-[#104edf]"
              >
                Dedicated Pharmacists Page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="p-4 sm:p-6">
              <HorizontalScrollRow
                ariaLabel="Registered pharmacists"
                className="-mx-4 px-4 sm:mx-0 sm:px-0"
              >
                {pharmacists.map((ph) => (
                  <div
                    key={ph.id}
                    className="w-[min(84vw,340px)] shrink-0 snap-start sm:w-[360px] lg:w-[calc(50%-8px)]"
                  >
                    <PharmacistCard
                      ph={ph}
                      lang={lang}
                      copiedKey={copiedKey}
                      onCopy={copyText}
                    />
                  </div>
                ))}
              </HorizontalScrollRow>
            </div>
          </section>

          {/* 5. Statutory Drug Licenses Highlights -> /licenses (Horizontal Scroll) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#081d48]">
                    {t.licensesSectionTitle}
                  </h2>
                  <p className="text-xs text-[#506080]">
                    {t.licensesSectionSub}
                  </p>
                </div>
              </div>

              <Link
                href="/licenses"
                className="no-print inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-[#104edf] transition hover:border-[#104edf]"
              >
                Full Licenses &amp; Verification
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="p-4 sm:p-6">
              <HorizontalScrollRow
                ariaLabel="Statutory drug licenses"
                className="-mx-4 px-4 sm:mx-0 sm:px-0"
              >
                {licenses.map((lic) => (
                  <div
                    key={lic.id}
                    className="w-[min(84vw,350px)] shrink-0 snap-start sm:w-[380px] lg:w-[calc(50%-8px)]"
                  >
                    <LicenseCard
                      lic={lic}
                      lang={lang}
                      copiedKey={copiedKey}
                      onCopy={copyText}
                      onPreview={setPreviewDoc}
                    />
                  </div>
                ))}
              </HorizontalScrollRow>
            </div>
          </section>

          {/* 6. Live Medicine Stock Highlights -> /stock (Clean List View + WhatsApp Inquiry) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <Package className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-[#081d48]">
                      Live Medicine Stock Highlights
                    </h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                      Synced {weekly.daysSinceSync}d ago
                    </span>
                  </div>
                  <p className="text-xs text-[#506080]">
                    Tap any medicine for details &amp; WhatsApp enquiry — browse
                    all {medicines.length} items
                  </p>
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                <a
                  href="/api/public/stock-csv"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf]"
                >
                  <Download className="h-3.5 w-3.5 text-[#104edf]" />
                  {t.exportCsv}
                </a>
                <Link
                  href="/stock"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-4 text-xs font-semibold text-white hover:brightness-95"
                >
                  View Full Stock ({medicines.length})
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <ScheduleDistributionStrip
              medicines={medicines}
              licenses={licenses}
              activeSchedule={scheduleFilter}
              onSelectSchedule={setScheduleFilter}
            />

            {/* Clean Inline Search Bar Toolbar */}
            <div className="no-print flex flex-col gap-2.5 border-b border-slate-100 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="relative flex-1 sm:max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  placeholder={
                    lang === "hi"
                      ? "सूची में दवा, साल्ट या कंपनी खोजें..."
                      : "Search list by medicine, salt, or manufacturer..."
                  }
                  className="w-full rounded-full border border-slate-200/90 bg-[#f8faff] py-2 pl-10 pr-9 text-xs font-medium text-[#081d48] placeholder:text-slate-400 transition focus:border-[#104edf] focus:bg-white focus:outline-none sm:text-sm"
                />
                {stockSearch && (
                  <button
                    type="button"
                    onClick={() => setStockSearch("")}
                    aria-label="Clear list search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-[#081d48]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-[#506080] sm:justify-end">
                <span className="tabular-nums rounded-full border border-slate-200/80 bg-[#f8faff] px-3 py-1 font-semibold">
                  Showing{" "}
                  <strong className="text-[#081d48]">
                    {highlightedMedicines.length}
                  </strong>{" "}
                  of {medicines.length}
                </span>
                {(stockSearch || scheduleFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setStockSearch("");
                      setScheduleFilter("all");
                    }}
                    className="font-semibold text-[#104edf] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Desktop Premium Scrollable List Table */}
            <div className="hidden md:block">
              <div className="premium-scrollbar relative max-h-[420px] overflow-x-auto overflow-y-auto overscroll-contain">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-[#f8faff]/95 backdrop-blur-sm shadow-[0_1px_0_0_rgba(226,232,240,0.9)]">
                    <tr className="text-[11px] font-semibold uppercase tracking-wider text-[#506080]">
                      <th className="px-6 py-3.5">{t.brandName}</th>
                      <th className="px-4 py-3.5">{t.genericSalt}</th>
                      <th className="px-4 py-3.5">{t.schedule}</th>
                      <th className="px-4 py-3.5">{t.availability}</th>
                      {showPtrPtc && (
                        <>
                          <th className="px-4 py-3.5 text-right">{t.ptr}</th>
                          <th className="px-4 py-3.5 text-right">{t.ptc}</th>
                        </>
                      )}
                      <th className="px-6 py-3.5 text-right">{t.mrp}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {highlightedMedicines.length === 0 ? (
                      <tr>
                        <td
                          colSpan={showPtrPtc ? 7 : 5}
                          className="px-6 py-12 text-center"
                        >
                          <p className="text-sm font-medium text-[#506080]">
                            No medicines match{" "}
                            {stockSearch ? `"${stockSearch}"` : "this filter"}.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setStockSearch("");
                              setScheduleFilter("all");
                            }}
                            className="mt-2.5 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-[#104edf] hover:bg-blue-50"
                          >
                            {t.clearFilters}
                          </button>
                        </td>
                      </tr>
                    ) : (
                      highlightedMedicines.map((med) => {
                        const schOpt = getScheduleOption(med.scheduleType);
                        return (
                          <tr
                            key={med.id}
                            onClick={() => setSelectedMed(med)}
                            className="group cursor-pointer transition-colors hover:bg-[#f4f7ff]/85"
                          >
                            <td className="px-6 py-3.5">
                              <p className="font-semibold text-[#081d48] transition-colors group-hover:text-[#104edf]">
                                {med.brandName}
                              </p>
                              <p className="text-xs text-[#506080]">
                                {med.dosageForm} · {med.packSize}
                                {med.expiryMonth
                                  ? ` · Exp ${formatExpiryMonth(med.expiryMonth)}`
                                  : ""}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium text-[#081d48]">
                              {med.genericSalt}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#081d48]">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: schOpt.color }}
                                />
                                {med.scheduleType}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`tabular-nums inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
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
                                {med.stockStatus === "in_stock"
                                  ? `${t.inStock} · ${med.stockQty} ${med.stockUnit}`
                                  : med.stockStatus === "low_stock"
                                    ? `${t.lowStock} · ${med.stockQty} ${med.stockUnit}`
                                    : t.outOfStock}
                              </span>
                            </td>
                            {showPtrPtc && (
                              <>
                                <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs text-[#506080]">
                                  {formatINR(med.ptr)}
                                </td>
                                <td className="tabular-nums px-4 py-3.5 text-right font-mono text-xs font-semibold text-[#081d48]">
                                  {formatINR(med.ptc)}
                                </td>
                              </>
                            )}
                            <td className="tabular-nums px-6 py-3.5 text-right font-mono text-sm font-bold text-[#081d48]">
                              <span className="inline-flex items-center gap-1.5">
                                {formatINR(med.mrp)}
                                <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#104edf]" />
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Premium Scrollable List View */}
            <div className="premium-scrollbar max-h-[440px] divide-y divide-slate-100 overflow-y-auto overscroll-contain md:hidden">
              {highlightedMedicines.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-xs font-medium text-[#506080]">
                    No medicines match{" "}
                    {stockSearch ? `"${stockSearch}"` : "this filter"}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStockSearch("");
                      setScheduleFilter("all");
                    }}
                    className="mt-2.5 rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-[#104edf]"
                  >
                    {t.clearFilters}
                  </button>
                </div>
              ) : (
                highlightedMedicines.map((med) => {
                  const schOpt = getScheduleOption(med.scheduleType);
                  return (
                    <div
                      key={med.id}
                      onClick={() => setSelectedMed(med)}
                      className="cursor-pointer space-y-2 p-4 transition-colors active:bg-[#f4f7ff]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-bold text-[#081d48]">
                              {med.brandName}
                            </p>
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-[#f8faff] px-2 py-0.5 text-[10px] font-semibold text-[#081d48]">
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: schOpt.color }}
                              />
                              {med.scheduleType}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-[#506080]">
                            {med.genericSalt}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {med.manufacturer} · {med.packSize}
                            {med.expiryMonth
                              ? ` · Exp ${formatExpiryMonth(med.expiryMonth)}`
                              : ""}
                          </p>
                        </div>
                        <span className="tabular-nums shrink-0 rounded-lg bg-[#f4f7ff] px-2.5 py-1 font-mono text-sm font-bold text-[#081d48]">
                          {formatINR(med.mrp)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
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
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-400">
                          Tap for details
                          <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Subtle Scrollable Footer Strip */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#f8faff]/90 px-4 py-2.5 text-[11px] text-[#506080] sm:px-6">
              <span>
                Scroll list to inspect stock · Tap any row for batch details &amp; WhatsApp enquiry
              </span>
              <Link
                href="/stock"
                className="inline-flex items-center gap-1 font-semibold text-[#104edf] hover:underline"
              >
                Open Full Stock Page <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </section>

          {/* 7. How to Verify & Collect Medicines (3-Step Horizontal Scroll) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#081d48]">
                  How to Verify &amp; Collect Medicines
                </h2>
                <p className="text-xs text-[#506080]">
                  Three simple steps before visiting our licensed pharmacy
                  counter
                </p>
              </div>
            </div>

            <HorizontalScrollRow
              ariaLabel="Steps to verify and collect medicines"
              fadeFrom="surface"
              className="-mx-4 px-4 sm:mx-0 sm:px-0"
            >
              {[
                {
                  step: "01",
                  title: "Search Live Counter Stock",
                  desc: "Check real-time availability, batch expiry, schedule class, and MRP in our weekly-verified ledger.",
                  ctaLabel: "Search Medicines",
                  href: "/stock",
                },
                {
                  step: "02",
                  title: "Verify License & Pharmacist",
                  desc: "Inspect active Form 20/21 drug license copies and confirm our UPPC-registered duty pharmacist.",
                  ctaLabel: "View Licenses",
                  href: "/licenses",
                },
                {
                  step: "03",
                  title: "Collect at Store Counter",
                  desc: "Visit our premises with a valid prescription (where required for Schedule H/H1/X) for dispensing.",
                  ctaLabel: "Counter QR & Directions",
                  href: "/qr",
                },
              ].map((s) => (
                <Link
                  key={s.step}
                  href={s.href}
                  className="group flex w-[min(80vw,310px)] shrink-0 snap-start flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)] transition hover:-translate-y-0.5 hover:border-[#104edf]/50 hover:shadow-md sm:w-[300px] lg:w-auto lg:flex-1"
                >
                  <div>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#eef4ff] font-mono text-xs font-extrabold text-[#104edf] transition group-hover:bg-[#104edf] group-hover:text-white">
                      {s.step}
                    </span>
                    <h3 className="mt-3 text-sm font-bold text-[#081d48]">
                      {s.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#506080]">
                      {s.desc}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#104edf]">
                    {s.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))}
            </HorizontalScrollRow>
          </section>

          {/* 8. Recent Audit Log Preview -> /audit + FAQ */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)] lg:col-span-7">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                    <ClipboardList className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#081d48]">
                      {t.auditSectionTitle}
                    </h2>
                    <p className="text-[11px] text-[#506080]">
                      Latest compliance actions
                    </p>
                  </div>
                </div>
                <Link
                  href="/audit"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#104edf] hover:underline"
                >
                  Full Log <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <AuditTimelineList logs={auditLogs.slice(0, 4)} />
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)] lg:col-span-5">
              <div className="flex items-center gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <HelpCircle className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#081d48]">
                    Compliance &amp; Store FAQ
                  </h2>
                  <p className="text-[11px] text-[#506080]">
                    Common customer &amp; inspection questions
                  </p>
                </div>
              </div>
              <div className="divide-y divide-slate-100 px-5">
                {PORTAL_FAQS.map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={item.q} className="py-3.5">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-[#081d48]"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#104edf] transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs leading-relaxed text-[#506080]">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 9. Bottom Store Location & Interactive Map (Right Before Footer) */}
          <StoreLocationMapSection store={store} mapsUrl={mapsUrl} />
        </div>
      </main>

      <MedicineDetailModal
        med={selectedMed}
        showPtrPtc={showPtrPtc}
        lang={lang}
        copiedKey={copiedKey}
        inquiryUrl={
          selectedMed ? buildMedicineInquiryUrl(store, selectedMed) : undefined
        }
        storePhone={store.phone}
        onCopy={copyText}
        onClose={() => setSelectedMed(null)}
      />

      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        title={previewDoc?.formTitle ?? "Drug License"}
        subtitle={previewDoc?.formType}
        licenseNumber={previewDoc?.licenseNumber}
        holderName={previewDoc?.holderName}
        issuingAuthority={previewDoc?.issuingAuthority}
        issueDate={
          previewDoc ? formatIndianDate(previewDoc.issueDate) : undefined
        }
        expiryDate={
          previewDoc ? formatIndianDate(previewDoc.expiryDate) : undefined
        }
        statusLabel={previewMeta?.statusLabel}
        statusTone={previewMeta?.statusTone}
        notes={previewDoc?.notes ?? undefined}
        url={previewDoc?.documentUrl ?? ""}
        onClose={() => setPreviewDoc(null)}
      />
    </PublicShell>
  );
}
