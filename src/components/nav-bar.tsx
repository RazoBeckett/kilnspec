"use client";

import { SignedIn, SignedOut, UserButton } from "@daveyplate/better-auth-ui";
import Link from "next/link";

export function NavBar() {
  return (
    <header className="sticky top-0 z-50 border-b-2 border-[var(--border-strong)] bg-[var(--bg-primary)]">
      <nav className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-4 px-12">
        <div className="flex items-center gap-6">
          <Link
            className="font-[family-name:var(--font-barlow)] text-lg font-black uppercase tracking-[0.04em] text-[var(--text-primary)]"
            href="/"
          >
            KilnSpec
          </Link>
          <div className="hidden items-center gap-4 md:flex">
            <Link
              className="font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)] underline-offset-4 transition hover:underline"
              href="/dashboard"
            >
              Dashboard
            </Link>
            <Link
              className="font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)] underline-offset-4 transition hover:underline"
              href="/blueprint/new"
            >
              New blueprint
            </Link>
            <Link
              className="font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)] underline-offset-4 transition hover:underline"
              href="/settings"
            >
              Settings
            </Link>
          </div>
        </div>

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
            <Link
              className="hidden font-[family-name:var(--font-ibm-mono)] text-[13px] text-[var(--text-primary)] underline-offset-4 transition hover:underline md:inline-flex"
              href="/account/settings"
            >
              Account
            </Link>
            <UserButton />
          </SignedIn>
        </div>
      </nav>
    </header>
  );
}
