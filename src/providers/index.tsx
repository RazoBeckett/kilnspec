"use client";

import { Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth-provider";
import { QueryProvider } from "./query-provider";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <QueryProvider>
      <JotaiProvider>
        <AuthProvider>
          {children}
          <Toaster closeButton richColors />
        </AuthProvider>
      </JotaiProvider>
    </QueryProvider>
  );
}
