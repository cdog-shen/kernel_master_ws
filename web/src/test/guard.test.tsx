import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abortPendingRequests, authEvents } from '@/api/core';
import { getDefaultEnvironment, setEnvironment } from '@/api/environment';
import { setSession } from '@/api/session';
import { AuthProvider } from '@/providers/AuthProvider';
import { BackendProvider } from '@/providers/BackendProvider';
import { I18nProvider } from '@/providers/I18nProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { routeTree } from '@/routeTree.gen';

function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <BackendProvider>
            <AuthProvider>
              <RouterProvider router={router} />
            </AuthProvider>
          </BackendProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </I18nProvider>,
  );
  return router;
}

const LOGIN_BUTTON = /登\s?录/;
const WAIT = { timeout: 30_000 };

describe('路由守卫(_authed beforeLoad)', { timeout: 90_000 }, () => {
  beforeEach(() => {
    localStorage.clear();
    setEnvironment(getDefaultEnvironment());
    setSession(null);
    authEvents.onUnauthorized = vi.fn();
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const request = new Request(input);
      if (
        new URL(request.url).pathname === '/km/watchman/api/auth/me/17' &&
        request.headers.get('Authorization') === 'Bearer guard-token'
      ) {
        return Response.json({
          code: 200,
          key: 'Service: Me user',
          data: {
            ubi: {
              id: 17,
              username: 'guard-user',
              is_enable: true,
              full_name: '验收用户',
              contact: {},
              last_login: '2026-11-30T08:00:00',
              update_time: '2026-11-30T08:00:00',
              auth_source: 'db',
            },
            ugi: [],
            uai: [],
            usi: [],
          },
        });
      }
      return Response.json(
        { code: 404, key: 'Not Found', msg: '未定义的测试请求' },
        { status: 404 },
      );
    });
  });
  afterEach(() => {
    cleanup();
    abortPendingRequests();
    setSession(null);
    vi.unstubAllGlobals();
    authEvents.onUnauthorized = () => {};
  });

  it('无会话访问 / 重定向到 /login 并带 from 回跳参数', async () => {
    const router = renderAt('/');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login');
      expect(router.state.location.search).toEqual({ from: '/' });
    }, WAIT);
    await screen.findByRole('button', { name: LOGIN_BUTTON }, WAIT);
  });

  it('无会话访问 /settings 同样被拦截', async () => {
    const router = renderAt('/settings');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'), WAIT);
    await screen.findByRole('button', { name: LOGIN_BUTTON }, WAIT);
  });

  it('完整会话可进入首页，跨标签页退出后离开受保护页面', async () => {
    setSession({ token: 'guard-token', uid: 17 });
    const router = renderAt('/');
    await screen.findByText('你好,验收用户', undefined, WAIT);
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'), WAIT);
    expect(screen.queryByText('你好,验收用户')).not.toBeInTheDocument();
  });
});
