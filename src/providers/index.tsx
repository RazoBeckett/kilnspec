"use client";

import { Provider as JotaiProvider } from "jotai";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth-provider";
import { QueryProvider } from "./query-provider";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <QueryProvider>
        <JotaiProvider>
          <AuthProvider>
            {children}
            <Toaster closeButton richColors theme="system" />
          </AuthProvider>
        </JotaiProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
