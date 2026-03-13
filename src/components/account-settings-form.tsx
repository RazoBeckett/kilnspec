"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { authClient } from "@/lib/auth-client";

interface AccountSettingsFormProps {
  initialName: string;
  initialEmail: string;
}

export function AccountSettingsForm({
  initialName,
  initialEmail,
}: AccountSettingsFormProps) {
  const router = useRouter();
  const [name, setName] = React.useState(initialName);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setLoading(true);

    try {
      const result = await authClient.updateUser({
        name,
      });

      if (result.error) {
        setError(result.error.message ?? "Failed to update profile");
        setLoading(false);
        return;
      }

      setSuccess(true);
      setLoading(false);
      router.refresh();
    } catch (_err) {
      setError("An unexpected error occurred");
      setLoading(false);
    }
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      {error && (
        <div className="border-2 border-[var(--accent)] bg-[var(--bg-primary)] p-4">
          <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--accent)]">
            {error}
          </p>
        </div>
      )}

      {success && (
        <div className="border-2 border-[var(--border-strong)] bg-[var(--bg-inverted)] p-4">
          <p className="font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-inverted)]">
            Profile updated successfully
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label
          className="font-[family-name:var(--font-ibm-mono)] text-xs uppercase tracking-[0.08em] text-[var(--text-muted)]"
          htmlFor="name"
        >
          Name
        </label>
        <input
          className="border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          id="name"
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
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
          className="cursor-not-allowed border-2 border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 font-[family-name:var(--font-ibm-mono)] text-sm text-[var(--text-muted)]"
          disabled
          id="email"
          type="email"
          value={initialEmail}
        />
        <p className="font-[family-name:var(--font-ibm-mono)] text-xs text-[var(--text-muted)]">
          Email cannot be changed
        </p>
      </div>

      <button
        className="border-2 border-[var(--accent)] bg-[var(--accent)] px-6 py-3 font-[family-name:var(--font-ibm-mono)] text-sm font-medium uppercase tracking-[0.06em] text-[var(--text-inverted)] transition hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
        disabled={loading}
        type="submit"
      >
        {loading ? "Saving..." : "Update profile"}
      </button>
    </form>
  );
}
