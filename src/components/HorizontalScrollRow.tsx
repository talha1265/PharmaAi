"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface HorizontalScrollRowProps {
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  showArrows?: boolean;
}

export function HorizontalScrollRow({
  children,
  ariaLabel = "Scrollable cards",
  className = "",
  showArrows = true,
}: HorizontalScrollRowProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  function scrollByDir(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  return (
    <div className="group/scroll relative">
      {showArrows && (
        <>
          <button
            type="button"
            onClick={() => scrollByDir(-1)}
            aria-label="Scroll left"
            className="no-print absolute -left-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#081d48] shadow-md backdrop-blur-xs transition hover:border-[#104edf] hover:text-[#104edf] md:group-hover/scroll:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDir(1)}
            aria-label="Scroll right"
            className="no-print absolute -right-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#081d48] shadow-md backdrop-blur-xs transition hover:border-[#104edf] hover:text-[#104edf] md:group-hover/scroll:inline-flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      )}

      <div
        ref={trackRef}
        aria-label={ariaLabel}
        className={`no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1.5 ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
