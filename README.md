This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Database Setup (Drizzle ORM + PostgreSQL)

This project uses Drizzle ORM with the `postgres` (`postgres.js`) driver.

1. Ensure PostgreSQL is running on `127.0.0.1:5432`.
2. Set either `DATABASE_URL` or these variables in `.env.local`:
   - `POSTGRES_USER`
   - `POSTGRES_PASSWORD`
   - `POSTGRES_DB`
   - Optional: `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_SSLMODE`, `POSTGRES_MAX_CONNECTIONS`
   - Better Auth: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
   - Better Auth client (optional): `NEXT_PUBLIC_BETTER_AUTH_URL`
   - Valkey (optional): `VALKEY_URL` or `VALKEY_HOST`, `VALKEY_PORT`, `VALKEY_PASSWORD`
   - Google OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
3. Generate and apply schema:

```bash
pnpm db:generate
pnpm db:migrate
```

4. Verify DB connectivity:

```bash
pnpm db:check
```

## Authentication Setup (Better Auth + Drizzle + Valkey)

This project configures Better Auth with:

- Drizzle adapter against PostgreSQL
- Email/password auth enabled
- Google OAuth enabled when Google credentials are set
- Valkey/Redis secondary storage for sessions
- Next.js App Router handler at `/api/auth/[...all]`

Key files:

- `src/lib/auth.ts`
- `src/lib/valkey.ts`
- `src/lib/auth-client.ts`
- `src/app/api/auth/[...all]/route.ts`
- `src/db/auth-schema.ts`

### Google OAuth setup

- Add these Google Cloud Console redirect URIs to your OAuth client:
  - `http://localhost:3000/api/auth/callback/google`
  - `https://your-domain.com/api/auth/callback/google`
- Set these environment variables:
  - `GOOGLE_CLIENT_ID`
  - `GOOGLE_CLIENT_SECRET`
  - `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (used to show the Google button in the auth UI)

### Runtime Notes

- The current DB driver is Node runtime oriented (`drizzle-orm/postgres-js`), which is ideal for local dev and standard Vercel Node deployments.
- For Cloudflare Workers edge runtime, use Hyperdrive (or another edge-compatible serverless Postgres driver) and a compatible connection string.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
