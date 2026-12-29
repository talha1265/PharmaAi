import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/500.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/noto-sans-devanagari/700.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "UP FSDA Compliance Portal | FSDA/OC/2026-27/3208",
  description:
    "Public Digital Compliance & Weekly Medicine Stock Transparency Portal pursuant to Uttar Pradesh Food Safety & Drug Administration (UP FSDA) Circular FSDA/OC/2026-27/3208.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f8f9fb] text-slate-900 antialiased selection:bg-slate-200 selection:text-slate-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
