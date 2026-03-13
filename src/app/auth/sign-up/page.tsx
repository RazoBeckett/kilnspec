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
      const result = await authClient.signUp.email({
        name,
        email,
        password,
      });

      if (result.error) {
        setError(result.error.message ?? "Sign up failed");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (_err) {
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
    <main className="flex min-h-[calc(100vh-56px)] items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-primary)] p-8">
          <p className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Authentication
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-barlow)] text-[2rem] font-black uppercase tracking-[0.04em] text-[var(--text-primary)]">
            Create account
          </h1>
          <p className="mt-4 font-[family-name:var(--font-ibm-mono)] text-sm leading-6 text-[var(--text-muted)]">
            Start generating hardened specifications.
          </p>

          {error && (
            <div className="mt-6 border-2 border-[var(--accent)] bg-[var(--bg-primary)] p-4">
              <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--accent)]">
                {error}
              </p>
            </div>
          )}

          <form className="mt-8 flex flex-col gap-6" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <label
                className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]"
                htmlFor="name"
              >
                Name
              </label>
              <input
                autoComplete="name"
                className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                id="name"
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
                type="text"
                value={name}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]"
                htmlFor="email"
              >
                Email
              </label>
              <input
                autoComplete="email"
                className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                id="email"
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]"
                htmlFor="password"
              >
                Password
              </label>
              <input
                autoComplete="new-password"
                className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                id="password"
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                type="password"
                value={password}
              />
            </div>

            <button
              className="border-2 border-[var(--accent)] bg-[var(--accent)] px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
              disabled={loading}
              type="submit"
            >
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <div className="mt-6 flex items-center gap-4">
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Or
            </span>
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>

          <button
            className="mt-6 w-full border-2 border-[var(--border-strong)] bg-transparent px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] transition hover:bg-[var(--bg-inverted)] hover:text-[var(--text-inverted)]"
            onClick={handleGoogleSignIn}
            type="button"
          >
            Continue with Google
          </button>

          <p className="mt-8 text-center font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]">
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
