import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, abortPendingRequests, authEvents, coreFetch } from '@/api/core';
import { getDefaultEnvironment, setEnvironment } from '@/api/environment';
import { SESSION_STORAGE_KEY, getSession, getSessionRevision, setSession } from '@/api/session';

function makeRequest(): Request {
  return new Request(`${window.location.origin}/km/watchman/api/user`);
}

describe('coreFetch 错误处理与 401 回调', () => {
  beforeEach(() => {
    localStorage.clear();
    setEnvironment(getDefaultEnvironment());
    setSession(null);
  });
  afterEach(() => {
    abortPendingRequests();
    vi.unstubAllGlobals();
    setSession(null);
    authEvents.onUnauthorized = () => {};
  });

  it('MailMan 错误体解析为 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 404, key: '404 Not Found', msg: '资源不存在' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    const err = await coreFetch(makeRequest()).catch((error) => error);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(404);
    expect(err.code).toBe('404');
    expect(err.message).toBe('资源不存在');
  });

  it('非 JSON 错误响应回退 statusText, code=unknown', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('Bad Gateway', {
          status: 502,
          statusText: 'Bad Gateway',
        }),
      ),
    );
    const err = await coreFetch(makeRequest()).catch((error) => error);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('unknown');
    expect(err.message).toBe('Bad Gateway');
  });

  it('401: 清 token 和 uid 并触发一次回调', async () => {
    setSession({ token: 'some-token', uid: 17 });
    const previousRevision = getSessionRevision();
    const onUnauthorized = vi.fn();
    authEvents.onUnauthorized = onUnauthorized;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: 401,
            key: 'Unauthorized',
            msg: '过期',
          }),
          { status: 401 },
        ),
      ),
    );
    const err = await coreFetch(makeRequest()).catch((error) => error);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('auth_expired');
    expect(err.message).toBe('过期');
    expect(getSession()).toBeNull();
    expect(getSessionRevision()).not.toBe(previousRevision);
    expect(JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY)!).session).toBeNull();
    expect(localStorage.getItem('clasp-token')).toBeNull();
    expect(localStorage.getItem('clasp-uid')).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('有 token 时注入 Authorization 头', async () => {
    setSession({ token: 'abc', uid: 17 });
    const spy = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', spy);
    await coreFetch(makeRequest());
    const request = spy.mock.calls[0][0] as Request;
    expect(request.headers.get('authorization')).toBe('Bearer abc');
  });
});
