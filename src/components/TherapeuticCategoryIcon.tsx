"use client";

interface CategoryTheme {
  boxClass: string;
  renderSvg: () => React.ReactNode;
}

function getCategoryTheme(categoryName: string): CategoryTheme {
  const key = categoryName.toLowerCase();

  if (key.includes("cardiac") || key.includes("heart") || key.includes("hypertens") || key.includes("lipid") || key.includes("platelet")) {
    return {
      boxClass: "bg-rose-50 text-rose-600 ring-1 ring-rose-200/70",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M12 20.5s-7.5-4.7-9.2-9.2C1.7 8.4 3.4 5 6.8 5c2 0 3.7 1.1 5.2 2.9C13.5 6.1 15.2 5 17.2 5c3.4 0 5.1 3.4 4 6.3-1.7 4.5-9.2 9.2-9.2 9.2z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 12h2.2l1.4-2.8 2.4 5.2 1.6-3.2 1.2.8h2.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("antibiotic") || key.includes("infection")) {
    return {
      boxClass: "bg-[#eef4ff] text-[#104edf] ring-1 ring-blue-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M10.5 20.5l-7-7a4.95 4.95 0 017-7l7 7a4.95 4.95 0 01-7 7z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path d="M8.5 8.5l7 7" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M16 5v4M14 7h4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("diabet") || key.includes("glucose") || key.includes("insulin")) {
    return {
      boxClass: "bg-sky-50 text-sky-600 ring-1 ring-sky-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M12 3.2C12 3.2 6 10 6 14.5a6 6 0 0012 0C18 10 12 3.2 12 3.2z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 14.8a2.6 2.6 0 002.5 2.7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("respirat") || key.includes("lung") || key.includes("asthma")) {
    return {
      boxClass: "bg-teal-50 text-teal-600 ring-1 ring-teal-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M12 4v6M12 10c-1.5 0-3-1-4.8-1-2.5 0-4.2 2.4-4.2 6.2 0 2.6 1.5 4.3 3.7 4.3 1.9 0 3.3-1.4 3.8-4.5.3-1.8.4-3.5 1.5-5zM12 10c1.5 0 3-1 4.8-1 2.5 0 4.2 2.4 4.2 6.2 0 2.6-1.5 4.3-3.7 4.3-1.9 0-3.3-1.4-3.8-4.5-.3-1.8-.4-3.5-1.5-5z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("gastro") || key.includes("stomach") || key.includes("digest")) {
    return {
      boxClass: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M9 4v3.5c0 1.4-.9 2.3-2 3.1C5 12 4.2 14.5 5.4 17c1 2 3.1 3 5.5 3 3.5 0 6.6-2.5 7.4-6 .8-3.4-1-6.8-4-7.4-1.7-.3-2.8.8-3.1 2.1"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12.5" cy="14" r="1.2" fill="currentColor" />
        </svg>
      ),
    };
  }

  if (key.includes("analgesic") || key.includes("antipyretic") || key.includes("pain") || key.includes("fever")) {
    return {
      boxClass: "bg-amber-50 text-amber-600 ring-1 ring-amber-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M14 14.76V5a2 2 0 10-4 0v9.76a4 4 0 104 0z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="17.5" r="1.6" fill="currentColor" />
          <path d="M12 10v6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ),
    };
  }

  if (key.includes("cold") || key.includes("c/c1") || key.includes("vaccine")) {
    return {
      boxClass: "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M9.5 5L12 7.2 14.5 5M9.5 19l2.5-2.2 2.5 2.2M5.2 10.6L8 10l-.5-2.8M18.8 13.4L16 14l.5 2.8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("endocrine") || key.includes("thyroid") || key.includes("hormone")) {
    return {
      boxClass: "bg-violet-50 text-violet-600 ring-1 ring-violet-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M12 10.5c-1.8-3.3-5.8-4-7-1.2-.9 2.2-.2 6.8 2 8.2 1.8 1.1 3.7-.3 5-2.2 1.3 1.9 3.2 3.3 5 2.2 2.2-1.4 2.9-6 2-8.2-1.2-2.8-5.2-2.1-7 1.2z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M12 4v16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ),
    };
  }

  if (key.includes("vitamin") || key.includes("mineral") || key.includes("nutra") || key.includes("supplement")) {
    return {
      boxClass: "bg-orange-50 text-orange-600 ring-1 ring-orange-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="4.5"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("ayush") || key.includes("ayur") || key.includes("herbal")) {
    return {
      boxClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M19 4C11.5 4 6 8.8 6 15.5c0 1.4.4 2.7 1 3.7 1.1.5 2.3.8 3.6.8 6.4 0 10.4-5.2 10.4-13.2V4h-2z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M5 20c3-3.5 6.5-6.5 11-9"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      ),
    };
  }

  if (key.includes("homeo") || key.includes("homoeo")) {
    return {
      boxClass: "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/80",
      renderSvg: () => (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M9 3h6v3l2 3v10a2 2 0 01-2 2H9a2 2 0 01-2-2V9l2-3V3z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M9 13h6M12 10.5v5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      ),
    };
  }

  return {
    boxClass: "bg-[#eef4ff] text-[#104edf] ring-1 ring-blue-200/80",
    renderSvg: () => (
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
        <rect
          x="4"
          y="4"
          width="16"
          height="16"
          rx="4"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M12 8.5v7M8.5 12h7"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  };
}

export function TherapeuticCategoryIcon({ category }: { category: string }) {
  const theme = getCategoryTheme(category);
  return (
    <div
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${theme.boxClass}`}
    >
      {theme.renderSvg()}
    </div>
  );
}
