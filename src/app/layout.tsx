import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Roboto_Mono } from "next/font/google";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { AuthProvider } from "@/lib/auth/context";
import "./globals.css";

// Prevent FontAwesome from dynamically inserting <style> tags on every render
config.autoAddCss = false;

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = Roboto_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kestrel Control Tower · Supply Chain Intelligence",
  description:
    "Google Workspace-inspired Executive Control Tower — Service, Cold Chain, Financial Leakage, BazaarPulse Price Position & AI Assistant",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-[#f8fafd] text-[#202124] font-sans antialiased selection:bg-[#e8f0fe] selection:text-[#1a73e8]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
