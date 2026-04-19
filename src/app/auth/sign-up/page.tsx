"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { authClient } from "@/lib/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await authClient.signUp.email({ name, email, password });
      if (result.error) {
        setError(result.error.message ?? "Sign up failed");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("An unexpected error occurred");
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
    });
  }

  return (
    <main className="flex min-h-[calc(100vh-48px)] items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
          <span className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-muted)]">
            Authentication
          </span>
          <h1 className="mt-2 font-[family-name:var(--font-barlow)] text-3xl font-black uppercase tracking-wide text-[var(--text-primary)]">
            Create account
          </h1>
          <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
            Start generating hardened product specifications.
          </p>

          {error ? (
            <div className="mt-5 border border-red-500/30 bg-red-500/10 px-4 py-3">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          ) : null}

          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
            <label className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Name
              </span>
              <input
                autoComplete="name"
                className="border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
                id="name"
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
                type="text"
                value={name}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Email
              </span>
              <input
                autoComplete="email"
                className="border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
                id="email"
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Password
              </span>
              <input
                autoComplete="new-password"
                className="border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] focus:outline-none"
                id="password"
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                type="password"
                value={password}
              />
            </label>

            <button
              className="mt-1 border border-[var(--accent)] bg-[var(--accent)] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90 disabled:opacity-50"
              disabled={loading}
              type="submit"
            >
              {loading ? "Creating account…" : "Create account"}
            </button>
          </form>

          <div className="mt-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              or
            </span>
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>

          <button
            className="mt-4 w-full border border-[var(--border-strong)] bg-transparent px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-[var(--text-primary)] transition hover:border-[var(--border-focus)] hover:text-[var(--accent)]"
            onClick={handleGoogleSignIn}
            type="button"
          >
            Continue with Google
          </button>

          <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
            Already have an account?{" "}
            <Link
              className="text-[var(--text-primary)] underline underline-offset-4 hover:text-[var(--accent)]"
              href="/auth/sign-in"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
