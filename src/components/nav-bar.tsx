"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignedIn, SignedOut } from "@/components/auth-provider";
import { UserMenu } from "@/components/user-menu";

export function NavBar() {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  return (
    <header className="sticky top-0 z-50 border-b-2 border-[var(--border-strong)] bg-[var(--bg-primary)]">
      <nav
        className={`flex h-14 w-full items-center justify-between gap-4 px-6 ${
          isLanding ? "mx-auto max-w-[1440px] px-12" : ""
        }`}
      >
        <Link className="flex items-center gap-2" href="/">
          <span className="font-[family-name:var(--font-barlow)] text-lg font-black uppercase tracking-[0.04em] leading-none text-[var(--text-primary)]">
            KilnSpec
          </span>
          {!isLanding && (
            <span className="font-[family-name:var(--font-ibm-mono)] text-[13px] uppercase tracking-[0.06em] leading-none text-[var(--text-muted)]">
              Dashboard
            </span>
          )}
        </Link>

        <div className="flex items-center gap-3">
          <SignedOut>
            <Link
              className="border-2 border-[var(--border-strong)] bg-transparent px-4 py-2 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
              href="/auth/sign-in"
            >
              Sign in
            </Link>
            <Link
              className="border-2 border-[var(--accent)] bg-[var(--accent)] px-4 py-2 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
              href="/auth/sign-up"
            >
              Sign up
            </Link>
          </SignedOut>

          <SignedIn>
            <UserMenu />
          </SignedIn>
        </div>
      </nav>
    </header>
  );
}
