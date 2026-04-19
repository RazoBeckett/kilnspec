"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAuth } from "@/components/auth-provider";
import { authClient } from "@/lib/auth-client";

export function UserMenu() {
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { session } = useAuth();

  React.useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const initials = React.useMemo(() => {
    if (!session?.user.name) return "??";
    const parts = session.user.name.trim().split(/\s+/);
    return parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [session?.user.name]);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        aria-expanded={open}
        aria-haspopup="true"
        className="flex h-8 w-8 items-center justify-center border border-[var(--border-strong)] bg-[var(--accent)] text-[10px] font-medium uppercase tracking-wide text-white transition hover:opacity-90"
        onClick={() => setOpen(!open)}
        type="button"
      >
        {initials}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1.5 w-44 border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg">
          <div className="border-b border-[var(--border-subtle)] px-4 py-3">
            <p className="truncate text-xs font-medium text-[var(--text-primary)]">
              {session?.user.name ?? "User"}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
              {session?.user.email ?? ""}
            </p>
          </div>

          <div className="flex flex-col py-1">
            <Link
              className="px-4 py-2 text-xs text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
              href="/settings"
              onClick={() => setOpen(false)}
            >
              Settings
            </Link>
            <Link
              className="px-4 py-2 text-xs text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
              href="/dashboard"
              onClick={() => setOpen(false)}
            >
              Dashboard
            </Link>
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            <button
              className="px-4 py-2 text-left text-xs text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-red-400"
              onClick={handleSignOut}
              type="button"
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
