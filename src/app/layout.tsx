import type { Metadata } from "next";
import { IBM_Plex_Mono, Syne } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/nav-bar";
import { Providers } from "@/providers";

const display = Syne({
  subsets: ["latin"],
  variable: "--font-display",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-ibm-mono",
  weight: ["400", "500", "600"],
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
    <html lang="en">
      <body className={`${display.variable} ${mono.variable}`}>
        <Providers>
          <div className="min-h-screen bg-[color:var(--background)] text-[color:var(--foreground)]">
            <NavBar />
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
