"use client";

import { useEffect, useRef, useState } from "react";

interface LazyMountProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  minHeight?: number;
  rootMargin?: string;
  className?: string;
}

/**
 * Defers mounting of heavy below-the-fold sections (and triggers their
 * next/dynamic chunk fetch) only once the placeholder nears the viewport.
 */
export function LazyMount({
  children,
  fallback,
  minHeight = 320,
  rootMargin = "320px 0px",
  className = "",
}: LazyMountProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setMounted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted, rootMargin]);

  if (mounted) {
    return <>{children}</>;
  }

  return (
    <div
      ref={hostRef}
      style={{ minHeight }}
      className={className}
      aria-busy="true"
    >
      {fallback ?? (
        <div
          style={{ minHeight }}
          className="skeleton-shimmer w-full rounded-2xl border border-slate-200/80"
        />
      )}
    </div>
  );
}
