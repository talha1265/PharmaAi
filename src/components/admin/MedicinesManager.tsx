"use client";

import { useEffect, useMemo, useState } from "react";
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
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import type { DrugLicense, Medicine } from "@/db/schema";
import {
  deriveStockStatus,
  DRUG_SCHEDULES,
  formatExpiryMonth,
  formatINR,
  isScheduleCoveredByLicenses,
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
  licenses?: DrugLicense[];
  initialStatusFilter?: string;
  openCsvSignal?: number;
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
  "Controlled / Schedule X",
  "Homoeopathic",
  "Ayush / Ayurvedic",
  "Nutraceutical / Supplement",
  "General",
];

type ImportMode = "upsert" | "replace" | "append";

export function MedicinesManager({
  medicines,
  licenses = [],
  initialStatusFilter = "all",
  openCsvSignal = 0,
  onRefresh,
}: MedicinesManagerProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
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
  const [importMode, setImportMode] = useState<ImportMode>("upsert");
  const [zeroMissing, setZeroMissing] = useState(false);
  const [strictLicenseCheck, setStrictLicenseCheck] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [excelGrid, setExcelGrid] = useState<unknown[][] | null>(null);
  const [excelFilename, setExcelFilename] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<
    { scheduleType: string; count: number; requiredForms: string[] }[]
  >([]);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (openCsvSignal > 0) {
      setImportMsg(null);
      setImportWarnings([]);
      setError(null);
      setCsvModalOpen(true);
    }
  }, [openCsvSignal]);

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

  const previewLicenseSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        scheduleType: string;
        count: number;
        covered: boolean;
        matchedForm: string | null;
        requiredForms: string[];
      }
    >();
    for (const r of parsedPreview) {
      if (!r.brandName.trim()) continue;
      const cov = isScheduleCoveredByLicenses(r.scheduleType, licenses);
      const prev = map.get(r.scheduleType);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(r.scheduleType, {
          scheduleType: r.scheduleType,
          count: 1,
          covered: cov.covered,
          matchedForm: cov.matchedForm,
          requiredForms: cov.requiredForms,
        });
      }
    }
    return Array.from(map.values());
  }, [parsedPreview, licenses]);

  const previewUncoveredCount = useMemo(
    () => previewLicenseSummary.filter((s) => !s.covered).length,
    [previewLicenseSummary]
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

  async function loadSpreadsheetFile(file: File) {
    setError(null);
    setImportMsg(null);
    setImportWarnings([]);
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx")) {
      try {
        const rows = await readSheet(file);
        setExcelGrid(rows);
        setExcelFilename(file.name);
        setCsvText("");
        toast.success(`Loaded ${rows.length} rows from ${file.name}`);
      } catch {
        setError(
          "Could not read .xlsx Excel file. Please ensure it is a valid .xlsx spreadsheet."
        );
      }
      return;
    }

    setExcelGrid(null);
    setExcelFilename(null);
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  async function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadSpreadsheetFile(file);
    e.target.value = "";
  }

  async function handleFileDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await loadSpreadsheetFile(file);
  }

  function downloadSampleCsv() {
    const sample = [
      "Brand Name,Generic Salt,Manufacturer,Category,Dosage Form,Pack Size,Batch Number,Expiry Month,Stock Qty,Stock Unit,Schedule,PTR,PTC,MRP",
      "Calpol 500 Tablet,Paracetamol 500mg,GlaxoSmithKline,Analgesic & Antipyretic,Tablet,Strip of 15,CAL2601,2028-08,120,Strips,OTC,12.50,15.50,17.20",
      "Metrogyl 400 Tablet,Metronidazole 400mg,JB Chemicals,Antibiotic,Tablet,Strip of 15,MET2604,2028-05,65,Strips,Schedule H,18.00,22.00,25.60",
      "Azithral 500 Tablet,Azithromycin 500mg,Alembic Pharma,Antibiotic,Tablet,Strip of 5,AZT2602,2028-09,80,Strips,Schedule H1,92.00,115.00,129.00",
      "Human Mixtard 30/70,Human Insulin 40IU/ml,Novo Nordisk,Schedule C/C1 (Cold Chain),Injection,10ml Vial,MIX2611,2027-11,24,Vials,Schedule C/C1,148.00,178.00,196.00",
      "Ketamine HCl Injection,Ketamine 50mg/ml,Neon Labs,Controlled / Schedule X,Injection,2ml Ampoule,KET2605,2028-01,10,Ampoules,Schedule X,36.00,45.00,52.00",
      "Arnica Montana 30C,Arnica Dilutions,SBL Homoeopathy,Homoeopathic,Dilution,30ml Bottle,ARN2608,2029-06,35,Bottles,Homoeopathic,65.00,82.00,95.00",
      "Liv.52 DS Tablet,Herbal Hepatoprotective,Himalaya Wellness,Ayush / Ayurvedic,Tablet,Bottle of 60,LIV2607,2028-12,50,Bottles,Ayush / Ayurvedic,125.00,158.00,180.00",
      "Neurobion Forte Plus,Vitamin B-Complex + Minerals,P&G Health,Nutraceutical / Supplement,Tablet,Strip of 30,NEU2603,2028-10,90,Strips,Nutraceutical / FSSAI,34.00,42.00,48.50",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fsda-all-schedules-sample-import.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvImport() {
    setImporting(true);
    setImportMsg(null);
    setImportWarnings([]);
    setError(null);
    try {
      const res = await fetch("/api/admin/medicines/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: parsedPreview,
          mode: importMode,
          zeroMissing: importMode === "upsert" ? zeroMissing : false,
          strictLicenseCheck,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "CSV import failed.");
      } else {
        const msg =
          data.mode === "replace"
            ? `Replaced stock register with ${data.createdCount} medicine(s) (${data.skippedCount} skipped).`
            : data.mode === "append"
              ? `Added ${data.createdCount} medicine(s) (${data.skippedCount} skipped).`
              : `Synced ${data.importedCount} medicine(s): ${data.updatedCount} updated, ${data.createdCount} added${data.zeroedCount > 0 ? `, ${data.zeroedCount} marked out-of-stock` : ""} (${data.skippedCount} skipped).`;
        setImportMsg(msg);
        setImportWarnings(Array.isArray(data.licenseWarnings) ? data.licenseWarnings : []);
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
  const selectedFormLicense = isScheduleCoveredByLicenses(
    form.scheduleType,
    licenses
  );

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
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#081d48] focus:border-[#104edf] focus:bg-white focus:outline-none"
            >
              <option value="all">All Drug Schedules</option>
              {DRUG_SCHEDULES.map((sch) => (
                <option key={sch.value} value={sch.value}>
                  {sch.value}
                </option>
              ))}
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
                setImportWarnings([]);
                setError(null);
                setExcelGrid(null);
                setExcelFilename(null);
                setCsvModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#104edf]/30 bg-[#eef4ff] px-4 py-2 text-xs font-semibold text-[#104edf] transition hover:bg-[#104edf] hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              CSV / Excel Sync
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Medicine
            </button>
          </div>
        </div>

        {/* Status Chips */}
        <div className="no-scrollbar -mx-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-5 text-xs sm:mx-0 sm:flex-wrap sm:px-0">
          {[
            { id: "all", label: `All (${statusCounts.total})`, active: "bg-[#104edf] text-white border-[#104edf]" },
            { id: "in_stock", label: `In Stock (${statusCounts.inStock})`, active: "bg-[#15803d] text-white border-[#15803d]" },
            { id: "low_stock", label: `Low Stock (${statusCounts.lowStock})`, active: "bg-amber-500 text-white border-amber-500" },
            { id: "out_of_stock", label: `Out of Stock (${statusCounts.outOfStock})`, active: "bg-rose-600 text-white border-rose-600" },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setStatusFilter(c.id)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 font-medium transition ${
                statusFilter === c.id
                  ? c.active
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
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
                        <span className="font-semibold text-[#081d48]">
                          {med.scheduleType}
                        </span>
                        {licenses.length > 0 &&
                          (() => {
                            const cov = isScheduleCoveredByLicenses(
                              med.scheduleType,
                              licenses
                            );
                            return cov.covered ? (
                              <span className="ml-1.5 inline-flex rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                                {cov.matchedForm} ✓
                              </span>
                            ) : (
                              <span className="ml-1.5 inline-flex rounded-full bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                                Needs {cov.requiredForms[0]}
                              </span>
                            );
                          })()}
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
                    <span className="rounded-full bg-[#eef4ff] px-2 py-0.5 text-[10px] font-bold text-[#104edf]">
                      {med.scheduleType}
                    </span>
                    {licenses.length > 0 &&
                      (() => {
                        const cov = isScheduleCoveredByLicenses(
                          med.scheduleType,
                          licenses
                        );
                        return cov.covered ? (
                          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                            {cov.matchedForm} ✓
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                            Needs {cov.requiredForms[0]}
                          </span>
                        );
                      })()}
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
                  Drug Schedule / Category (License Mapped)
                </label>
                <select
                  value={form.scheduleType}
                  onChange={(e) =>
                    setForm({ ...form, scheduleType: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#104edf] focus:outline-none"
                >
                  {DRUG_SCHEDULES.map((sch) => (
                    <option key={sch.value} value={sch.value}>
                      {sch.label} ({sch.requiredForms[0]})
                    </option>
                  ))}
                </select>
                {selectedFormLicense.covered ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Authorized by active {selectedFormLicense.matchedForm}
                  </p>
                ) : (
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Requires active{" "}
                    {selectedFormLicense.requiredForms.join(" / ")} license
                  </p>
                )}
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-5 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? "Save Changes" : "Add Medicine"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV / Excel Stock Sync Modal */}
      {csvModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#081d48]/65 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setCsvModalOpen(false)}
        >
          <div
            className="animate-modal-in max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef4ff] text-[#104edf]">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#081d48] sm:text-lg">
                    Update Stock via CSV / Excel (.xlsx)
                  </h3>
                  <p className="text-[11px] text-[#506080]">
                    Sync quantities, prices, batches &amp; all license-mapped
                    drug schedules in one upload
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#081d48]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Sync Mode Cards */}
              <div>
                <p className="mb-2 text-xs font-bold text-[#081d48]">
                  1. Choose Stock Sync Mode
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: "upsert" as const,
                        title: "Update All (Smart Upsert)",
                        desc: "Updates existing stock, batch & MRP; adds new medicines.",
                      },
                      {
                        id: "replace" as const,
                        title: "Full Replace",
                        desc: "Clears old register & replaces with this CSV entirely.",
                      },
                      {
                        id: "append" as const,
                        title: "Add New Only",
                        desc: "Appends every row as a new entry without editing existing.",
                      },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setImportMode(m.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        importMode === m.id
                          ? "border-[#104edf] bg-[#eef4ff] ring-1 ring-[#104edf]/30"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <p className="text-xs font-bold text-[#081d48]">
                        {m.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#506080]">
                        {m.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preset + Sample Download */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#f8faff] px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#506080]">Preset:</span>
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
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        importPreset === p.id
                          ? "border-[#104edf] bg-[#104edf] text-white"
                          : "border-slate-200 bg-white text-[#506080] hover:bg-slate-50"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="inline-flex items-center gap-1 font-semibold text-[#104edf] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  All-Schedules Sample CSV
                </button>
              </div>

              {/* Drag & Drop File Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition ${
                  isDragging
                    ? "border-[#104edf] bg-[#eef4ff]"
                    : "border-slate-300 bg-slate-50/70"
                }`}
              >
                <Upload className="mx-auto h-6 w-6 text-[#104edf]" />
                <p className="mt-2 text-xs font-semibold text-[#081d48]">
                  Drag &amp; drop your <strong>.csv</strong> or{" "}
                  <strong>.xlsx</strong> stock export here
                </p>
                <p className="mt-0.5 text-[11px] text-[#506080]">
                  Supports OTC, Sch G, H, H1, C/C1, X, Homoeopathic, Ayush &amp;
                  FSSAI items (up to 2,000 rows)
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#104edf] px-4 py-1.5 text-xs font-semibold text-white hover:brightness-95">
                  Browse File
                  <input
                    type="file"
                    accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    onChange={handleCsvFile}
                    className="hidden"
                  />
                </label>
              </div>

              {excelFilename ? (
                <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-[#eef4ff] px-3.5 py-2.5 text-xs text-[#081d48]">
                  <span>
                    Loaded Excel file: <strong>{excelFilename}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setExcelGrid(null);
                      setExcelFilename(null);
                    }}
                    className="font-semibold text-[#104edf] underline"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <textarea
                  rows={4}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="Or paste CSV text directly (header row: Brand Name,Generic Salt,Manufacturer,Stock Qty,Schedule,MRP,...)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs focus:border-[#104edf] focus:bg-white focus:outline-none"
                />
              )}

              {/* Live Parsed Preview + License Check */}
              {parsedPreview.length > 0 && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-[#f8faff] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#081d48]">
                      Parsed preview:{" "}
                      <span className="text-emerald-700">
                        {validPreviewCount} valid row(s)
                      </span>{" "}
                      of {parsedPreview.length}
                    </p>
                    {previewUncoveredCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        <AlertTriangle className="h-3 w-3" />
                        {previewUncoveredCount} schedule(s) missing license
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        All schedules covered by active licenses
                      </span>
                    )}
                  </div>

                  {/* Schedule badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {previewLicenseSummary.map((s) => (
                      <span
                        key={s.scheduleType}
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          s.covered
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {s.scheduleType} ({s.count}) ·{" "}
                        {s.covered
                          ? `${s.matchedForm} ✓`
                          : `Needs ${s.requiredForms[0]}`}
                      </span>
                    ))}
                  </div>

                  <div className="max-h-36 overflow-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 text-[#506080]">
                        <tr>
                          <th className="px-2.5 py-1.5">Brand</th>
                          <th className="px-2.5 py-1.5">Salt</th>
                          <th className="px-2.5 py-1.5">Schedule</th>
                          <th className="px-2.5 py-1.5">Qty</th>
                          <th className="px-2.5 py-1.5 text-right">MRP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {parsedPreview.slice(0, 6).map((r, i) => (
                          <tr key={i}>
                            <td className="px-2.5 py-1.5 font-semibold text-[#081d48]">
                              {r.brandName || "—"}
                            </td>
                            <td className="px-2.5 py-1.5 text-[#506080]">
                              {r.genericSalt || "—"}
                            </td>
                            <td className="px-2.5 py-1.5 font-mono text-[10px]">
                              {r.scheduleType}
                            </td>
                            <td className="px-2.5 py-1.5 tabular-nums">
                              {r.stockQty}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                              ₹{r.mrp}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Sync Toggles */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-[#081d48]">
                {importMode === "upsert" && (
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={zeroMissing}
                      onChange={(e) => setZeroMissing(e.target.checked)}
                      className="rounded border-slate-300 text-[#104edf]"
                    />
                    Mark existing medicines <strong>missing</strong> from this
                    CSV as Out of Stock (Qty = 0)
                  </label>
                )}
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={strictLicenseCheck}
                    onChange={(e) => setStrictLicenseCheck(e.target.checked)}
                    className="rounded border-slate-300 text-[#104edf]"
                  />
                  Strictly block import if any drug schedule lacks an active
                  store license
                </label>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {error}
                </div>
              )}
              {importMsg && (
                <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{importMsg}</span>
                  </div>
                  {importWarnings.length > 0 && (
                    <p className="text-[11px] font-medium text-amber-800">
                      License notice:{" "}
                      {importWarnings
                        .map(
                          (w) =>
                            `${w.scheduleType} (${w.count} item${w.count > 1 ? "s" : ""}, add ${w.requiredForms.join(" / ")})`
                        )
                        .join(" · ")}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#081d48] hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCsvImport}
                  disabled={importing || validPreviewCount === 0}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-5 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-60"
                >
                  {importing && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {importMode === "replace"
                    ? `Replace All with ${validPreviewCount}`
                    : importMode === "append"
                      ? `Add ${validPreviewCount} Medicine(s)`
                      : `Sync ${validPreviewCount} Medicine(s)`}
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
