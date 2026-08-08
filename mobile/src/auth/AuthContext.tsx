import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api, ApiError } from "../api/client";
import { clearSession, loadSession, saveSession } from "./tokenStorage";

export interface Session {
  token: string;
  deviceId: string | null;
}

interface AuthState {
  session: Session | null;
  restoring: boolean;
  /** Set when a request failed with 401/403 and the user was signed out. */
  expiredMessage: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Signs out and surfaces a message on the sign-in screen. */
  handleAuthFailure: (message: string) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [expiredMessage, setExpiredMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadSession()
      .then((stored) => {
        if (active && stored) setSession(stored);
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.login(email, password);
    const next = { token: result.token, deviceId: result.device_id };
    await saveSession(next);
    setExpiredMessage(null);
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    await clearSession();
    setSession(null);
  }, []);

  const handleAuthFailure = useCallback((message: string) => {
    setExpiredMessage(message);
    setSession(null);
    void clearSession();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      restoring,
      expiredMessage,
      signIn,
      signOut,
      handleAuthFailure,
    }),
    [session, restoring, expiredMessage, signIn, signOut, handleAuthFailure],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside an AuthProvider");
  return context;
}

/**
 * Runs an API call and signs the user out when the API rejects the token, so
 * every screen gets consistent 401/403 handling.
 */
export function useAuthedRequest() {
  const { handleAuthFailure } = useAuth();

  return useCallback(
    async <T,>(run: () => Promise<T>): Promise<T> => {
      try {
        return await run();
      } catch (err) {
        if (err instanceof ApiError && err.isAuthFailure) {
          handleAuthFailure("Your session expired. Please sign in again.");
        }
        throw err;
      }
    },
    [handleAuthFailure],
  );
}
