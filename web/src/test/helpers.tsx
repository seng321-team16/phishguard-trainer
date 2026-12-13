import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AppProviders } from '../App';
import { useAuth, type User } from '../auth/AuthContext';

export const LEARNER: User = {
  id: '11111111-1111-4111-8111-111111111111',
  username: 'selin.kaya',
  email: 'selin.kaya@example.com',
  role: 'learner',
  createdAt: '2026-11-15T09:00:00.000Z',
};

export const ADMIN: User = {
  id: '22222222-2222-4222-8222-222222222222',
  username: 'admin',
  email: 'admin@example.com',
  role: 'admin',
  createdAt: '2026-11-15T09:00:00.000Z',
};

/** Token the mocked `login` operation returns. */
export const TEST_TOKEN = 'test-access-token';

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function problemResponse(
  status: number,
  title: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify({ type: 'about:blank', title, status, ...extra }), {
    status,
    headers: { 'Content-Type': 'application/problem+json', ...headers },
  });
}

type RouteHandler = (init: RequestInit | undefined) => Response;

/**
 * Replaces `fetch` with a fake API. `login` and `getCurrentUser` answer for `user`;
 * `routes` adds or replaces answers by "METHOD /path" (path below `/api/v1`).
 * Remove it again with `vi.unstubAllGlobals()`.
 */
export function mockApi(user: User = LEARNER, routes: Record<string, RouteHandler> = {}) {
  const handlers: Record<string, RouteHandler> = {
    'POST /auth/login': () =>
      jsonResponse({ accessToken: TEST_TOKEN, tokenType: 'Bearer', expiresIn: 3600 }),
    'GET /me': () => jsonResponse(user),
    ...routes,
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(String(input), 'http://localhost');
    const key = `${init?.method ?? 'GET'} ${pathname.replace(/^\/api\/v1/, '')}`;
    const handler = handlers[key];
    return handler ? handler(init) : problemResponse(404, 'Not Found');
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Value of one request header of the n-th call of the fake API. */
export function requestHeader(
  fetchMock: ReturnType<typeof mockApi>,
  callIndex: number,
  name: string,
): string | undefined {
  const headers = fetchMock.mock.calls[callIndex]?.[1]?.headers as
    Record<string, string> | undefined;
  return headers?.[name];
}

/** Logs in through the auth context once, then shows its children (also after the session ends). */
function SignedIn({ children }: { children: ReactNode }) {
  const { login } = useAuth();
  const started = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    login({ username: 'test-user', password: 'test-password-123' })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, [login]);

  return ready ? <>{children}</> : null;
}

interface RenderOptions {
  /** Address the app is opened at. */
  route?: string;
  /** Log in first (needs `mockApi`). Without it the app is opened by a visitor. */
  signedIn?: boolean;
}

/** Renders `ui` inside the providers of the app: query client, memory router, session, toast. */
export function renderWithProviders(
  ui: ReactNode,
  { route = '/', signedIn = false }: RenderOptions = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <AppProviders>{signedIn ? <SignedIn>{ui}</SignedIn> : ui}</AppProviders>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
