function Shimmer({
  className = "",
  blue = false,
}: {
  className?: string;
  blue?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`${blue ? "skeleton-shimmer-blue" : "skeleton-shimmer"} ${className}`}
    />
  );
}

function PublicSkeletonShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading pharmacy portal"
      className="flex min-h-screen flex-col bg-[#f7f8fb] pb-24 text-[#081d48] md:pb-0"
    >
      {/* Top animated progress accent */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-[#dbe6fe]/60">
        <div className="animate-progress-slide h-full w-1/2 rounded-full bg-gradient-to-r from-[#104edf] via-[#38bdf8] to-[#104edf]" />
      </div>

      {/* Top Regulatory Strip Skeleton */}
      <div className="border-b border-slate-200/70 bg-[#f6f8fc]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-10">
          <Shimmer className="h-3 w-52 rounded-full" />
          <Shimmer className="hidden h-3 w-36 rounded-full sm:block" />
        </div>
      </div>

      {/* Header Skeleton matching exact 76px height */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2.5">
            <Shimmer blue className="h-9 w-9 rounded-xl lg:h-10 lg:w-10" />
            <Shimmer className="h-5 w-40 rounded-lg sm:w-52" />
          </div>

          <div className="hidden items-center gap-6 md:flex">
            <Shimmer className="h-4 w-12 rounded-full" />
            <Shimmer className="h-4 w-16 rounded-full" />
            <Shimmer className="h-4 w-20 rounded-full" />
            <Shimmer className="h-4 w-14 rounded-full" />
          </div>

          <div className="flex items-center gap-2">
            <Shimmer className="h-9 w-16 rounded-full" />
            <Shimmer className="h-9 w-9 rounded-full lg:w-28" />
            <Shimmer blue className="h-9 w-9 rounded-full sm:w-24 lg:h-10 lg:w-28" />
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>

      {/* Mobile Bottom Nav Skeleton */}
      <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 gap-2 rounded-t-2xl border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md md:hidden">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 py-0.5">
            <Shimmer className="h-6 w-6 rounded-lg" />
            <Shimmer className="h-2.5 w-10 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomePageSkeleton() {
  return (
    <PublicSkeletonShell>
      {/* Storefront Banner + Curved White Arch */}
      <div className="relative w-full overflow-hidden bg-[#dce8ff]">
        <Shimmer blue className="h-[220px] w-full sm:h-[320px] lg:h-[360px]" />
        <svg
          viewBox="0 0 1000 50"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px left-0 h-[6vw] min-h-[26px] w-full sm:h-[4vw]"
        >
          <path fill="#ffffff" d="M0 0Q500 96 1000 0V50H0Z" />
        </svg>
      </div>

      {/* Hero Typography + Search + CTAs Skeleton */}
      <section className="animate-enter bg-white px-4 pb-12 pt-8 text-center sm:px-6 sm:pb-16 sm:pt-12">
        <div className="mx-auto flex max-w-4xl flex-col items-center">
          <Shimmer blue className="h-3.5 w-56 rounded-full" />
          <Shimmer className="mt-4 h-10 w-[85%] max-w-xl rounded-2xl sm:h-14" />
          <Shimmer blue className="mt-2.5 h-10 w-[70%] max-w-md rounded-2xl sm:h-14" />
          <Shimmer className="mt-5 h-4 w-[90%] max-w-lg rounded-full" />
          <Shimmer className="mt-2 h-3.5 w-[72%] max-w-md rounded-full" />

          {/* Search Pill Skeleton */}
          <div className="mt-7 flex w-full max-w-xl items-center gap-2 rounded-full border border-slate-200/80 bg-[#f8faff] p-2">
            <Shimmer className="ml-2 h-5 w-5 rounded-full" />
            <Shimmer className="h-5 flex-1 rounded-full" />
            <Shimmer blue className="h-9 w-28 rounded-full" />
          </div>

          {/* CTA Buttons Skeleton */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Shimmer blue className="h-11 w-44 rounded-full" />
            <Shimmer className="h-11 w-40 rounded-full" />
            <Shimmer className="h-11 w-32 rounded-full" />
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-6">
            <Shimmer className="h-3.5 w-32 rounded-full" />
            <Shimmer className="h-3.5 w-36 rounded-full" />
            <Shimmer className="h-3.5 w-36 rounded-full" />
          </div>
        </div>
      </section>

      <main className="w-full flex-1 bg-[#f7f8fb] py-8 sm:py-12">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:space-y-12 sm:px-6">
          {/* 1. Store Disclosure Strip Skeleton */}
          <section className="animate-enter-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#f8faff] px-5 py-3.5 sm:px-6">
              <Shimmer className="h-4 w-56 rounded-lg" />
              <Shimmer className="h-5 w-28 rounded-full" />
            </div>
            <div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="space-y-2.5 p-5 sm:p-6">
                  <Shimmer className="h-3 w-20 rounded-full" />
                  <Shimmer className="h-4 w-36 rounded-lg" />
                  <Shimmer className="h-3 w-28 rounded-full" />
                </div>
              ))}
            </div>
          </section>

          {/* 2. Statutory Drug Licenses Skeleton (matches moved position) */}
          <section className="animate-enter-2 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <Shimmer blue className="h-10 w-10 rounded-xl" />
                <div className="space-y-1.5">
                  <Shimmer className="h-4 w-44 rounded-lg" />
                  <Shimmer className="h-3 w-64 rounded-full" />
                </div>
              </div>
              <Shimmer className="h-8 w-44 rounded-full" />
            </div>
            <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-2">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="space-y-4 rounded-2xl border border-slate-200/80 p-5"
                >
                  <div className="flex justify-between">
                    <Shimmer blue className="h-6 w-20 rounded-full" />
                    <Shimmer className="h-6 w-24 rounded-full" />
                  </div>
                  <Shimmer className="h-5 w-4/5 rounded-lg" />
                  <Shimmer className="h-20 w-full rounded-xl" />
                  <Shimmer blue className="h-9 w-full rounded-full" />
                </div>
              ))}
            </div>
          </section>

          {/* 3. Clinical Guarantees Photo Cards Skeleton */}
          <section className="animate-enter-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
              >
                <Shimmer blue className="h-36 w-full" />
                <div className="space-y-2 p-5">
                  <Shimmer className="h-4 w-36 rounded-lg" />
                  <Shimmer className="h-3 w-full rounded-full" />
                  <Shimmer className="h-3 w-4/5 rounded-full" />
                </div>
              </div>
            ))}
          </section>

          {/* 3. Pharmacists Highlight Card Skeleton */}
          <section className="animate-enter-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <Shimmer blue className="h-10 w-10 rounded-xl" />
                <div className="space-y-1.5">
                  <Shimmer className="h-4 w-44 rounded-lg" />
                  <Shimmer className="h-3 w-60 rounded-full" />
                </div>
              </div>
              <Shimmer className="h-8 w-44 rounded-full" />
            </div>
            <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-2">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="space-y-4 rounded-2xl border border-slate-200/80 p-5"
                >
                  <div className="flex items-start gap-4">
                    <Shimmer className="h-16 w-16 rounded-2xl" />
                    <div className="flex-1 space-y-2">
                      <Shimmer className="h-4 w-36 rounded-lg" />
                      <Shimmer className="h-3 w-28 rounded-full" />
                      <Shimmer blue className="h-5 w-28 rounded-full" />
                    </div>
                  </div>
                  <Shimmer className="h-20 w-full rounded-xl" />
                </div>
              ))}
            </div>
          </section>

          {/* 4. Live Stock List Card Skeleton */}
          <section className="animate-enter-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#f8faff] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <Shimmer blue className="h-10 w-10 rounded-xl" />
                <div className="space-y-1.5">
                  <Shimmer className="h-4 w-48 rounded-lg" />
                  <Shimmer className="h-3 w-64 rounded-full" />
                </div>
              </div>
              <div className="flex gap-2">
                <Shimmer className="h-9 w-28 rounded-full" />
                <Shimmer blue className="h-9 w-36 rounded-full" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 sm:px-6">
              <Shimmer className="h-10 w-full max-w-md rounded-full" />
              <Shimmer className="hidden h-7 w-28 rounded-full sm:block" />
            </div>

            <div className="divide-y divide-slate-100">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
                >
                  <div className="space-y-1.5">
                    <Shimmer className="h-4 w-40 rounded-lg sm:w-52" />
                    <Shimmer className="h-3 w-28 rounded-full" />
                  </div>
                  <Shimmer className="hidden h-3.5 w-36 rounded-full md:block" />
                  <Shimmer className="hidden h-6 w-20 rounded-full md:block" />
                  <Shimmer className="h-6 w-24 rounded-full" />
                  <Shimmer className="h-5 w-16 rounded-lg" />
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </PublicSkeletonShell>
  );
}

export function StockPageSkeleton() {
  return (
    <PublicSkeletonShell>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-7 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
        {/* Header Card */}
        <div className="animate-enter rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2.5">
              <Shimmer className="h-3.5 w-32 rounded-full" />
              <div className="flex items-center gap-3">
                <Shimmer blue className="h-11 w-11 rounded-xl" />
                <div className="space-y-1.5">
                  <Shimmer className="h-6 w-52 rounded-lg sm:w-64" />
                  <Shimmer className="h-3.5 w-44 rounded-full sm:w-80" />
                </div>
              </div>
            </div>
            <Shimmer blue className="h-9 w-32 rounded-full" />
          </div>
        </div>

        {/* Inventory Container */}
        <section className="animate-enter-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="space-y-4 border-b border-slate-200/80 p-5 sm:px-6">
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4].map((i) => (
                <Shimmer key={i} className="h-8 w-28 rounded-full" />
              ))}
            </div>
            <div className="grid gap-3 md:grid-cols-12">
              <Shimmer className="h-10 rounded-xl md:col-span-5" />
              <Shimmer className="h-10 rounded-xl md:col-span-2" />
              <Shimmer className="h-10 rounded-xl md:col-span-2" />
              <Shimmer className="h-10 rounded-xl md:col-span-3" />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
              >
                <div className="space-y-1.5">
                  <Shimmer className="h-4 w-44 rounded-lg" />
                  <Shimmer className="h-3 w-32 rounded-full" />
                </div>
                <Shimmer className="hidden h-3.5 w-40 rounded-full md:block" />
                <Shimmer className="hidden h-6 w-20 rounded-full lg:block" />
                <Shimmer className="h-6 w-24 rounded-full" />
                <Shimmer className="h-5 w-16 rounded-lg" />
              </div>
            ))}
          </div>
        </section>
      </main>
    </PublicSkeletonShell>
  );
}

export function LicensesPageSkeleton() {
  return (
    <PublicSkeletonShell>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-7 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
        <div className="animate-enter rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2.5">
              <Shimmer className="h-3.5 w-32 rounded-full" />
              <div className="flex items-center gap-3">
                <Shimmer blue className="h-11 w-11 rounded-xl" />
                <div className="space-y-1.5">
                  <Shimmer className="h-6 w-48 rounded-lg sm:w-64" />
                  <Shimmer className="h-3.5 w-60 rounded-full sm:w-80" />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Shimmer className="h-9 w-28 rounded-full" />
              <Shimmer blue className="h-9 w-44 rounded-full" />
            </div>
          </div>
        </div>

        <div className="animate-enter-1 grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
            >
              <div className="flex items-center justify-between">
                <Shimmer blue className="h-6 w-24 rounded-full" />
                <Shimmer className="h-6 w-28 rounded-full" />
              </div>
              <Shimmer className="h-5 w-4/5 rounded-lg" />
              <Shimmer className="h-24 w-full rounded-xl" />
              <Shimmer className="h-2 w-full rounded-full" />
              <div className="flex items-center justify-between pt-2">
                <Shimmer className="h-4 w-44 rounded-full" />
                <Shimmer blue className="h-9 w-36 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </PublicSkeletonShell>
  );
}

export function PharmacistsPageSkeleton() {
  return (
    <PublicSkeletonShell>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-7 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-10">
        <div className="animate-enter rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2.5">
              <Shimmer className="h-3.5 w-32 rounded-full" />
              <div className="flex items-center gap-3">
                <Shimmer blue className="h-11 w-11 rounded-xl" />
                <div className="space-y-1.5">
                  <Shimmer className="h-6 w-52 rounded-lg sm:w-64" />
                  <Shimmer className="h-3.5 w-56 rounded-full sm:w-72" />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Shimmer className="h-9 w-28 rounded-full" />
              <Shimmer blue className="h-9 w-36 rounded-full" />
            </div>
          </div>
        </div>

        <div className="animate-enter-1 grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(8,29,72,0.04)]"
            >
              <div className="flex items-start gap-4">
                <Shimmer className="h-16 w-16 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <div className="flex justify-between gap-2">
                    <Shimmer className="h-5 w-36 rounded-lg" />
                    <Shimmer className="h-5 w-24 rounded-full" />
                  </div>
                  <Shimmer className="h-3.5 w-32 rounded-full" />
                  <Shimmer blue className="h-5 w-28 rounded-full" />
                </div>
              </div>
              <Shimmer className="h-24 w-full rounded-xl" />
              <div className="flex justify-between border-t border-slate-100 pt-3">
                <Shimmer className="h-3.5 w-32 rounded-full" />
                <Shimmer className="h-3.5 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </PublicSkeletonShell>
  );
}

export function AdminPageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading admin panel"
      className="min-h-screen bg-[#f7f8fb] pb-24 md:pb-10"
    >
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-[#dbe6fe]/60">
        <div className="animate-progress-slide h-full w-1/2 rounded-full bg-gradient-to-r from-[#104edf] via-[#38bdf8] to-[#104edf]" />
      </div>

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Shimmer blue className="h-8 w-8 rounded-lg" />
            <div className="space-y-1.5">
              <Shimmer className="h-4 w-44 rounded-lg" />
              <Shimmer className="h-3 w-36 rounded-full" />
            </div>
          </div>
          <div className="flex gap-2">
            <Shimmer className="h-9 w-28 rounded-full" />
            <Shimmer className="h-9 w-24 rounded-full" />
          </div>
        </div>
        <div className="mx-auto flex max-w-6xl gap-2 border-t border-slate-100 px-4 py-2.5 sm:px-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Shimmer key={i} className="h-8 w-24 shrink-0 rounded-full" />
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="animate-enter rounded-2xl border border-slate-200/90 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <Shimmer className="h-5 w-48 rounded-lg" />
              <Shimmer className="h-3.5 w-64 rounded-full" />
            </div>
            <div className="flex gap-2">
              <Shimmer className="h-9 w-36 rounded-full" />
              <Shimmer blue className="h-9 w-32 rounded-full" />
            </div>
          </div>
        </div>

        <div className="animate-enter-1 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5"
            >
              <Shimmer className="h-3 w-24 rounded-full" />
              <Shimmer className="h-7 w-20 rounded-lg" />
              <Shimmer className="h-3 w-28 rounded-full" />
            </div>
          ))}
        </div>

        <div className="animate-enter-2 grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-5">
            <Shimmer className="mx-auto h-40 w-40 rounded-full" />
            <div className="mt-5 space-y-2.5">
              <Shimmer className="h-3.5 w-full rounded-full" />
              <Shimmer className="h-3.5 w-4/5 rounded-full" />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-7">
            <Shimmer className="h-5 w-44 rounded-lg" />
            <div className="mt-5 space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <Shimmer key={i} className="h-9 w-full rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
