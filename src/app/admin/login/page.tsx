"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Mail,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedSeconds, setLockedSeconds] = useState<number | null>(null);
  const [health, setHealth] = useState<{
    configured: boolean;
    connected: boolean;
    seeded: boolean;
  } | null>(null);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (!lockedSeconds || lockedSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockedSeconds((s) => (s && s > 1 ? s - 1 : null));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedSeconds]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (lockedSeconds && lockedSeconds > 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        if (res.status === 429 && typeof data.retryAfterSeconds === "number") {
          setLockedSeconds(data.retryAfterSeconds);
        }
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSeed() {
    setSeeding(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to initialize store.");
      } else {
        setHealth({ configured: true, connected: true, seeded: true });
        if (data.adminEmail) setEmail(data.adminEmail);
      }
    } catch {
      setError("Failed to initialize database.");
    } finally {
      setSeeding(false);
    }
  }

  const lockedMinutes = lockedSeconds ? Math.floor(lockedSeconds / 60) : 0;
  const lockedRemSec = lockedSeconds ? lockedSeconds % 60 : 0;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7f8fb] px-4 py-12 text-[#081d48]">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff]">
            <svg
              viewBox="0 0 44 44"
              className="h-7 w-7 text-[#104edf]"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M14 4Q14 1 17 1H27Q30 1 30 4V14H40Q43 14 43 17V27Q43 30 40 30H30V40Q30 43 27 43H17Q14 43 14 40V30H4Q1 30 1 27V17Q1 14 4 14H14Z"
              />
              <path
                fill="white"
                d="M22 30L14 22C9 16 17 11 22 17C27 11 35 16 30 22Z"
              />
            </svg>
          </div>
          <p className="inline-flex items-center gap-1 rounded-full bg-[#eef4ff] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#104edf]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Protected Store Admin
          </p>
          <h1 className="text-xl font-extrabold tracking-tight text-[#081d48]">
            Pharmacy Admin Sign In
          </h1>
          <p className="text-xs text-[#506080]">
            Manage store licenses, pharmacists, and weekly stock
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.05)]">
          {health && !health.configured && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Neon DB Not Configured:</strong> Set{" "}
              <code className="font-mono font-semibold">DATABASE_URL</code> in{" "}
              <code className="font-mono font-semibold">.env.local</code>.
            </div>
          )}

          {health &&
            health.configured &&
            health.connected &&
            !health.seeded && (
              <div className="mb-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                <p className="font-medium">
                  Database connected, but no store is initialized yet.
                </p>
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#104edf] px-3.5 py-1.5 font-semibold text-white hover:brightness-95 disabled:opacity-60"
                >
                  {seeding ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Initialize Store
                </button>
              </div>
            )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">{error}</p>
                {lockedSeconds && lockedSeconds > 0 && (
                  <p className="mt-1 font-mono text-[11px] font-semibold">
                    Retry in {lockedMinutes}:
                    {String(lockedRemSec).padStart(2, "0")}
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-[#081d48] focus:border-[#104edf] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-[#081d48] focus:border-[#104edf] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#506080] select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-[#104edf] focus:ring-[#104edf]"
              />
              <span>Keep me signed in for 7 days on this trusted device</span>
            </label>

            <button
              type="submit"
              disabled={loading || Boolean(lockedSeconds && lockedSeconds > 0)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#104edf] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <p className="mt-4 border-t border-slate-100 pt-3 text-center text-[11px] text-slate-400">
            Brute-force lockout &amp; HttpOnly session encryption active
          </p>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Public Store Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
