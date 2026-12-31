"use client";

import { useState } from "react";

interface StoreBrandLogoProps {
  logoUrl?: string | null;
  storeName: string;
  sizeClass?: string;
  svgColorClass?: string;
}

export function StoreBrandLogo({
  logoUrl,
  storeName,
  sizeClass = "h-9 w-9 lg:h-10 lg:w-10",
  svgColorClass = "text-[#104edf]",
}: StoreBrandLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmed = logoUrl?.trim() || "";
  const showCustom = Boolean(trimmed) && failedUrl !== trimmed;

  if (showCustom) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={trimmed}
        src={trimmed}
        alt={`${storeName} logo`}
        decoding="async"
        onError={() => setFailedUrl(trimmed)}
        className={`${sizeClass} shrink-0 rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 shadow-2xs`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 44 44"
      className={`${sizeClass} shrink-0 ${svgColorClass}`}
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
  );
}
