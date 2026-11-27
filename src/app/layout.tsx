import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kestrel Provisions · Supply Chain Control Tower",
  description:
    "Executive Supply Chain Control Tower — Service, Cold Chain, Financial Leakage, BazaarPulse Price Position & Agentic Ask-Anything",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0b101b] text-slate-100 selection:bg-sky-500/30">
        {children}
      </body>
    </html>
  );
}
