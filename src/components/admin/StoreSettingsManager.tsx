"use client";

import { useState } from "react";
import {
  Save,
  Loader2,
  CheckCircle2,
  KeyRound,
  Upload,
  RotateCcw,
  Image as ImageIcon,
} from "lucide-react";
import type { Store } from "@/db/schema";
import { useToast } from "@/components/ui/ToastProvider";

interface StoreSettingsManagerProps {
  store: Store;
  onRefresh: () => void;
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

export function StoreSettingsManager({
  store,
  onRefresh,
}: StoreSettingsManagerProps) {
  const toast = useToast();
  const [form, setForm] = useState({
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
    email: store.email ?? "",
    openingHours: store.openingHours,
    fsdaCircularRef: store.fsdaCircularRef,
    fsdaDivision: store.fsdaDivision,
    gstin: store.gstin ?? "",
    publicBaseUrl: store.publicBaseUrl ?? "",
    heroImageUrl: store.heroImageUrl ?? "",
  });

  const [saving, setSaving] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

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
        setMsg("Store profile & compliance settings saved.");
        toast.success("Store settings updated!");
        onRefresh();
      }
    } catch {
      setErr("Network error while saving settings.");
    } finally {
      setSaving(false);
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

  async function handleHeroUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type)) {
      toast.error("Please select a JPEG, PNG, or WebP image.");
      input.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Hero image must be 5 MB or smaller.");
      input.value = "";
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
      input.value = "";
    }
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

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    setPwErr(null);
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
        setPwMsg("Admin password updated successfully.");
        toast.success("Admin password updated!");
        setCurrentPassword("");
        setNewPassword("");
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
      {/* Public Storefront Hero Banner Upload */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ImageIcon className="h-4 w-4 text-[#104edf]" />
              Public Storefront Hero Banner Image
            </h2>
            <p className="text-xs text-slate-500">
              Upload a real storefront photo (JPEG, PNG, or WebP, max 5 MB).
              Recommended wide landscape aspect ratio (~1440×420 px).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#104edf] px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-95">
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
                onChange={handleHeroUpload}
                className="hidden"
              />
            </label>

            {isCustomHero && (
              <button
                type="button"
                disabled={heroUploading}
                onClick={handleResetHero}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Default
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-[#dce8ff]">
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
              className="block h-36 w-full object-cover object-center sm:h-48"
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
          <div className="bg-white px-4 py-2 text-center text-[11px] font-medium text-slate-500">
            Live public hero arch preview ·{" "}
            <span className="font-mono text-slate-700">
              {isCustomHero ? form.heroImageUrl : "Default illustration"}
            </span>
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Hero Image URL (auto-filled on upload, or paste a custom URL)
          </label>
          <input
            value={form.heroImageUrl}
            onChange={(e) =>
              setForm({ ...form, heroImageUrl: e.target.value })
            }
            placeholder="/images/pharmacy-storefront.svg"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Uploading publishes immediately. If you paste a URL manually, click{" "}
            <strong>Save Store Details</strong> below.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSaveStore}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Store Profile &amp; FSDA Compliance Settings
            </h2>
            <p className="text-xs text-slate-500">
              Keep your firm name, premises address, and licensing jurisdiction
              accurate for inspections.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Store Details
          </button>
        </div>

        {err && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {err}
          </div>
        )}
        {msg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {msg}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Legal / Trade Name (English) *
            </label>
            <input
              required
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Store Name in Hindi (Optional)
            </label>
            <input
              value={form.storeNameHi}
              onChange={(e) =>
                setForm({ ...form, storeNameHi: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Proprietor / License Holder Name *
            </label>
            <input
              required
              value={form.proprietorName}
              onChange={(e) =>
                setForm({ ...form, proprietorName: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Constitution
            </label>
            <select
              value={form.constitution}
              onChange={(e) =>
                setForm({ ...form, constitution: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="Sole Proprietorship">Sole Proprietorship</option>
              <option value="Partnership">Partnership</option>
              <option value="Private Limited">Private Limited</option>
              <option value="LLP">LLP</option>
              <option value="Hospital / Trust">Hospital / Trust</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Store Type (FSDA Category)
            </label>
            <select
              value={form.storeType}
              onChange={(e) => setForm({ ...form, storeType: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="retail">Retail Medical Store</option>
              <option value="hospital">
                Hospital / In-Patient Pharmacy (Shows PTR &amp; PTC)
              </option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              GSTIN (Optional)
            </label>
            <input
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
              placeholder="09AABCS1429B1Z7"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Address Line 1 *
            </label>
            <input
              required
              value={form.addressLine1}
              onChange={(e) =>
                setForm({ ...form, addressLine1: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Address Line 2 / Landmark
            </label>
            <input
              value={form.addressLine2}
              onChange={(e) =>
                setForm({ ...form, addressLine2: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              City *
            </label>
            <input
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                UP District *
              </label>
              <input
                required
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                PIN Code *
              </label>
              <input
                required
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Phone Helpline *
            </label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Compliance Email (Optional)
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Opening Hours
            </label>
            <input
              value={form.openingHours}
              onChange={(e) =>
                setForm({ ...form, openingHours: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              FSDA Circular Reference
            </label>
            <input
              value={form.fsdaCircularRef}
              onChange={(e) =>
                setForm({ ...form, fsdaCircularRef: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jurisdiction / FSDA Division
            </label>
            <input
              value={form.fsdaDivision}
              onChange={(e) =>
                setForm({ ...form, fsdaDivision: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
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
      </form>

      {/* Change Admin Password */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h3 className="flex items-center gap-2 text-base font-bold text-[#081d48]">
          <KeyRound className="h-4 w-4 text-[#104edf]" />
          Admin Security &amp; Password
        </h3>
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
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Password"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <div>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 8 chars)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
          <button
            type="submit"
            disabled={pwSaving}
            className="h-[38px] rounded-full bg-[#081d48] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#104edf] disabled:opacity-60"
          >
            {pwSaving ? "Updating..." : "Update Admin Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
