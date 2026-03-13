"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { authClient } from "@/lib/auth-client";

export function UserMenu() {
  const [open, setOpen] = React.useState(false);
  const [user, setUser] = React.useState<{
    name?: string | null;
    email?: string | null;
  } | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const router = useRouter();

  React.useEffect(() => {
    authClient.getSession().then((res) => {
      if (res.data?.user) {
        setUser(res.data.user);
      }
    });
  }, []);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initials = React.useMemo(() => {
    if (!user?.name) return "??";
    const parts = user.name.trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [user?.name]);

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
        className="flex h-9 w-9 items-center justify-center border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] font-[family-name:var(--font-ibm-mono)] text-xs font-medium uppercase tracking-[0.04em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
        onClick={() => setOpen(!open)}
        type="button"
      >
        {initials}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-48 border-2 border-[var(--border-strong)] bg-[var(--bg-primary)]">
          <div className="border-b-2 border-[var(--border-strong)] px-4 py-3">
            <p className="font-[family-name:var(--font-ibm-mono)] text-sm font-medium text-[var(--text-primary)]">
              {user?.name ?? "User"}
            </p>
          </div>

          <div className="flex flex-col">
            <Link
              className="px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
              href="/settings"
              onClick={() => setOpen(false)}
            >
              Settings
            </Link>
            <button
              className="px-4 py-3 text-left font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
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
