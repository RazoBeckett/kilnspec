"use client";

import { Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { QueryProvider } from "./query-provider";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <QueryProvider>
      <JotaiProvider>{children}</JotaiProvider>
    </QueryProvider>
  );
}
