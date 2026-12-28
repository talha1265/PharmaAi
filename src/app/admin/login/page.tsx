"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileBadge2,
  UserCheck,
  PackageCheck,
  QrCode,
} from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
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

  return (
    <div className="grid min-h-screen bg-[#f6f8fa] lg:grid-cols-12">
      {/* Left Brand / Compliance Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-900 p-10 text-white lg:col-span-5 lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-teal-100 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
            UP FSDA • FSDA/OC/2026-27/3208
          </div>

          <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight">
            Pharmacy Digital Compliance Console
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-teal-100/85">
            Keep your retail medical store or hospital pharmacy continuously
            inspection-ready under Uttar Pradesh Food Safety &amp; Drug
            Administration transparency guidelines.
          </p>
        </div>

        <div className="relative space-y-4">
          {[
            {
              icon: <FileBadge2 className="h-4 w-4 text-teal-300" />,
              title: "Statutory Drug Licenses",
              desc: "Form 20, Form 21, 20B & 21B validity tracking with scan copies",
            },
            {
              icon: <UserCheck className="h-4 w-4 text-teal-300" />,
              title: "UPPC Pharmacist Roster",
              desc: "Registered photo, UPPC ID, shifts & active on-duty controls",
            },
            {
              icon: <PackageCheck className="h-4 w-4 text-teal-300" />,
              title: "Weekly Stock Register",
              desc: "Inline stock updates, bulk CSV import & timestamped audit log",
            },
            {
              icon: <QrCode className="h-4 w-4 text-teal-300" />,
              title: "Counter QR Standee Studio",
              desc: "Print-ready bilingual A4/A5 standee & SVG/PNG QR export",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs"
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                {item.icon}
              </div>
              <div>
                <p className="text-xs font-bold text-white">{item.title}</p>
                <p className="mt-0.5 text-xs text-teal-100/75">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="relative text-xs text-teal-200/60">
          Zero E-Commerce • Direct Public &amp; Drug Inspector Verification
        </p>
      </aside>

      {/* Right Sign-In Column */}
      <main className="bg-clinical-grid flex flex-col items-center justify-center px-4 py-12 lg:col-span-7">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center lg:text-left">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-700 text-white shadow-sm lg:mx-0 lg:hidden">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-teal-700 lg:mt-0">
              Authorized Access Only
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Sign in to Admin Panel
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage licenses, UPPC pharmacists, and weekly medicine stock.
            </p>
          </div>

          <div className="card-premium rounded-3xl p-7">
            {health && !health.configured && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <strong>Neon DB Not Configured:</strong> Set{" "}
                <code className="font-mono font-semibold">DATABASE_URL</code> in{" "}
                <code className="font-mono font-semibold">.env.local</code>{" "}
                before signing in.
              </div>
            )}

            {health &&
              health.configured &&
              health.connected &&
              !health.seeded && (
                <div className="mb-5 space-y-2.5 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
                  <p className="font-semibold">
                    Database connected, but no store is initialized yet.
                  </p>
                  <button
                    type="button"
                    onClick={handleSeed}
                    disabled={seeding}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {seeding ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Initialize Store &amp; Create Admin Account
                  </button>
                </div>
              )}

            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Admin Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@balajimedicos.in"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 transition focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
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
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 transition focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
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

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In to Admin Panel"
                )}
              </button>
            </form>
          </div>

          <div className="flex items-center justify-between text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-semibold text-slate-600 transition hover:text-teal-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Public Compliance Portal
            </Link>
            <span className="text-slate-400">Encrypted JWT Session</span>
          </div>
        </div>
      </main>
    </div>
  );
}
