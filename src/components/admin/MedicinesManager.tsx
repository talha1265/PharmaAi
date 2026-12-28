"use client";

import { useMemo, useState } from "react";
import { readSheet } from "read-excel-file/browser";
import {
  Plus,
  Search,
  Upload,
  Download,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  FileSpreadsheet,
  RotateCcw,
} from "lucide-react";
import type { Medicine } from "@/db/schema";
import {
  deriveStockStatus,
  formatExpiryMonth,
  formatINR,
} from "@/lib/compliance";
import {
  parseCsvToMedicines,
  parseTabularRows,
  type ImportPreset,
  type ParsedMedicineRow,
} from "@/lib/import-parser";
import { useToast } from "@/components/ui/ToastProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface MedicinesManagerProps {
  medicines: Medicine[];
  onRefresh: () => void;
}

const EMPTY_FORM = {
  brandName: "",
  genericSalt: "",
  manufacturer: "",
  category: "General",
  dosageForm: "Tablet",
  packSize: "Strip of 10 Tablets",
  batchNumber: "",
  expiryMonth: "",
  stockQty: 50,
  stockUnit: "Strips",
  ptr: "0.00",
  ptc: "0.00",
  mrp: "0.00",
  scheduleType: "Schedule H",
};

const CATEGORY_SUGGESTIONS = [
  "Antibiotic",
  "Analgesic & Antipyretic",
  "Antidiabetic",
  "Cardiac & Antihypertensive",
  "Gastrointestinal",
  "Respiratory",
  "Endocrine & Thyroid",
  "Vitamins & Minerals",
  "Schedule C/C1 (Cold Chain)",
  "General",
];

export function MedicinesManager({
  medicines,
  onRefresh,
}: MedicinesManagerProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [scheduleFilter, setScheduleFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [importPreset, setImportPreset] = useState<ImportPreset>("auto");
  const [csvText, setCsvText] = useState("");
  const [excelGrid, setExcelGrid] = useState<unknown[][] | null>(null);
  const [excelFilename, setExcelFilename] = useState<string | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const parsedPreview: ParsedMedicineRow[] = useMemo(() => {
    if (excelGrid) {
      return parseTabularRows(excelGrid, importPreset);
    }
    return parseCsvToMedicines(csvText, importPreset);
  }, [csvText, excelGrid, importPreset]);
  const validPreviewCount = useMemo(
    () =>
      parsedPreview.filter(
        (r) => r.brandName.trim() && r.genericSalt.trim() && r.manufacturer.trim()
      ).length,
    [parsedPreview]
  );

  const statusCounts = useMemo(() => {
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medicines.filter((m) => {
      if (statusFilter !== "all" && m.stockStatus !== statusFilter) return false;
      if (scheduleFilter !== "all" && m.scheduleType !== scheduleFilter)
        return false;
      if (!q) return true;
      return (
        m.brandName.toLowerCase().includes(q) ||
        m.genericSalt.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        (m.batchNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [medicines, query, statusFilter, scheduleFilter]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(med: Medicine) {
    setEditing(med);
    setForm({
      brandName: med.brandName,
      genericSalt: med.genericSalt,
      manufacturer: med.manufacturer,
      category: med.category,
      dosageForm: med.dosageForm,
      packSize: med.packSize,
      batchNumber: med.batchNumber ?? "",
      expiryMonth: med.expiryMonth ?? "",
      stockQty: med.stockQty,
      stockUnit: med.stockUnit,
      ptr: String(med.ptr ?? "0.00"),
      ptc: String(med.ptc ?? "0.00"),
      mrp: String(med.mrp ?? "0.00"),
      scheduleType: med.scheduleType,
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editing
        ? `/api/admin/medicines/${editing.id}`
        : "/api/admin/medicines";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save medicine.");
      } else {
        setModalOpen(false);
        toast.success(
          editing
            ? `Updated "${form.brandName}"`
            : `Added "${form.brandName}" to stock register`
        );
        onRefresh();
      }
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/medicines/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success(`Removed "${deleteTarget.brandName}"`);
        setDeleteTarget(null);
        onRefresh();
      } else {
        toast.error("Failed to delete medicine.");
      }
    } catch {
      toast.error("Network error while deleting.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleQuickStock(med: Medicine, nextQty: number) {
    const qty = Math.max(0, nextQty);
    const res = await fetch(`/api/admin/medicines/${med.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockQty: qty }),
    });
    if (res.ok) {
      toast.success(`${med.brandName}: ${qty} ${med.stockUnit}`);
      onRefresh();
    } else {
      toast.error("Could not update stock quantity.");
    }
  }

  async function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setImportMsg(null);
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx")) {
      try {
        const rows = await readSheet(file);
        setExcelGrid(rows);
        setExcelFilename(file.name);
        setCsvText("");
        toast.success(`Loaded ${rows.length} rows from ${file.name}`);
      } catch {
        setError("Could not read .xlsx Excel file. Please ensure it is a valid .xlsx spreadsheet.");
      }
      return;
    }

    setExcelGrid(null);
    setExcelFilename(null);
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  function downloadSampleCsv() {
    const sample = [
      "Brand Name,Generic Salt,Manufacturer,Category,Dosage Form,Pack Size,Batch Number,Expiry Month,Stock Qty,Stock Unit,Schedule,PTR,PTC,MRP",
      "Calpol 500 Tablet,Paracetamol 500mg,GlaxoSmithKline,Analgesic & Antipyretic,Tablet,Strip of 15,CAL2601,2028-08,120,Strips,OTC,12.50,15.50,17.20",
      "Metrogyl 400 Tablet,Metronidazole 400mg,JB Chemicals,Antibiotic,Tablet,Strip of 15,MET2604,2028-05,65,Strips,Schedule H,18.00,22.00,25.60",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fsda-sample-stock-import.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvImport() {
    setImporting(true);
    setImportMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/medicines/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsedPreview, replaceExisting }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "CSV import failed.");
      } else {
        const msg = `Imported ${data.importedCount} medicine(s) (${data.skippedCount} skipped).`;
        setImportMsg(msg);
        toast.success(msg);
        onRefresh();
      }
    } catch {
      setError("Failed to import CSV.");
    } finally {
      setImporting(false);
    }
  }

  const derivedPreview = deriveStockStatus(Number(form.stockQty) || 0);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search brand, salt, manufacturer, or batch..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              value={scheduleFilter}
              onChange={(e) => setScheduleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="all">All Schedules</option>
              <option value="OTC">OTC</option>
              <option value="Schedule H">Schedule H</option>
              <option value="Schedule H1">Schedule H1</option>
              <option value="Schedule C/C1">Schedule C/C1</option>
              <option value="Schedule X">Schedule X</option>
            </select>

            {(query || statusFilter !== "all" || scheduleFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("all");
                  setScheduleFilter("all");
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/public/stock-csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
            <button
              type="button"
              onClick={() => {
                setImportMsg(null);
                setError(null);
                setExcelGrid(null);
                setExcelFilename(null);
                setCsvModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <Upload className="h-3.5 w-3.5" />
              Excel / CSV Import
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Medicine
            </button>
          </div>
        </div>

        {/* Status Chips */}
        <div className="no-scrollbar -mx-5 flex flex-nowrap items-center gap-2 overflow-x-auto px-5 text-xs sm:mx-0 sm:flex-wrap sm:px-0">
          {[
            { id: "all", label: `All (${statusCounts.total})`, active: "bg-slate-900 text-white border-slate-900" },
            { id: "in_stock", label: `In Stock (${statusCounts.inStock})`, active: "bg-emerald-600 text-white border-emerald-600" },
            { id: "low_stock", label: `Low Stock (${statusCounts.lowStock})`, active: "bg-amber-500 text-white border-amber-500" },
            { id: "out_of_stock", label: `Out of Stock (${statusCounts.outOfStock})`, active: "bg-rose-600 text-white border-rose-600" },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setStatusFilter(c.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 font-semibold transition ${
                statusFilter === c.id
                  ? c.active
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Brand, Pack &amp; Batch</th>
                <th className="px-4 py-3">Generic Salt</th>
                <th className="px-4 py-3">Manufacturer</th>
                <th className="px-4 py-3">Stock Qty</th>
                <th className="px-4 py-3 text-right">PTR / PTC</th>
                <th className="px-4 py-3 text-right">MRP</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-sm text-slate-500"
                  >
                    No medicines match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((med) => (
                  <tr key={med.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {med.brandName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {med.dosageForm} • {med.packSize} •{" "}
                        <span className="font-medium text-slate-600">
                          {med.scheduleType}
                        </span>
                      </p>
                      {(med.batchNumber || med.expiryMonth) && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {med.batchNumber ? `Batch: ${med.batchNumber}` : ""}
                          {med.batchNumber && med.expiryMonth ? " • " : ""}
                          {med.expiryMonth
                            ? `Exp: ${formatExpiryMonth(med.expiryMonth)}`
                            : ""}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {med.genericSalt}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {med.manufacturer}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickStock(med, med.stockQty - 5)
                          }
                          className="h-6 w-6 rounded border border-slate-200 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                          title="Decrease by 5"
                        >
                          -
                        </button>
                        <span
                          className={`min-w-[88px] rounded-full px-2.5 py-0.5 text-center text-xs font-semibold ${
                            med.stockStatus === "in_stock"
                              ? "bg-emerald-50 text-emerald-700"
                              : med.stockStatus === "low_stock"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {med.stockQty} {med.stockUnit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickStock(med, med.stockQty + 5)
                          }
                          className="h-6 w-6 rounded border border-slate-200 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                          title="Increase by 5"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500">
                      {formatINR(med.ptr)} / {formatINR(med.ptc)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-slate-900">
                      {formatINR(med.mrp)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(med)}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-teal-700"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(med)}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Touch-Friendly Card List */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
            No medicines match your current filter.
          </div>
        ) : (
          filtered.map((med) => (
            <div
              key={med.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                      {med.scheduleType}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {med.packSize}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">
                    {med.brandName}
                  </h3>
                  <p className="mt-0.5 text-xs text-teal-800">
                    {med.genericSalt}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {med.manufacturer}
                    {med.batchNumber ? ` • Batch ${med.batchNumber}` : ""}
                    {med.expiryMonth
                      ? ` • Exp ${formatExpiryMonth(med.expiryMonth)}`
                      : ""}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-extrabold text-slate-900">
                    {formatINR(med.mrp)}
                  </p>
                  <p className="font-mono text-[10px] text-slate-400">
                    PTR {formatINR(med.ptr)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleQuickStock(med, med.stockQty - 5)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 active:bg-slate-200"
                  >
                    -5
                  </button>
                  <span
                    className={`min-w-[84px] rounded-full px-2.5 py-1 text-center text-xs font-semibold ${
                      med.stockStatus === "in_stock"
                        ? "bg-emerald-50 text-emerald-700"
                        : med.stockStatus === "low_stock"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {med.stockQty} {med.stockUnit}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuickStock(med, med.stockQty + 5)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 active:bg-slate-200"
                  >
                    +5
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(med)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 active:bg-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5 text-teal-700" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(med)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 active:bg-rose-100"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Medicine Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="animate-modal-in max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? "Edit Medicine" : "Add Medicine to Stock Register"}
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
                  Brand / Trade Name *
                </label>
                <input
                  required
                  value={form.brandName}
                  onChange={(e) =>
                    setForm({ ...form, brandName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  placeholder="e.g. Augmentin 625 Duo Tablet"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Generic Salt / Composition *
                </label>
                <input
                  required
                  value={form.genericSalt}
                  onChange={(e) =>
                    setForm({ ...form, genericSalt: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  placeholder="e.g. Amoxicillin (500mg) + Clavulanic Acid (125mg)"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Manufacturer *
                </label>
                <input
                  required
                  value={form.manufacturer}
                  onChange={(e) =>
                    setForm({ ...form, manufacturer: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <input
                  list="med-categories"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
                <datalist id="med-categories">
                  {CATEGORY_SUGGESTIONS.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Schedule Type
                </label>
                <select
                  value={form.scheduleType}
                  onChange={(e) =>
                    setForm({ ...form, scheduleType: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="OTC">OTC</option>
                  <option value="Schedule H">Schedule H</option>
                  <option value="Schedule H1">Schedule H1</option>
                  <option value="Schedule C/C1">Schedule C/C1</option>
                  <option value="Schedule X">Schedule X</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Dosage Form
                </label>
                <input
                  value={form.dosageForm}
                  onChange={(e) =>
                    setForm({ ...form, dosageForm: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Pack Size
                </label>
                <input
                  value={form.packSize}
                  onChange={(e) =>
                    setForm({ ...form, packSize: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Batch No.
                  </label>
                  <input
                    value={form.batchNumber}
                    onChange={(e) =>
                      setForm({ ...form, batchNumber: e.target.value })
                    }
                    placeholder="AUG2609A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Expiry Month
                  </label>
                  <input
                    type="month"
                    value={form.expiryMonth}
                    onChange={(e) =>
                      setForm({ ...form, expiryMonth: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Stock Quantity</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      derivedPreview === "in_stock"
                        ? "bg-emerald-50 text-emerald-700"
                        : derivedPreview === "low_stock"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {derivedPreview.replace("_", " ")}
                  </span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.stockQty}
                  onChange={(e) =>
                    setForm({ ...form, stockQty: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Stock Unit
                </label>
                <input
                  value={form.stockUnit}
                  onChange={(e) =>
                    setForm({ ...form, stockUnit: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    PTR (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.ptr}
                    onChange={(e) => setForm({ ...form, ptr: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    PTC (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.ptc}
                    onChange={(e) => setForm({ ...form, ptc: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    MRP (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? "Save Changes" : "Add Medicine"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal with Live Parse Preview */}
      {csvModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCsvModalOpen(false)}
        >
          <div
            className="animate-modal-in max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-teal-700" />
                <h3 className="text-lg font-bold text-slate-900">
                  Bulk Excel (.xlsx) &amp; CSV Stock Import
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <span>
                  Upload <strong>.xlsx</strong> or <strong>.csv</strong> from
                  Marg ERP, BUSY, Vyapar, or Excel.
                </span>
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  Download Sample CSV Template
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">
                  Software Preset:
                </span>
                {(
                  [
                    { id: "auto", label: "Auto-Detect" },
                    { id: "marg", label: "Marg ERP 9+" },
                    { id: "busy", label: "BUSY" },
                    { id: "vyapar", label: "Vyapar" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setImportPreset(p.id)}
                    className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                      importPreset === p.id
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <input
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleCsvFile}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-teal-800 hover:file:bg-teal-100"
              />

              {excelFilename ? (
                <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
                  <span>
                    Loaded Excel file: <strong>{excelFilename}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setExcelGrid(null);
                      setExcelFilename(null);
                    }}
                    className="font-semibold text-teal-800 underline"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Or paste CSV content here (header row: Brand Name,Generic Salt,Manufacturer,...)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              )}

              {parsedPreview.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <p className="font-semibold text-slate-800">
                    Parsed preview:{" "}
                    <span className="text-emerald-700">
                      {validPreviewCount} valid row(s)
                    </span>{" "}
                    of {parsedPreview.length}
                  </p>
                  <div className="mt-2 max-h-28 overflow-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-2.5 py-1.5">Brand</th>
                          <th className="px-2.5 py-1.5">Generic Salt</th>
                          <th className="px-2.5 py-1.5">Qty</th>
                          <th className="px-2.5 py-1.5 text-right">MRP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedPreview.slice(0, 5).map((r, i) => (
                          <tr key={i}>
                            <td className="px-2.5 py-1 font-medium">
                              {r.brandName || "—"}
                            </td>
                            <td className="px-2.5 py-1 text-slate-600">
                              {r.genericSalt || "—"}
                            </td>
                            <td className="px-2.5 py-1">{r.stockQty}</td>
                            <td className="px-2.5 py-1 text-right font-mono">
                              ₹{r.mrp}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                Replace existing stock register before importing
              </label>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {error}
                </div>
              )}
              {importMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{importMsg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCsvImport}
                  disabled={importing || validPreviewCount === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {importing && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Import {validPreviewCount} Medicine(s)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete Confirm Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Medicine from Stock Register"
        description={`Are you sure you want to permanently remove "${deleteTarget?.brandName ?? ""}"? This update will be logged in your weekly audit trail.`}
        confirmLabel="Remove Medicine"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
