import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <main className="mx-auto w-full max-w-5xl p-6 md:p-10">
      <section className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-zinc-200">
        <div className="space-y-3">
          <h1 className="text-2xl font-semibold text-zinc-950">
            Auth UI is ready
          </h1>
          <p className="text-zinc-700">
            Better Auth UI is configured with Better Auth, Drizzle, and Valkey.
            Use the navbar to open sign-in/sign-up and account pages.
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
      </section>
    </main>
  );
}
