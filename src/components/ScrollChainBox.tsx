"use client";

import { useEffect, useRef, useState } from "react";

interface ScrollChainBoxProps {
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
  onReachEndChange?: (atEnd: boolean, hasOverflow: boolean) => void;
}

/**
 * Pure GPU-composited scrollable container:
 * uses passive boundary tracking + native CSS overscroll-auto so scrolling stays
 * 60fps smooth and naturally hands scroll to the page once top/bottom is reached.
 */
export function ScrollChainBox({
  children,
  className = "",
  wrapperClassName = "",
  onReachEndChange,
}: ScrollChainBoxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const callbackRef = useRef(onReachEndChange);
  callbackRef.current = onReachEndChange;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function syncBounds() {
      if (!el) return;
      const overflow = el.scrollHeight > el.clientHeight + 2;
      const reachedEnd =
        !overflow || el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setHasOverflow(overflow);
      setAtEnd(reachedEnd);
      callbackRef.current?.(reachedEnd, overflow);
    }

    syncBounds();

    const ro = new ResizeObserver(syncBounds);
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }

    el.addEventListener("scroll", syncBounds, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", syncBounds);
    };
  }, []);

  return (
    <div className={`relative ${wrapperClassName}`}>
      <div
        ref={containerRef}
        className={`premium-scrollbar overscroll-auto ${className}`}
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {children}
      </div>

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-white via-white/75 to-transparent transition-opacity duration-200 ${
          hasOverflow && !atEnd ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
