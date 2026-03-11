"use client";

import { AuthUIProvider } from "@daveyplate/better-auth-ui";
import { Provider as JotaiProvider } from "jotai";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { authClient } from "@/lib/auth-client";
import { QueryProvider } from "./query-provider";

const socialProviders = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim()
  ? ["google"]
  : undefined;

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const router = useRouter();

  return (
    <QueryProvider>
      <JotaiProvider>
        <AuthUIProvider
          authClient={authClient}
          navigate={router.push}
          replace={router.replace}
          onSessionChange={() => {
            router.refresh();
          }}
          social={socialProviders ? { providers: socialProviders } : undefined}
          Link={Link}
        >
          {children}
          <Toaster closeButton richColors />
        </AuthUIProvider>
      </JotaiProvider>
    </QueryProvider>
  );
}
