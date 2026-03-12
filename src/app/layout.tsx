import type { Metadata } from "next";
import { Barlow_Condensed, IBM_Plex_Mono, Geist } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/nav-bar";
import { Providers } from "@/providers";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const barlow = Barlow_Condensed({
  subsets: ["latin"],
  variable: "--font-barlow",
  weight: ["700", "900"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-ibm-mono",
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "KilnSpec",
  description:
    "AI-assisted product blueprints with a three-panel workspace and live PRD output.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className={`${barlow.variable} ${mono.variable}`}>
        <Providers>
          <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <NavBar />
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
