"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Mail,
  Clock,
  Search,
  ChevronRight,
  ChevronDown,
  UserCheck,
  Package,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ThermometerSnowflake,
  BadgeCheck,
  FileCheck2,
  HelpCircle,
  MessageCircle,
  Megaphone,
  X,
} from "lucide-react";
import type {
  DrugLicense,
  Medicine,
  Pharmacist,
  Store,
} from "@/db/schema";
import {
  formatExpiryMonth,
  formatIndianDate,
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
import { ScheduleDistributionStrip } from "./PublicStorefrontGraphics";
import { PublicShell } from "./PublicShell";
import {
  LicenseCard,
  MedicineDetailModal,
  PharmacistCard,
} from "./PublicCards";
import { HorizontalScrollRow } from "./HorizontalScrollRow";
import { ScrollChainBox } from "./ScrollChainBox";
import { LazyMount } from "./LazyMount";
import { useToast } from "./ui/ToastProvider";

const DocumentPreviewModal = dynamic(
  () =>
    import("./DocumentPreviewModal").then((m) => m.DocumentPreviewModal),
  { ssr: false }
);

const StoreLocationMapSection = dynamic(
  () =>
    import("./StoreLocationMapSection").then((m) => m.StoreLocationMapSection),
  {
    loading: () => (
      <div className="skeleton-shimmer h-[460px] w-full rounded-2xl border border-slate-200/80" />
    ),
  }
);

const HOME_STOCK_LIMIT = 40;

interface PublicStorefrontProps {
  store: Store;
  licenses: DrugLicense[];
  pharmacists: Pharmacist[];
  medicines: Medicine[];
  initialBaseUrl?: string;
}

const CLINICAL_GUARANTEES = [
  {
    title: "100% Genuine Sourcing",
    tag: "Batch & GST Verified",
    desc: "Procured exclusively from authorized pharmaceutical distributors with verifiable batch and GST invoices.",
    image: "/images/guarantees/genuine-sourcing.jpg",
    icon: BadgeCheck,
    topAccent: "border-t-[#104edf]",
    badgeBg: "bg-[#104edf]",
  },
  {
    title: "2°C–8°C Cold-Chain",
    tag: "Monitored Cooling",
    desc: "Temperature-sensitive insulins and vaccines stored in calibrated medical refrigerators.",
    image: "/images/guarantees/cold-chain.jpg",
    icon: ThermometerSnowflake,
    topAccent: "border-t-[#0284c7]",
    badgeBg: "bg-[#0284c7]",
  },
  {
    title: "Pharmacist-Supervised",
    tag: "Section 42 Care",
    desc: "All Schedule H, H1 & X prescriptions verified and dispensed under an active UPPC pharmacist.",
    image: "/images/guarantees/pharmacist-care.jpg",
    icon: UserCheck,
    topAccent: "border-t-[#059669]",
    badgeBg: "bg-[#059669]",
  },
  {
    title: "Transparent Registry",
    tag: "Open Weekly Audit",
    desc: "Weekly stock updates, license scans, and registration numbers openly verifiable without login.",
    image: "/images/guarantees/transparent-registry.jpg",
    icon: FileCheck2,
    topAccent: "border-t-[#4f46e5]",
    badgeBg: "bg-[#4f46e5]",
  },
];

const PORTAL_FAQS = [
  {
    q: "How can I verify Form 20 & Form 21 drug licenses?",
    a: "Every active Form 20 and Form 21 license, issuing authority, validity dates, and uploaded PDF/scan copy is available openly on the Drug Licenses page.",
  },
  {
    q: "Are online orders or home delivery processed on this portal?",
    a: "No. Pursuant to UP FSDA Circular FSDA/OC/2026-27/3208, this is strictly a regulatory transparency and live stock verification portal with zero e-commerce.",
  },
  {
    q: "How frequently is the medicine stock updated?",
    a: "The stock register is verified and updated at least once every 7 days by the store administrator.",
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
  const [listScrollState, setListScrollState] = useState({
    atEnd: false,
    hasOverflow: false,
  });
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

  const visibleMedicines = useMemo(
    () => highlightedMedicines.slice(0, HOME_STOCK_LIMIT),
    [highlightedMedicines]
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
        <div className="border-b border-amber-200/80 bg-gradient-to-r from-amber-50 via-orange-50/70 to-amber-50 px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2 text-center text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-white px-2.5 py-0.5 font-bold uppercase tracking-wider text-[10px] text-amber-800 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-wa-beacon" />
              <Megaphone className="h-3 w-3 text-amber-600" />
              {lang === "hi" ? "महत्वपूर्ण सूचना" : "Important Notice"}
            </span>
            <span className="font-semibold text-amber-950">
              {store.emergencyNotice.trim()}
            </span>
          </div>
        </div>
      )}

      {/* Storefront Banner + Curved White Arch (Preserved Hero) */}
      <div className="relative w-full overflow-hidden bg-[#dce8ff]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={store.heroImageUrl?.trim() || "default-hero"}
          src={store.heroImageUrl?.trim() || "/images/pharmacy-storefront.svg"}
          alt={`${store.storeName} storefront`}
          fetchPriority="high"
          decoding="async"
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
      <section className="hero-clinical-texture relative overflow-hidden border-b border-slate-200/60 px-4 pb-12 pt-8 text-center sm:px-6 sm:pb-16 sm:pt-12">
        <div
          aria-hidden="true"
          className="hero-grid-pattern pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="animate-float-soft pointer-events-none absolute left-1/2 top-4 h-64 w-64 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(16,78,223,0.1)_0%,transparent_70%)] sm:h-88 sm:w-88"
        />
        <div className="relative mx-auto max-w-4xl">
          <div className="animate-enter inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-[#eef4ff] px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#104edf]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {store.storeType === "hospital"
                ? t.hospitalStoreBadge
                : t.retailStoreBadge}
            </span>
          </div>

          <h1 className="animate-enter-1 mt-4 text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-[#081d48] sm:text-6xl lg:text-[64px]">
            <span>
              {store.heroTitle?.trim() ? store.heroTitle.trim() : t.heroLine1}
            </span>
            <em className="relative mx-auto block w-fit not-italic text-[#104edf]">
              {store.heroHighlight?.trim()
                ? store.heroHighlight.trim()
                : t.heroLine2}
              <span
                aria-hidden="true"
                className="mx-auto mt-1.5 block h-1 w-2/3 rounded-full bg-gradient-to-r from-[#104edf]/25 via-[#104edf] to-[#104edf]/25"
              />
            </em>
          </h1>

          <p className="animate-enter-2 mx-auto mt-4 max-w-xl text-sm font-medium text-[#506080] sm:text-base">
            <strong className="font-bold text-[#081d48]">
              {lang === "hi" && store.storeNameHi
                ? store.storeNameHi
                : store.storeName}
            </strong>
            <span className="mx-2 text-slate-300">·</span>
            <span>
              {lang === "hi"
                ? "यूपी एफएसडीए सत्यापित फार्मेसी"
                : "UP FSDA Verified Counter"}
            </span>
          </p>

          {/* Direct Stock Search Bar -> /stock?q=... */}
          <form
            onSubmit={handleHeroSearchSubmit}
            className="no-print animate-enter-3 mx-auto mt-6 flex max-w-xl items-center gap-2 rounded-full border border-slate-200/90 bg-[#f8faff] p-1.5 shadow-xs transition focus-within:border-[#104edf] focus-within:bg-white focus-within:shadow-sm"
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
              className="btn-press shrink-0 rounded-full bg-[#104edf] px-5 py-2 text-xs font-semibold text-white hover:brightness-95 sm:text-sm"
            >
              {lang === "hi" ? "स्टॉक देखें" : "Check Stock"}
            </button>
          </form>

          {/* Rounded Pill Hero CTAs */}
          <div className="no-print animate-enter-4 mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <Link
              href="/stock"
              className="btn-press inline-flex items-center gap-2 rounded-full bg-[#104edf] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:shadow-md hover:brightness-95 sm:py-3"
            >
              <Package className="h-4 w-4" />
              {t.medicineStockBtn} ({medicines.length})
            </Link>

            <Link
              href="/licenses"
              className="btn-press inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#104edf] bg-white px-6 py-2.5 text-sm font-semibold text-[#104edf] hover:bg-blue-50/60 hover:shadow-xs sm:py-3"
            >
              <ShieldCheck className="h-4 w-4" />
              {t.drugLicenceBtn}
            </Link>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-press inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#081d48] hover:border-[#104edf] hover:text-[#104edf] sm:py-3"
            >
              <MapPin className="h-4 w-4" />
              {t.directions}
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-[#506080]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Form 20 / 21 Verified
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-[#104edf]" />
              UPPC Registered Pharmacist
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              In-Store Counter
            </span>
          </div>
        </div>
      </section>

      <main className="w-full flex-1 bg-[#f7f8fb] py-8 sm:py-12">
        <div className="mx-auto max-w-6xl space-y-9 px-4 sm:space-y-11 sm:px-6 lg:space-y-12">
          {/* 1. Store Key Information Highlight Card */}
          <section
            id="overview"
            className="animate-enter-1 overflow-hidden rounded-2xl border border-slate-200/90 border-t-[3px] border-t-[#104edf] bg-white shadow-[0_2px_10px_rgba(8,29,72,0.04)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 bg-[#f8faff] px-5 py-3.5 sm:px-6">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#104edf] text-white">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#081d48] sm:text-[13px]">
                  {lang === "hi"
                    ? "महत्वपूर्ण स्टोर एवं लाइसेंस जानकारी"
                    : "Important Store & Licensing Information"}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                  <span className="relative flex h-2 w-2 items-center justify-center">
                    <span className="animate-wa-beacon absolute h-full w-full rounded-full bg-emerald-500" />
                    <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  </span>
                  {lang === "hi" ? "काउंटर खुला है" : "Counter Active"}
                </span>
                <span className="hidden rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono font-semibold text-[#506080] sm:inline">
                  {store.fsdaCircularRef}
                </span>
              </div>
            </div>

            <dl className="grid divide-y divide-slate-100 text-xs sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="flex items-start gap-3 p-4 transition-colors hover:bg-[#fafcff] sm:px-6 sm:py-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <BadgeCheck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.proprietor}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#081d48]">
                    {store.proprietorName}
                  </dd>
                  <dd className="mt-0.5 text-[11px] font-medium text-[#506080]">
                    {store.constitution}
                    {store.gstin
                      ? ` · ${store.gstin.includes(":") ? store.gstin : `GSTIN ${store.gstin}`}`
                      : ""}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 transition-colors hover:bg-[#fafcff] sm:px-6 sm:py-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.openingHours}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#081d48]">
                    {store.openingHours}
                  </dd>
                  <dd className="mt-0.5 text-[11px] font-medium text-[#506080]">
                    {store.city}, {store.district} – {store.pincode}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 transition-colors hover:bg-[#fafcff] sm:px-6 sm:py-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.contact}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#081d48]">
                    <a
                      href={`tel:${store.phone.replace(/\s+/g, "")}`}
                      className="transition hover:text-[#104edf]"
                    >
                      {store.phone}
                    </a>
                  </dd>
                  {store.email && (
                    <dd className="mt-0.5 flex items-center gap-1 break-all text-[11px] text-[#506080]">
                      <Mail className="h-3 w-3 shrink-0 text-[#104edf]" />
                      <span>{store.email}</span>
                    </dd>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 transition-colors hover:bg-[#fafcff] sm:px-6 sm:py-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.fsdaDivision}
                  </dt>
                  <dd className="mt-1 text-xs font-semibold leading-relaxed text-[#081d48]">
                    {store.fsdaDivision}
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          {/* 2. Statutory Drug Licenses Showcase -> Distinct Royal-Blue Tinted Surface */}
          <section className="animate-enter-2 rounded-3xl border border-blue-200/80 bg-gradient-to-br from-[#eaf1ff] via-[#f5f8ff] to-[#eef4ff] p-5 shadow-[0_2px_14px_rgba(16,78,223,0.06)] sm:p-7">
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#104edf] text-white shadow-sm">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#104edf]">
                    Statutory Compliance · Forms 20 &amp; 21
                  </span>
                  <h2 className="mt-0.5 text-lg font-extrabold text-[#081d48]">
                    {t.licensesSectionTitle}
                  </h2>
                  <p className="text-xs text-[#506080]">
                    {t.licensesSectionSub}
                  </p>
                </div>
              </div>

              <Link
                href="/licenses"
                className="no-print btn-press inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#104edf] shadow-xs ring-1 ring-blue-200/90 transition hover:bg-[#104edf] hover:text-white"
              >
                Full Licenses &amp; Verification
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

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
          </section>

          {/* 3. Clinical & Regulatory Guarantees (High-Contrast Framed Horizontal Scroll Cards) */}
          <section className="animate-enter-3 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
              <div>
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#104edf]">
                  Pharmacy Quality Standards
                </span>
                <h2 className="mt-0.5 text-lg font-extrabold text-[#081d48]">
                  Genuine Medicines &amp; Clinical Handling
                </h2>
              </div>
              <p className="text-xs text-[#506080]">
                Verified sourcing, cold-chain storage &amp; UPPC dispensing
              </p>
            </div>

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
                    className={`group w-[min(78vw,285px)] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200/90 border-t-[3px] ${g.topAccent} bg-white shadow-[0_6px_20px_rgba(8,29,72,0.06)] transition duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_14px_32px_rgba(8,29,72,0.12)] sm:w-[270px] lg:w-auto lg:flex-1`}
                  >
                    <div className="relative h-44 w-full overflow-hidden border-b border-slate-200/80 bg-[#081d48]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={g.image}
                        alt={g.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover contrast-[1.06] saturate-[1.08] transition-transform duration-500 group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081d48]/75 via-transparent to-transparent"
                      />
                      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${g.badgeBg} text-white shadow-md ring-2 ring-white/90`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="rounded-full border border-white/25 bg-[#081d48]/70 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white backdrop-blur-xs">
                          {g.tag}
                        </span>
                      </div>
                    </div>
                    <div className="p-4 sm:p-5">
                      <h3 className="text-sm font-extrabold text-[#081d48]">
                        {g.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#506080]">
                        {g.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </HorizontalScrollRow>
          </section>

          {/* 4. Registered Pharmacists Showcase -> Distinct Clinical-Emerald Tinted Surface */}
          <section className="animate-enter-4 rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-[#ecfdf5] via-[#f7fefb] to-[#f0fdf7] p-5 shadow-[0_2px_14px_rgba(5,150,105,0.05)] sm:p-7">
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-700">
                    Section 42 Supervision · UPPC Roster
                  </span>
                  <h2 className="mt-0.5 text-lg font-extrabold text-[#081d48]">
                    {t.pharmacistSectionTitle}
                  </h2>
                  <p className="text-xs text-[#506080]">
                    {t.pharmacistSectionSub}
                  </p>
                </div>
              </div>

              <Link
                href="/pharmacists"
                className="no-print btn-press inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-emerald-700 shadow-xs ring-1 ring-emerald-200/90 transition hover:bg-emerald-600 hover:text-white"
              >
                Dedicated Pharmacists Page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <HorizontalScrollRow
              ariaLabel="Registered pharmacists"
              className="-mx-4 px-4 sm:mx-0 sm:px-0"
            >
              {pharmacists.map((ph) => (
                <div
                  key={ph.id}
                  className={
                    pharmacists.length === 1
                      ? "w-full max-w-2xl shrink-0 snap-start"
                      : "w-[min(86vw,350px)] shrink-0 snap-start sm:w-[390px] lg:w-[calc(50%-8px)]"
                  }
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
                <Link
                  href="/stock"
                  className="btn-press inline-flex h-9 items-center gap-1.5 rounded-full bg-[#104edf] px-4 text-xs font-semibold text-white hover:brightness-95"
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
                    {visibleMedicines.length}
                  </strong>
                  {highlightedMedicines.length > HOME_STOCK_LIMIT
                    ? ` of ${highlightedMedicines.length} matches`
                    : ` of ${medicines.length}`}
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
              <ScrollChainBox
                className="relative max-h-[400px] overflow-x-auto overflow-y-auto"
                onReachEndChange={(atEnd, hasOverflow) =>
                  setListScrollState({ atEnd, hasOverflow })
                }
              >
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-[#f8faff] shadow-[0_1px_0_0_rgba(226,232,240,0.9)]">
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
                    {visibleMedicines.length === 0 ? (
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
                      visibleMedicines.map((med) => {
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
              </ScrollChainBox>
            </div>

            {/* Mobile Premium Scrollable List View */}
            <ScrollChainBox
              wrapperClassName="md:hidden"
              className="max-h-[410px] divide-y divide-slate-100 overflow-y-auto"
              onReachEndChange={(atEnd, hasOverflow) =>
                setListScrollState({ atEnd, hasOverflow })
              }
            >
              {visibleMedicines.length === 0 ? (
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
                visibleMedicines.map((med) => {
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
            </ScrollChainBox>

            {/* Subtle Scrollable Footer Strip */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#f8faff]/90 px-4 py-2.5 text-[11px] text-[#506080] sm:px-6">
              <span>
                {listScrollState.hasOverflow && listScrollState.atEnd
                  ? "Reached end of medicine list · Keep scrolling for page ↓"
                  : "Scroll list to inspect stock · Tap any row for batch details & WhatsApp enquiry"}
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
                  ctaLabel: "Store Address & Map",
                  href: "#location-map",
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

          {/* 8. Compliance & Store FAQ */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex items-center gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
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
            <div className="divide-y divide-slate-100 px-5 sm:px-6">
              {PORTAL_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-[#081d48] sm:text-sm"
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

          {/* 9. Bottom Store Location & Interactive Map (Lazy-loaded near viewport) */}
          <LazyMount
            minHeight={460}
            fallback={
              <div
                id="location-map"
                className="skeleton-shimmer h-[460px] w-full rounded-2xl border border-slate-200/80"
              />
            }
          >
            <StoreLocationMapSection store={store} mapsUrl={mapsUrl} />
          </LazyMount>
        </div>
      </main>

      {selectedMed && (
        <MedicineDetailModal
          med={selectedMed}
          showPtrPtc={showPtrPtc}
          lang={lang}
          copiedKey={copiedKey}
          inquiryUrl={buildMedicineInquiryUrl(store, selectedMed)}
          storePhone={store.phone}
          onCopy={copyText}
          onClose={() => setSelectedMed(null)}
        />
      )}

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
