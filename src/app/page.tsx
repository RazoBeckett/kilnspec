import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6">
      <main className="w-full max-w-2xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-zinc-200">
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold text-zinc-950">
            Better Auth is configured
          </h1>
          <p className="text-zinc-700">
            Authentication now runs through Better Auth with Drizzle
            (PostgreSQL) and Valkey as secondary session storage.
          </p>
          <p className="rounded-lg bg-zinc-100 px-4 py-3 font-mono text-sm text-zinc-800">
            {session?.user
              ? `Signed in as ${session.user.email}`
              : "No active session"}
          </p>
        </div>
        <div className="mt-6 space-y-2 text-sm text-zinc-700">
          <p>
            API handler: <code>/api/auth/[...all]</code>
          </p>
          <p>
            Set <code>BETTER_AUTH_SECRET</code>, <code>BETTER_AUTH_URL</code>,
            and optionally <code>NEXT_PUBLIC_BETTER_AUTH_URL</code>.
          </p>
        </div>
      </main>
    </div>
  );
}
