"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface HorizontalScrollRowProps {
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  showArrows?: boolean;
  fadeFrom?: "white" | "surface";
}

export function HorizontalScrollRow({
  children,
  ariaLabel = "Scrollable cards",
  className = "",
  showArrows = true,
}: HorizontalScrollRowProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(maxScroll - el.scrollLeft > 8);
    setScrollRatio(maxScroll > 4 ? Math.min(1, el.scrollLeft / maxScroll) : 0);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = trackRef.current;
    if (!el) return;

    const ro = new ResizeObserver(() => updateScrollState());
    ro.observe(el);
    window.addEventListener("resize", updateScrollState, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, children]);

  function scrollByDir(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  const hasOverflow = canScrollLeft || canScrollRight;

  return (
    <div className="group/scroll relative">
      {/* Floating Desktop Edge Arrows */}
      {showArrows && canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByDir(-1)}
          aria-label="Scroll left"
          className="no-print absolute left-1 top-[44%] z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#081d48] shadow-md backdrop-blur-xs transition hover:border-[#104edf] hover:text-[#104edf] sm:inline-flex"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      {showArrows && canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByDir(1)}
          aria-label="Scroll right"
          className="no-print absolute right-1 top-[44%] z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-blue-200 bg-white/95 text-[#104edf] shadow-md backdrop-blur-xs transition hover:bg-[#104edf] hover:text-white sm:inline-flex"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      <div
        ref={trackRef}
        onScroll={updateScrollState}
        aria-label={ariaLabel}
        className={`no-scrollbar flex snap-x snap-mandatory items-stretch gap-3.5 overflow-x-auto scroll-smooth pb-2 pt-1 sm:gap-4 ${className}`}
      >
        {children}
      </div>

      {/* Responsive Touch & Desktop Controls Bar */}
      {showArrows && hasOverflow && (
        <div className="no-print mt-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200/80">
              <div
                className="h-full rounded-full bg-[#104edf] transition-all duration-150"
                style={{
                  width: "42%",
                  transform: `translateX(${Math.round(scrollRatio * 138)}%)`,
                }}
              />
            </div>
            <span className="text-[11px] font-semibold text-[#506080]">
              {canScrollRight ? "Swipe for more →" : "All viewed"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canScrollLeft}
              onClick={() => scrollByDir(-1)}
              aria-label="Previous card"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#081d48] transition hover:border-[#104edf] hover:text-[#104edf] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!canScrollRight}
              onClick={() => scrollByDir(1)}
              aria-label="Next card"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-blue-200 bg-[#eef4ff] text-[#104edf] transition hover:bg-[#104edf] hover:text-white disabled:border-slate-200 disabled:bg-white disabled:text-slate-400 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
