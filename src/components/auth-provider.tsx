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
  const [session, setSession] = React.useState<Session | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    authClient.getSession().then((res) => {
      if (res.data?.session && res.data?.user) {
        setSession({
          user: {
            id: res.data.user.id,
            name: res.data.user.name,
            email: res.data.user.email,
            image: res.data.user.image,
          },
        });
      } else {
        setSession(null);
      }
      setIsLoading(false);
    });

    const unsubscribe = authClient.onAuthStateChange((_event) => {
      authClient.getSession().then((res) => {
        if (res.data?.session && res.data?.user) {
          setSession({
            user: {
              id: res.data.user.id,
              name: res.data.user.name,
              email: res.data.user.email,
              image: res.data.user.image,
            },
          });
        } else {
          setSession(null);
        }
      });
    });

    return () => {
      unsubscribe?.();
    };
  }, []);

  const value = React.useMemo(
    () => ({
      session,
      isLoading,
      isAuthenticated: !!session,
    }),
    [session, isLoading],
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
