"use client";

import * as React from "react";
import { authClient } from "@/lib/auth-client";

type User = {
  id: string;
  name: string | null;
  email: string;
  image?: string | null;
};

type Session = {
  user: User;
};

type AuthState = {
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
};

const AuthContext = React.createContext<AuthState>({
  session: null,
  isLoading: true,
  isAuthenticated: false,
});

export function useAuth() {
  return React.useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession();

  const session = React.useMemo<Session | null>(() => {
    if (!data?.session || !data?.user) {
      return null;
    }

    return {
      user: {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        image: data.user.image,
      },
    };
  }, [data]);

  const value = React.useMemo(
    () => ({
      session,
      isLoading: isPending,
      isAuthenticated: !!session,
    }),
    [session, isPending],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function SignedIn({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading || !isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}

export function SignedOut({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading || isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
