"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import * as React from "react";
import { SignedIn, SignedOut } from "@/components/auth-provider";
import { UserMenu } from "@/components/user-menu";

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="h-8 w-8" />;
  }

  return (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="flex h-8 w-8 items-center justify-center border border-[var(--border-strong)] bg-transparent text-[var(--text-muted)] transition hover:border-[var(--border-focus)] hover:text-[var(--text-primary)]"
      aria-label="Toggle theme"
    >
      {theme === "dark" ? <Sun size={13} /> : <Moon size={13} />}
    </button>
  );
}

export function NavBar() {
  const pathname = usePathname();
  const isWorkspace =
    pathname.startsWith("/blueprint/") && !pathname.endsWith("/new");

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <nav className="flex h-12 w-full items-center justify-between gap-4 px-5">
        <Link className="flex items-center gap-3" href="/">
          <span className="font-[family-name:var(--font-barlow)] text-base font-black uppercase tracking-wider text-[var(--text-primary)]">
            KilnSpec
          </span>
          {!isWorkspace && (
            <span className="hidden text-[10px] uppercase tracking-wider text-[var(--text-muted)] sm:block">
              Product blueprints
            </span>
          )}
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          <SignedOut>
            <Link
              className="border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--text-primary)] transition hover:border-[var(--border-focus)] hover:text-[var(--accent)]"
              href="/auth/sign-in"
            >
              Sign in
            </Link>
            <Link
              className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90"
              href="/auth/sign-up"
            >
              Sign up
            </Link>
          </SignedOut>

          <SignedIn>
            <Link
              href="/dashboard"
              className="hidden px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--text-muted)] transition hover:text-[var(--text-primary)] sm:block"
            >
              Dashboard
            </Link>
            <UserMenu />
          </SignedIn>
        </div>
      </nav>
    </header>
  );
}
