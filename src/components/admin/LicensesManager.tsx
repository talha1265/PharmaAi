"use client";

import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Upload,
  Copy,
  Check,
  FileText,
} from "lucide-react";
import type { DrugLicense } from "@/db/schema";
import {
  formatIndianDate,
  getDaysUntilDate,
  getLicenseValidityState,
  LICENSE_FORM_DETAILS,
} from "@/lib/compliance";
import { useToast } from "@/components/ui/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  DocumentPreviewModal,
  isPdfDocumentUrl,
} from "@/components/DocumentPreviewModal";

interface LicensesManagerProps {
  licenses: DrugLicense[];
  onRefresh: () => void;
}

const LICENSE_FORM_KEYS = Object.keys(LICENSE_FORM_DETAILS);

export function LicensesManager({
  licenses,
  onRefresh,
}: LicensesManagerProps) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DrugLicense | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DrugLicense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [previewLic, setPreviewLic] = useState<DrugLicense | null>(null);

  const [form, setForm] = useState({
    formType: "Form 20",
    formTitle: LICENSE_FORM_DETAILS["Form 20"].title,
    licenseNumber: "",
    holderName: "",
    issuingAuthority:
      "Licensing Authority & Assistant Commissioner (Drugs), UP FSDA",
    issueDate: "2024-04-01",
    expiryDate: "2029-03-31",
    status: "active",
    documentUrl: "",
    notes: "",
  });

  function openCreate() {
    setEditing(null);
    setForm({
      formType: "Form 20",
      formTitle: LICENSE_FORM_DETAILS["Form 20"].title,
      licenseNumber: "",
      holderName: "",
      issuingAuthority:
        "Licensing Authority & Assistant Commissioner (Drugs), UP FSDA",
      issueDate: "2024-04-01",
      expiryDate: "2029-03-31",
      status: "active",
      documentUrl: "",
      notes: "",
    });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(lic: DrugLicense) {
    setEditing(lic);
    setForm({
      formType: lic.formType,
      formTitle: lic.formTitle,
      licenseNumber: lic.licenseNumber,
      holderName: lic.holderName,
      issuingAuthority: lic.issuingAuthority,
      issueDate: lic.issueDate,
      expiryDate: lic.expiryDate,
      status: lic.status,
      documentUrl: lic.documentUrl ?? "",
      notes: lic.notes ?? "",
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleCopy(lic: DrugLicense) {
    try {
      await navigator.clipboard.writeText(lic.licenseNumber);
      setCopiedId(lic.id);
      toast.success(`${lic.formType} number copied`);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast.error("Could not copy license number.");
    }
  }

  async function handleUploadDoc(e: React.ChangeEvent<HTMLInputElement>) {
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
        setForm((prev) => ({ ...prev, documentUrl: data.url }));
        toast.success(
          data.isPdf ? "License PDF uploaded!" : "License image uploaded!"
        );
      }
    } catch {
      setError("Failed to upload document.");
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
        ? `/api/admin/licenses/${editing.id}`
        : "/api/admin/licenses";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save license.");
      } else {
        setModalOpen(false);
        toast.success(
          editing
            ? `Updated ${form.formType} license`
            : `Added ${form.formType} license`
        );
        onRefresh();
      }
    } catch {
      setError("Network error while saving license.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/licenses/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success(`Deleted ${deleteTarget.formType}`);
        setDeleteTarget(null);
        onRefresh();
      } else {
        toast.error("Failed to delete license.");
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
            Statutory Drug Licenses (Form 20 / 21 / 20F / 20C / Ayush / FSSAI)
          </h2>
          <p className="text-xs text-[#506080]">
            Add every license held by your store so all authorized drug schedules
            (OTC, Sch G/H/H1, C/C1, X, Homoeopathic, Ayush, FSSAI) validate cleanly.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95"
        >
          <Plus className="h-3.5 w-3.5" />
          Add License
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {licenses.map((lic) => {
          const validity = getLicenseValidityState(lic.expiryDate, lic.status);
          const daysLeft = getDaysUntilDate(lic.expiryDate);
          const formMeta = LICENSE_FORM_DETAILS[lic.formType];
          return (
            <div
              key={lic.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#eef4ff] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#104edf]">
                      {lic.formType}
                    </span>
                    {formMeta && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#506080]">
                        Covers: {formMeta.coversLabel}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <h3 className="truncate font-mono text-sm font-bold text-slate-900">
                      {lic.licenseNumber}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopy(lic)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
                      title="Copy license number"
                    >
                      {copiedId === lic.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lic.formTitle}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(lic)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(lic)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-slate-400">Issued</p>
                  <p className="font-semibold text-slate-800">
                    {formatIndianDate(lic.issueDate)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Valid Upto</p>
                  <p className="font-semibold text-slate-800">
                    {formatIndianDate(lic.expiryDate)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Status</p>
                  <p
                    className={`font-semibold capitalize ${
                      validity === "active"
                        ? "text-emerald-700"
                        : validity === "expired"
                          ? "text-rose-700"
                          : "text-amber-700"
                    }`}
                  >
                    {validity.replace("_", " ")}
                    {daysLeft !== null && validity === "active"
                      ? ` (${daysLeft}d)`
                      : ""}
                  </p>
                </div>
              </div>

              {lic.documentUrl && (
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                  <span className="font-medium text-emerald-700">
                    {isPdfDocumentUrl(lic.documentUrl)
                      ? "PDF Document Attached"
                      : "Scan Image Attached"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewLic(lic)}
                    className="inline-flex items-center gap-1 font-medium text-[#143a60] hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Preview
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="animate-modal-in max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? "Edit Drug License" : "Add Drug License"}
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
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Form Type *
                </label>
                <select
                  value={form.formType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setForm({
                      ...form,
                      formType: nextType,
                      formTitle:
                        LICENSE_FORM_DETAILS[nextType]?.title || form.formTitle,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {LICENSE_FORM_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {key} ({LICENSE_FORM_DETAILS[key].shortLabel})
                    </option>
                  ))}
                </select>
                {LICENSE_FORM_DETAILS[form.formType] && (
                  <p className="mt-1 text-[11px] font-medium text-[#104edf]">
                    Authorizes: {LICENSE_FORM_DETAILS[form.formType].coversLabel}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="renewal_pending">Renewal Pending</option>
                  <option value="expired">Expired</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  License Number *
                </label>
                <input
                  required
                  value={form.licenseNumber}
                  onChange={(e) =>
                    setForm({ ...form, licenseNumber: e.target.value })
                  }
                  placeholder="e.g. UP32/20/2024/004812"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Form Title / Description *
                </label>
                <input
                  required
                  value={form.formTitle}
                  onChange={(e) =>
                    setForm({ ...form, formTitle: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  License Holder Name *
                </label>
                <input
                  required
                  value={form.holderName}
                  onChange={(e) =>
                    setForm({ ...form, holderName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Issuing Authority *
                </label>
                <input
                  required
                  value={form.issuingAuthority}
                  onChange={(e) =>
                    setForm({ ...form, issuingAuthority: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Issue Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.issueDate}
                  onChange={(e) =>
                    setForm({ ...form, issueDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Valid Upto (Expiry Date) *
                </label>
                <input
                  type="date"
                  required
                  value={form.expiryDate}
                  onChange={(e) =>
                    setForm({ ...form, expiryDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  License Document (PDF or Image, max 5 MB)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Uploading..." : "Upload PDF / Image"}
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={handleUploadDoc}
                      className="hidden"
                    />
                  </label>
                  <input
                    value={form.documentUrl}
                    onChange={(e) =>
                      setForm({ ...form, documentUrl: e.target.value })
                    }
                    placeholder="Or paste PDF / image URL"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  {form.documentUrl && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, documentUrl: "" })}
                      className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  placeholder="Cold-chain storage approval, conditions, etc."
                />
              </div>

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
                  {editing ? "Save License" : "Add License"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Drug License"
        description={`Remove ${deleteTarget?.formType ?? ""} (${deleteTarget?.licenseNumber ?? ""}) from your public portal?`}
        confirmLabel="Delete License"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <DocumentPreviewModal
        open={Boolean(previewLic)}
        title={previewLic?.formTitle ?? "Drug License"}
        subtitle={previewLic?.formType}
        licenseNumber={previewLic?.licenseNumber}
        holderName={previewLic?.holderName}
        issuingAuthority={previewLic?.issuingAuthority}
        issueDate={
          previewLic ? formatIndianDate(previewLic.issueDate) : undefined
        }
        expiryDate={
          previewLic ? formatIndianDate(previewLic.expiryDate) : undefined
        }
        notes={previewLic?.notes ?? undefined}
        url={previewLic?.documentUrl ?? ""}
        allowDownload
        onClose={() => setPreviewLic(null)}
      />
    </div>
  );
}
