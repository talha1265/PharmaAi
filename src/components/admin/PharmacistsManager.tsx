"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, Upload, Star } from "lucide-react";
import type { Pharmacist } from "@/db/schema";
import { formatIndianDate } from "@/lib/compliance";
import { useToast } from "@/components/ui/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface PharmacistsManagerProps {
  pharmacists: Pharmacist[];
  onRefresh: () => void;
}

export function PharmacistsManager({
  pharmacists,
  onRefresh,
}: PharmacistsManagerProps) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Pharmacist | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Pharmacist | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    qualification: "B.Pharm",
    uppcRegNumber: "",
    regValidUpto: "2029-12-31",
    photoUrl: "/images/pharmacist-1.svg",
    dutyShift: "09:00 AM – 09:30 PM",
    phone: "",
    isPrimary: false,
    isOnDuty: true,
  });

  function openCreate() {
    setEditing(null);
    setForm({
      fullName: "",
      qualification: "B.Pharm",
      uppcRegNumber: "",
      regValidUpto: "2029-12-31",
      photoUrl: "/images/pharmacist-1.svg",
      dutyShift: "09:00 AM – 09:30 PM",
      phone: "",
      isPrimary: pharmacists.length === 0,
      isOnDuty: true,
    });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(ph: Pharmacist) {
    setEditing(ph);
    setForm({
      fullName: ph.fullName,
      qualification: ph.qualification,
      uppcRegNumber: ph.uppcRegNumber,
      regValidUpto: ph.regValidUpto,
      photoUrl: ph.photoUrl ?? "/images/pharmacist-1.svg",
      dutyShift: ph.dutyShift,
      phone: ph.phone ?? "",
      isPrimary: ph.isPrimary,
      isOnDuty: ph.isOnDuty,
    });
    setError(null);
    setModalOpen(true);
  }

  async function toggleOnDuty(ph: Pharmacist) {
    const res = await fetch(`/api/admin/pharmacists/${ph.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isOnDuty: !ph.isOnDuty }),
    });
    if (res.ok) {
      toast.success(
        `${ph.fullName} marked ${!ph.isOnDuty ? "On-Duty" : "Off-Duty"}`
      );
      onRefresh();
    } else {
      toast.error("Failed to update duty status.");
    }
  }

  async function makePrimary(ph: Pharmacist) {
    const res = await fetch(`/api/admin/pharmacists/${ph.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    });
    if (res.ok) {
      toast.success(`${ph.fullName} set as Primary In-Charge`);
      onRefresh();
    } else {
      toast.error("Failed to update primary pharmacist.");
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
      } else {
        setForm((prev) => ({ ...prev, photoUrl: data.url }));
        toast.success("Pharmacist photo uploaded!");
      }
    } catch {
      setError("Failed to upload photo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editing
        ? `/api/admin/pharmacists/${editing.id}`
        : "/api/admin/pharmacists";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save pharmacist.");
      } else {
        setModalOpen(false);
        toast.success(
          editing
            ? `Updated ${form.fullName}`
            : `Added pharmacist ${form.fullName}`
        );
        onRefresh();
      }
    } catch {
      setError("Network error while saving pharmacist.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/pharmacists/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success(`Removed ${deleteTarget.fullName}`);
        setDeleteTarget(null);
        onRefresh();
      } else {
        toast.error("Failed to remove pharmacist.");
      }
    } catch {
      toast.error("Network error while deleting.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
        <div>
          <h2 className="text-base font-bold text-[#081d48]">
            Registered Pharmacists (UP Pharmacy Council)
          </h2>
          <p className="text-xs text-[#506080]">
            Photo, UPPC registration number, and duty timings are displayed
            publicly under FSDA/OC/2026-27/3208.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Pharmacist
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {pharmacists.map((ph) => (
          <div
            key={ph.id}
            className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)] sm:flex-row sm:items-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ph.photoUrl || "/images/pharmacist-1.svg"}
              alt={ph.fullName}
              className="h-28 w-24 shrink-0 rounded-xl border border-slate-200 object-cover object-top"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-sm font-bold text-[#081d48]">
                  {ph.fullName}
                </h3>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(ph)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-[#eef4ff] hover:text-[#104edf]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ph)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#506080]">{ph.qualification}</p>
              <p className="font-mono text-xs font-bold text-[#104edf]">
                {ph.uppcRegNumber}
              </p>
              <p className="text-xs text-slate-500">
                Shift: {ph.dutyShift} • Valid till{" "}
                {formatIndianDate(ph.regValidUpto)}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => toggleOnDuty(ph)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    ph.isOnDuty
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      ph.isOnDuty ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  {ph.isOnDuty ? "On-Duty" : "Off-Duty"}
                </button>
                {ph.isPrimary ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-[#eef4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#104edf]">
                    <Star className="h-3 w-3 fill-[#104edf] text-[#104edf]" />
                    Primary In-Charge
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makePrimary(ph)}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#506080] hover:border-[#104edf] hover:text-[#104edf]"
                  >
                    Set Primary
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="animate-modal-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? "Edit Pharmacist" : "Add Registered Pharmacist"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {error}
              </div>
            )}

            <form
              onSubmit={handleSave}
              className="mt-4 grid gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Qualification *
                </label>
                <input
                  required
                  value={form.qualification}
                  onChange={(e) =>
                    setForm({ ...form, qualification: e.target.value })
                  }
                  placeholder="D.Pharm / B.Pharm"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  UPPC Registration No. *
                </label>
                <input
                  required
                  value={form.uppcRegNumber}
                  onChange={(e) =>
                    setForm({ ...form, uppcRegNumber: e.target.value })
                  }
                  placeholder="e.g. UPPC-94821"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reg. Valid Upto *
                </label>
                <input
                  type="date"
                  required
                  value={form.regValidUpto}
                  onChange={(e) =>
                    setForm({ ...form, regValidUpto: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone (Optional)
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 94150 00000"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Duty Shift
                </label>
                <input
                  value={form.dutyShift}
                  onChange={(e) =>
                    setForm({ ...form, dutyShift: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pharmacist Passport Photo
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.photoUrl || "/images/pharmacist-1.svg"}
                    alt="Preview"
                    className="h-14 w-12 rounded-lg border border-slate-200 object-cover"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-[#eef4ff] px-3.5 py-2 text-xs font-semibold text-[#104edf] hover:bg-blue-100">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, photoUrl: "/images/pharmacist-1.svg" })
                    }
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    Use Default Avatar
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isPrimary}
                  onChange={(e) =>
                    setForm({ ...form, isPrimary: e.target.checked })
                  }
                />
                Primary In-Charge Pharmacist
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isOnDuty}
                  onChange={(e) =>
                    setForm({ ...form, isOnDuty: e.target.checked })
                  }
                />
                Active On-Duty
              </label>

              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-5 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? "Save Pharmacist" : "Add Pharmacist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Registered Pharmacist"
        description={`Remove "${deleteTarget?.fullName ?? ""}" (${deleteTarget?.uppcRegNumber ?? ""}) from your public pharmacist roster?`}
        confirmLabel="Remove Pharmacist"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
