import type { Schemas } from '@phishguard/contract';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { createApiClient, type ApiClient } from '../api/client';
import { ROUTES } from '../routes';

export type User = Schemas['User'];
export type Role = Schemas['Role'];
export type Credentials = Schemas['LoginRequest'];

export interface AuthContextValue {
  /** Profile of the logged-in user; `null` for a visitor. */
  user: User | null;
  /** True after a 401 ended the session, until the next login or logout (FLOW-07 step 4). */
  sessionExpired: boolean;
  /** API client that sends the token of this session. */
  api: ApiClient;
  /** `login`, then `getCurrentUser` (FLOW-02 step 4). Rejects with an `ApiError`. */
  login: (credentials: Credentials) => Promise<User>;
  /** Discards the token. No request is sent: the API has no logout operation (ADR-0003). */
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Holds the access token and the profile of the current user.
 *
 * The token lives in a ref of this component, that is in memory only. It is never written
 * to `localStorage`, `sessionStorage` or a cookie (ADR-0003, NFR-25), so an injected script
 * cannot read it from browser storage and reloading the page ends the login.
 *
 * Must be rendered inside a router and a `QueryClientProvider`.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const tokenRef = useRef<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const queryClient = useQueryClient();

  // `navigate` changes with the location; the ref keeps the API client stable.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  const clearSession = useCallback(() => {
    tokenRef.current = null;
    setUser(null);
    // No data of the previous user stays in memory.
    queryClient.clear();
  }, [queryClient]);

  const api = useMemo(
    () =>
      createApiClient({
        getToken: () => tokenRef.current,
        // 401: the route guard sees that the user is gone and opens the login screen.
        onUnauthorized: () => {
          clearSession();
          setSessionExpired(true);
        },
        // 403: SCR-11 "forbidden" replaces the page.
        onForbidden: () => navigateRef.current(ROUTES.forbidden),
      }),
    [clearSession],
  );

  const login = useCallback(
    async (credentials: Credentials) => {
      const token = await api.request('login', { body: credentials });
      tokenRef.current = token.accessToken;
      try {
        const profile = await api.request('getCurrentUser');
        setSessionExpired(false);
        setUser(profile);
        return profile;
      } catch (error) {
        tokenRef.current = null;
        throw error;
      }
    },
    [api],
  );

  const logout = useCallback(() => {
    clearSession();
    setSessionExpired(false);
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, sessionExpired, api, login, logout }),
    [user, sessionExpired, api, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return value;
}

/** The API client of the current session. */
export function useApi(): ApiClient {
  return useAuth().api;
}
