"use client";

import { SignedIn, SignedOut, UserButton } from "@daveyplate/better-auth-ui";
import Link from "next/link";

export function NavBar() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-4">
          <Link className="text-sm font-semibold text-zinc-950" href="/">
            KilnSpec
          </Link>
          <Link
            className="text-sm text-zinc-700 hover:text-zinc-950"
            href="/auth/sign-in"
          >
            Auth
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <SignedOut>
            <Link
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:border-zinc-400 hover:text-zinc-950"
              href="/auth/sign-in"
            >
              Sign in
            </Link>
            <Link
              className="rounded-md bg-zinc-950 px-3 py-1.5 text-sm text-white hover:bg-zinc-800"
              href="/auth/sign-up"
            >
              Sign up
            </Link>
          </SignedOut>

          <SignedIn>
            <Link
              className="text-sm text-zinc-700 hover:text-zinc-950"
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
