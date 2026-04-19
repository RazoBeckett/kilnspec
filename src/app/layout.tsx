import type { Metadata } from "next";
import { Barlow_Condensed, Geist, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/nav-bar";
import { cn } from "@/lib/utils";
import { Providers } from "@/providers";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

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
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("font-sans", geist.variable)}
    >
      <body className={`${barlow.variable} ${mono.variable}`}>
        <Providers>
          <div className="flex min-h-screen flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <NavBar />
            <div className="min-h-0 flex-1">{children}</div>
          </div>
        </Providers>
      </body>
    </html>
  );
}
