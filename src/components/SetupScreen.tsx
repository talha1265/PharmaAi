"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  ShieldCheck,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";

interface SetupScreenProps {
  configured: boolean;
  error?: string;
}

export function SetupScreen({ configured, error }: SetupScreenProps) {
  const router = useRouter();
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const [seedErr, setSeedErr] = useState<string | null>(null);

  async function handleInitialize() {
    setSeeding(true);
    setSeedErr(null);
    try {
      const res = await fetch("/api/admin/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setSeedErr(data.error || "Failed to initialize database.");
      } else {
        setSeedMsg(
          `Store initialized! Admin email: ${data.adminEmail}. Redirecting...`
        );
        setTimeout(() => {
          router.refresh();
        }, 900);
      }
    } catch {
      setSeedErr("Network error while initializing store.");
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700">
              FSDA/OC/2026-27/3208
            </p>
            <h1 className="text-xl font-bold text-slate-900">
              UP FSDA Pharmacy Compliance Portal Setup
            </h1>
          </div>
        </div>

        {!configured ? (
          <div className="mt-6 space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Neon PostgreSQL is not connected yet</p>
                <p className="mt-1 text-amber-800">
                  Add your Neon <code className="font-mono font-semibold">DATABASE_URL</code>{" "}
                  to <code className="font-mono font-semibold">.env.local</code>, push the
                  schema, and seed your store.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-950 p-5 text-xs text-slate-200 font-mono">
              <div className="flex items-center gap-2 text-slate-400">
                <Terminal className="h-4 w-4" />
                <span>Setup Commands</span>
              </div>
              <p className="text-teal-300"># 1. Copy environment template</p>
              <p>cp .env.example .env.local</p>
              <p className="mt-2 text-teal-300">
                # 2. Paste your Neon DATABASE_URL in .env.local, then push schema
              </p>
              <p>npm run db:push</p>
              <p className="mt-2 text-teal-300">
                # 3. Seed initial store, Form 20/21 licenses, pharmacists & stock
              </p>
              <p>npm run db:seed</p>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div>
                <p className="font-semibold">Neon Database Connected</p>
                <p className="mt-1 text-teal-800">
                  {error
                    ? `Database message: ${error}. Make sure you ran "npm run db:push" first.`
                    : "Your database is connected, but no pharmacy store record exists yet."}
                </p>
              </div>
            </div>

            {seedErr && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {seedErr}
              </div>
            )}
            {seedMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{seedMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleInitialize}
              disabled={seeding}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              {seeding ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Initializing Store & Seeding Demo Data...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Initialize Store & Seed FSDA Demo Data
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
