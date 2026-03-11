"use client";

import { SignedIn, SignedOut, UserButton } from "@daveyplate/better-auth-ui";
import Link from "next/link";

export function NavBar() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[color:var(--nav-background)]/85 backdrop-blur-xl">
      <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 lg:px-6">
        <div className="flex items-center gap-5">
          <Link
            className="font-[family-name:var(--font-display)] text-2xl text-white"
            href="/"
          >
            KilnSpec
          </Link>
          <div className="hidden items-center gap-4 md:flex">
            <Link
              className="text-sm text-white/70 transition hover:text-white"
              href="/dashboard"
            >
              Dashboard
            </Link>
            <Link
              className="text-sm text-white/70 transition hover:text-white"
              href="/blueprint/new"
            >
              New blueprint
            </Link>
            <Link
              className="text-sm text-white/70 transition hover:text-white"
              href="/settings"
            >
              Settings
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <SignedOut>
            <Link
              className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:border-white/35 hover:text-white"
              href="/auth/sign-in"
            >
              Sign in
            </Link>
            <Link
              className="rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-[color:var(--accent-foreground)] transition hover:brightness-110"
              href="/auth/sign-up"
            >
              Sign up
            </Link>
          </SignedOut>

          <SignedIn>
            <Link
              className="hidden text-sm text-white/70 transition hover:text-white md:inline-flex"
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
