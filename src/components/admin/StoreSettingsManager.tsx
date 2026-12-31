"use client";

import { useEffect, useState } from "react";
import {
  Save,
  Loader2,
  CheckCircle2,
  KeyRound,
  Upload,
  RotateCcw,
  Image as ImageIcon,
  Store as StoreIcon,
  MapPin,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import type { Store } from "@/db/schema";
import type { AdminSessionPayload } from "@/lib/auth";
import { useToast } from "@/components/ui/ToastProvider";
import { StoreBrandLogo } from "@/components/StoreBrandLogo";

interface StoreSettingsManagerProps {
  store: Store;
  admin: AdminSessionPayload;
  onRefresh: () => void;
  onAdminUpdated?: (nextAdmin: AdminSessionPayload) => void;
}

function getPasswordStrength(pw: string): {
  label: string;
  pct: number;
  color: string;
} {
  if (!pw) return { label: "", pct: 0, color: "bg-slate-200" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 2) return { label: "Weak", pct: 33, color: "bg-rose-500" };
  if (score <= 3) return { label: "Good", pct: 66, color: "bg-amber-500" };
  return { label: "Strong", pct: 100, color: "bg-emerald-600" };
}

function buildFormFromStore(store: Store) {
  return {
    storeName: store.storeName,
    storeNameHi: store.storeNameHi ?? "",
    proprietorName: store.proprietorName,
    constitution: store.constitution,
    storeType: store.storeType,
    showWholesalePricing: store.showWholesalePricing,
    addressLine1: store.addressLine1,
    addressLine2: store.addressLine2 ?? "",
    city: store.city,
    district: store.district,
    state: store.state,
    pincode: store.pincode,
    phone: store.phone,
    whatsappNumber: store.whatsappNumber ?? "",
    email: store.email ?? "",
    openingHours: store.openingHours,
    fsdaCircularRef: store.fsdaCircularRef,
    fsdaDivision: store.fsdaDivision,
    gstin: store.gstin ?? "",
    publicBaseUrl: store.publicBaseUrl ?? "",
    logoUrl: store.logoUrl ?? "",
    heroImageUrl: store.heroImageUrl ?? "",
    heroTitle: store.heroTitle ?? "",
    heroHighlight: store.heroHighlight ?? "",
    aboutText: store.aboutText ?? "",
    mapDirectionsUrl: store.mapDirectionsUrl ?? "",
    emergencyNotice: store.emergencyNotice ?? "",
  };
}

export function StoreSettingsManager({
  store,
  admin,
  onRefresh,
  onAdminUpdated,
}: StoreSettingsManagerProps) {
  const toast = useToast();
  const [form, setForm] = useState(() => buildFormFromStore(store));
  const [saving, setSaving] = useState(false);
  const [heroSectionSaving, setHeroSectionSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroDragging, setHeroDragging] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [adminName, setAdminName] = useState(admin.name);
  const [adminEmail, setAdminEmail] = useState(admin.email);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  useEffect(() => {
    setForm(buildFormFromStore(store));
  }, [store]);

  useEffect(() => {
    setAdminName(admin.name);
    setAdminEmail(admin.email);
  }, [admin.name, admin.email]);

  const strength = getPasswordStrength(newPassword);

  async function handleSaveStore(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to update store.");
        toast.error(data.error || "Failed to update store.");
      } else {
        setMsg("All store details, address, hero content & settings published!");
        toast.success("Store profile & settings saved!");
        onRefresh();
      }
    } catch {
      setErr("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function persistLogoUrl(nextUrl: string, successText: string) {
    const res = await fetch("/api/admin/store", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logoUrl: nextUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to update store logo.");
    }
    setForm((prev) => ({ ...prev, logoUrl: nextUrl }));
    toast.success(successText);
    onRefresh();
  }

  async function uploadLogoFile(file: File) {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type)) {
      toast.error("Please select a JPEG, PNG, or WebP logo image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo image must be 5 MB or smaller.");
      return;
    }

    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploadRes = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || "Failed to upload store logo.");
      }
      await persistLogoUrl(uploadData.url, "Store logo uploaded and published!");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to upload store logo."
      );
    } finally {
      setLogoUploading(false);
    }
  }

  async function handleLogoInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    await uploadLogoFile(file);
    input.value = "";
  }

  async function handleResetLogo() {
    setLogoUploading(true);
    try {
      await persistLogoUrl("", "Store logo reset to default medical icon.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to reset store logo."
      );
    } finally {
      setLogoUploading(false);
    }
  }

  async function handleSaveHeroSection() {
    setHeroSectionSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logoUrl: form.logoUrl,
          heroImageUrl: form.heroImageUrl,
          heroTitle: form.heroTitle,
          heroHighlight: form.heroHighlight,
          aboutText: form.aboutText,
          emergencyNotice: form.emergencyNotice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to save hero & logo settings.");
        toast.error(data.error || "Failed to save hero & logo settings.");
      } else {
        setMsg("Logo, hero banner, and headline updated on public site!");
        toast.success("Hero headline & logo saved!");
        onRefresh();
      }
    } catch {
      setErr("Network error while saving hero & logo settings.");
    } finally {
      setHeroSectionSaving(false);
    }
  }

  async function persistHeroImageUrl(nextUrl: string, successText: string) {
    const res = await fetch("/api/admin/store", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ heroImageUrl: nextUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to update hero banner.");
    }
    setForm((prev) => ({ ...prev, heroImageUrl: nextUrl }));
    toast.success(successText);
    onRefresh();
  }

  async function uploadHeroFile(file: File) {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type)) {
      toast.error("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Hero image must be 5 MB or smaller.");
      return;
    }

    setHeroUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploadRes = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || "Failed to upload hero image.");
      }
      await persistHeroImageUrl(
        uploadData.url,
        "Hero banner image uploaded and published!"
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to upload hero image."
      );
    } finally {
      setHeroUploading(false);
    }
  }

  async function handleHeroInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    await uploadHeroFile(file);
    input.value = "";
  }

  async function handleHeroDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setHeroDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await uploadHeroFile(file);
  }

  async function handleResetHero() {
    setHeroUploading(true);
    try {
      await persistHeroImageUrl(
        "",
        "Hero banner reset to default illustration."
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to reset hero banner."
      );
    } finally {
      setHeroUploading(false);
    }
  }

  async function handleUpdateAdminProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: adminName, email: adminEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileErr(data.error || "Failed to update admin profile.");
        toast.error(data.error || "Failed to update admin profile.");
      } else {
        setProfileMsg("Admin name & login email updated.");
        toast.success("Admin profile updated!");
        if (data.admin) onAdminUpdated?.(data.admin);
        onRefresh();
      }
    } catch {
      setProfileErr("Network error updating admin profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);

    if (newPassword !== confirmPassword) {
      setPwErr("New password and confirmation do not match.");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwErr(data.error || "Failed to update password.");
        toast.error(data.error || "Failed to update password.");
      } else {
        setPwMsg(
          data.message ||
            "Admin password updated and other active sessions signed out."
        );
        toast.success("Admin password updated!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPwErr("Network error.");
    } finally {
      setPwSaving(false);
    }
  }

  const activeHeroPreview =
    form.heroImageUrl.trim() || "/images/pharmacy-storefront.svg";
  const isCustomHero =
    Boolean(form.heroImageUrl.trim()) &&
    form.heroImageUrl.trim() !== "/images/pharmacy-storefront.svg";

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveStore} className="space-y-6">
        {/* Sticky Save Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div>
            <h2 className="text-base font-extrabold text-[#081d48]">
              Store Profile, Hero Studio &amp; Compliance Settings
            </h2>
            <p className="text-xs text-[#506080]">
              Edit your shop name, proprietor, full address, Google Maps pin,
              hero photo, headline, and contact details live.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-95 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save All Store Changes
          </button>
        </div>

        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
            {err}
          </div>
        )}
        {msg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {msg}
          </div>
        )}

        {/* Section 1: Brand Logo, Hero Banner & Headline Studio */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#081d48]">
                <ImageIcon className="h-4 w-4 text-[#104edf]" />
                1. Brand Logo, Hero Banner &amp; Headline Studio
              </h3>
              <p className="text-xs text-[#506080]">
                Upload your pharmacy logo, customize the hero photo, and edit
                the headline or announcement banner.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={heroSectionSaving}
                onClick={handleSaveHeroSection}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {heroSectionSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Hero &amp; Logo
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95">
                {heroUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {heroUploading ? "Uploading..." : "Upload Hero Image"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={heroUploading}
                  onChange={handleHeroInputChange}
                  className="hidden"
                />
              </label>

              {isCustomHero && (
                <button
                  type="button"
                  disabled={heroUploading}
                  onClick={handleResetHero}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#081d48] hover:bg-slate-50 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Default
                </button>
              )}
            </div>
          </div>

          {/* Brand Logo Upload & Header Preview */}
          <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#f8faff] p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <StoreBrandLogo
                logoUrl={form.logoUrl}
                storeName={form.storeName}
                sizeClass="h-12 w-12"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#081d48]">
                  Store Header &amp; Footer Logo
                </p>
                <p className="truncate text-[11px] text-[#506080]">
                  {form.logoUrl.trim()
                    ? `Custom logo active beside "${form.storeName}"`
                    : "Using default medical cross mark (upload PNG, JPG, or WebP)"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#104edf] transition hover:bg-[#104edf] hover:text-white">
                {logoUploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {logoUploading ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={logoUploading}
                  onChange={handleLogoInputChange}
                  className="hidden"
                />
              </label>

              {form.logoUrl.trim() && (
                <button
                  type="button"
                  disabled={logoUploading}
                  onClick={handleResetLogo}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#081d48] hover:bg-slate-50 disabled:opacity-60"
                >
                  <RotateCcw className="h-3 w-3" />
                  Use Default Icon
                </button>
              )}
            </div>
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-xs font-semibold text-[#081d48]">
              Logo Image URL (auto-filled on upload, or paste SVG/PNG/WebP URL)
            </label>
            <input
              value={form.logoUrl}
              onChange={(e) =>
                setForm({ ...form, logoUrl: e.target.value })
              }
              placeholder="Leave blank for default medical cross icon"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-[#081d48] focus:border-[#104edf] focus:outline-none"
            />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setHeroDragging(true);
            }}
            onDragLeave={() => setHeroDragging(false)}
            onDrop={handleHeroDrop}
            className={`mt-4 overflow-hidden rounded-2xl border-2 transition ${
              heroDragging
                ? "border-dashed border-[#104edf] bg-[#eef4ff]"
                : "border-slate-200 bg-[#dce8ff]"
            }`}
          >
            <div className="relative w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={activeHeroPreview}
                src={activeHeroPreview}
                alt="Storefront hero banner preview"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = "1";
                    img.src = "/images/pharmacy-storefront.svg";
                  }
                }}
                className="block h-40 w-full object-cover object-center sm:h-52"
              />
              <svg
                viewBox="0 0 1000 50"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-px left-0 h-5 w-full sm:h-7"
              >
                <path fill="#ffffff" d="M0 0Q500 96 1000 0V50H0Z" />
              </svg>
            </div>
            <div className="bg-white px-4 pb-4 pt-2 text-center">
              <p className="text-lg font-extrabold leading-tight text-[#081d48] sm:text-xl">
                {form.heroTitle.trim() || "Your Neighbourhood"}{" "}
                <span className="text-[#104edf]">
                  {form.heroHighlight.trim() || "pharmacy"}
                </span>
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#506080]">
                {form.storeName} · Drop an image above to replace instantly
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Hero Image URL (auto-filled on upload, or paste custom URL)
              </label>
              <input
                value={form.heroImageUrl}
                onChange={(e) =>
                  setForm({ ...form, heroImageUrl: e.target.value })
                }
                placeholder="/images/pharmacy-storefront.svg"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-[#081d48] focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Hero Headline Line 1 (Optional Override)
              </label>
              <input
                value={form.heroTitle}
                onChange={(e) =>
                  setForm({ ...form, heroTitle: e.target.value })
                }
                placeholder="Default: Your Neighbourhood"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Hero Highlight Word Line 2 (Optional Override)
              </label>
              <input
                value={form.heroHighlight}
                onChange={(e) =>
                  setForm({ ...form, heroHighlight: e.target.value })
                }
                placeholder="Default: pharmacy"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Store Tagline / About Pharmacy
              </label>
              <textarea
                rows={2}
                value={form.aboutText}
                onChange={(e) =>
                  setForm({ ...form, aboutText: e.target.value })
                }
                placeholder="e.g. Licensed UP FSDA retail pharmacy committed to authentic medicines and transparent stock."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Store Announcement / Holiday Notice (Optional — shown as top alert when filled)
              </label>
              <input
                value={form.emergencyNotice}
                onChange={(e) =>
                  setForm({ ...form, emergencyNotice: e.target.value })
                }
                placeholder="e.g. Open 24 Hours for Emergency Counter Pickup · Cold-chain Insulin available"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Shop Identity & Proprietor */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#081d48]">
            <StoreIcon className="h-4 w-4 text-[#104edf]" />
            2. Shop Name, Owner &amp; License Classification
          </h3>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Shop / Trade Name (English) *
              </label>
              <input
                required
                value={form.storeName}
                onChange={(e) =>
                  setForm({ ...form, storeName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Shop Name in Hindi (Optional)
              </label>
              <input
                value={form.storeNameHi}
                onChange={(e) =>
                  setForm({ ...form, storeNameHi: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Proprietor / License Holder Name *
              </label>
              <input
                required
                value={form.proprietorName}
                onChange={(e) =>
                  setForm({ ...form, proprietorName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Constitution
              </label>
              <select
                value={form.constitution}
                onChange={(e) =>
                  setForm({ ...form, constitution: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              >
                <option value="Sole Proprietorship">Sole Proprietorship</option>
                <option value="Partnership">Partnership</option>
                <option value="Private Limited">Private Limited</option>
                <option value="LLP">LLP</option>
                <option value="Hospital / Trust">Hospital / Trust</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Store Type (FSDA Category)
              </label>
              <select
                value={form.storeType}
                onChange={(e) =>
                  setForm({ ...form, storeType: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              >
                <option value="retail">Retail Medical Store</option>
                <option value="hospital">
                  Hospital / In-Patient Pharmacy (Shows PTR &amp; PTC)
                </option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                GSTIN (Optional)
              </label>
              <input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                placeholder="09AABCS1429B1Z7"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#f8faff] px-3.5 py-2.5 text-xs font-medium text-[#081d48]">
                <input
                  type="checkbox"
                  checked={form.showWholesalePricing}
                  onChange={(e) =>
                    setForm({ ...form, showWholesalePricing: e.target.checked })
                  }
                />
                Also display PTR &amp; PTC wholesale pricing columns on the public
                retail stock register
              </label>
            </div>
          </div>
        </section>

        {/* Section 3: Premises Address, Map Pin & Contact */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#081d48]">
            <MapPin className="h-4 w-4 text-[#104edf]" />
            3. Premises Address, Google Map Pin &amp; Contact Details
          </h3>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Address Line 1 *
              </label>
              <input
                required
                value={form.addressLine1}
                onChange={(e) =>
                  setForm({ ...form, addressLine1: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Address Line 2 / Landmark
              </label>
              <input
                value={form.addressLine2}
                onChange={(e) =>
                  setForm({ ...form, addressLine2: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                City *
              </label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                  District *
                </label>
                <input
                  required
                  value={form.district}
                  onChange={(e) =>
                    setForm({ ...form, district: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                  State *
                </label>
                <input
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                  PIN Code *
                </label>
                <input
                  required
                  value={form.pincode}
                  onChange={(e) =>
                    setForm({ ...form, pincode: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-[#104edf] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Phone Helpline *
              </label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                WhatsApp Number (for Medicine Enquire)
              </label>
              <input
                value={form.whatsappNumber}
                onChange={(e) =>
                  setForm({ ...form, whatsappNumber: e.target.value })
                }
                placeholder="+91 98390 44210"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#506080]">
                Medicine WhatsApp Enquire buttons message this number (uses Phone Helpline if left blank).
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Compliance Email (Optional)
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Opening Hours
              </label>
              <input
                value={form.openingHours}
                onChange={(e) =>
                  setForm({ ...form, openingHours: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Exact Google Maps Pin / Directions URL (Optional Override)
              </label>
              <input
                value={form.mapDirectionsUrl}
                onChange={(e) =>
                  setForm({ ...form, mapDirectionsUrl: e.target.value })
                }
                placeholder="e.g. https://maps.app.goo.gl/... (leave blank to auto-locate from store address)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs focus:border-[#104edf] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 4: UP FSDA Jurisdiction & Domain QR */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#081d48]">
              <ShieldCheck className="h-4 w-4 text-[#104edf]" />
              4. FSDA Circular Reference &amp; Domain QR Setting
            </h3>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-1.5 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save All Store Changes
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                FSDA Circular Reference
              </label>
              <input
                value={form.fsdaCircularRef}
                onChange={(e) =>
                  setForm({ ...form, fsdaCircularRef: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Jurisdiction / FSDA Division
              </label>
              <input
                value={form.fsdaDivision}
                onChange={(e) =>
                  setForm({ ...form, fsdaDivision: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#081d48]">
                Public Portal Base Domain (Optional Override for Counter QR)
              </label>
              <input
                value={form.publicBaseUrl}
                onChange={(e) =>
                  setForm({ ...form, publicBaseUrl: e.target.value })
                }
                placeholder="Leave blank to auto-detect live domain (recommended)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs focus:border-[#104edf] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#506080]">
                When blank, QR codes automatically update whenever your site
                domain changes.
              </p>
            </div>
          </div>
        </section>
      </form>

      {/* Section 5: Admin Account Profile (Name & Email) */}
      <form
        onSubmit={handleUpdateAdminProfile}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
      >
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#081d48]">
          <UserCog className="h-4 w-4 text-[#104edf]" />
          5. Admin Account Name &amp; Email
        </h3>
        {profileErr && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {profileErr}
          </div>
        )}
        {profileMsg && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            {profileMsg}
          </div>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <input
            type="text"
            required
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            placeholder="Admin Display Name"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
          />
          <input
            type="email"
            required
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="Admin Login Email"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
          />
          <button
            type="submit"
            disabled={profileSaving}
            className="h-[38px] rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            {profileSaving ? "Saving..." : "Update Admin Profile"}
          </button>
        </div>
      </form>

      {/* Section 6: Change Admin Password */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
      >
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#081d48]">
          <KeyRound className="h-4 w-4 text-[#104edf]" />
          6. Admin Security &amp; Password
        </h3>
        <p className="mt-1 text-xs text-[#506080]">
          Minimum 10 characters with uppercase, lowercase, number, and symbol.
          Changing password immediately signs out all other devices.
        </p>
        {pwErr && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {pwErr}
          </div>
        )}
        {pwMsg && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            {pwMsg}
          </div>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Password"
            className="h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
          />
          <div>
            <input
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Strong Password (10+ chars)"
              className="h-[40px] w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
            />
            {newPassword && (
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all ${strength.color}`}
                    style={{ width: `${strength.pct}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-slate-500">
                  {strength.label}
                </span>
              </div>
            )}
          </div>
          <input
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm New Password"
            className="h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
          />
          <button
            type="submit"
            disabled={pwSaving}
            className="h-[40px] rounded-full bg-[#081d48] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#104edf] disabled:opacity-60"
          >
            {pwSaving ? "Updating..." : "Update Admin Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
