"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrCodeDisplayProps {
  url: string;
  size?: number;
  className?: string;
}

export function QrCodeDisplay({
  url,
  size = 200,
  className = "",
}: QrCodeDisplayProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toString(url || "https://example.com", {
      type: "svg",
      width: size,
      margin: 1,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
      errorCorrectionLevel: "M",
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup("");
      });
    return () => {
      active = false;
    };
  }, [url, size]);

  if (!svgMarkup) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-xs text-slate-400 ${className}`}
      >
        Generating QR...
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-2 ${className}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
