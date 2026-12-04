import { appConfig } from '@/app.config';
import {
  environmentKey,
  getApiRoot,
  getEnvironmentRevision,
  type ServiceName,
} from './environment';
import { getSession, getSessionRevision, setSession } from './session';
import { sendRequest } from './transport';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

export const authEvents = {
  onUnauthorized: (): void => {
    window.location.assign(`${__REANT_BASEPATH__ === '/' ? '' : __REANT_BASEPATH__}/login`);
  },
};

const pendingRequests = new Set<AbortController>();

export function abortPendingRequests(): void {
  pendingRequests.forEach((controller) => controller.abort());
  pendingRequests.clear();
}

function rootPath(url: URL): string {
  return url.pathname.replace(/\/+$/, '');
}

function within(url: URL, root: URL): boolean {
  const prefix = rootPath(root);
  return (
    url.origin === root.origin && (url.pathname === prefix || url.pathname.startsWith(`${prefix}/`))
  );
}

async function parseError(
  response: Response,
  publicLogin: boolean,
  assertContext: () => void,
  sessionToken?: string,
): Promise<never> {
  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    // 网关可能返回 HTML；错误提示不能依赖 JSON 解析成功。
  }
  assertContext();
  if (response.status === 401 && !publicLogin && sessionToken) {
    abortPendingRequests();
    setSession(null);
    authEvents.onUnauthorized();
  }
  const code =
    response.status === 401
      ? publicLogin
        ? 'invalid_credentials'
        : 'auth_expired'
      : body.code === undefined
        ? 'unknown'
        : String(body.code);
  const message =
    typeof body.msg === 'string' && body.msg
      ? body.msg
      : response.statusText || `请求失败 (HTTP ${response.status})`;
  throw new ApiError(response.status, code, message, body);
}

export async function coreFetch(
  input: Request,
  service: ServiceName = 'watchman',
): Promise<Response> {
  let targetRoot: URL;
  try {
    targetRoot = new URL(getApiRoot(service));
  } catch (error) {
    throw new ApiError(
      0,
      'endpoint_unconfigured',
      error instanceof Error ? error.message : '地址未配置',
    );
  }
  const url = new URL(input.url);
  const localRoot = new URL(appConfig.backend.services[service], window.location.origin);
  if (within(url, localRoot)) {
    url.pathname = rootPath(targetRoot) + url.pathname.slice(rootPath(localRoot).length);
    url.protocol = targetRoot.protocol;
    url.host = targetRoot.host;
  } else if (!within(url, targetRoot)) {
    throw new ApiError(0, 'untrusted_endpoint', '拒绝向未配置的服务地址发送认证信息');
  }
  const publicLogin =
    service === 'watchman' && url.pathname === `${rootPath(targetRoot)}/auth/login`;
  const session = getSession();
  const signature = JSON.stringify([session, getSessionRevision()]);
  const environment = environmentKey();
  const revision = getEnvironmentRevision();
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (input.signal.aborted) onAbort();
  else input.signal.addEventListener('abort', onAbort, { once: true });
  pendingRequests.add(controller);
  const assertContext = () => {
    if (
      controller.signal.aborted ||
      environment !== environmentKey() ||
      revision !== getEnvironmentRevision() ||
      signature !== JSON.stringify([getSession(), getSessionRevision()])
    ) {
      throw new DOMException('会话或后端已变更', 'AbortError');
    }
  };
  try {
    const headers = new Headers(input.headers);
    headers.set('Accept', 'application/json');
    headers.delete('Authorization');
    if (session && !publicLogin) headers.set('Authorization', `Bearer ${session.token}`);
    const body =
      input.method === 'GET' || input.method === 'HEAD' ? undefined : await input.arrayBuffer();
    assertContext();
    const request = new Request(url, {
      method: input.method,
      headers,
      body,
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'error',
    });
    let response: Response;
    try {
      response = await sendRequest(request, service);
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError'))
        throw error;
      throw new ApiError(0, 'network_error', '无法连接到服务，请检查网络与后端地址');
    }
    assertContext();
    if (!response.ok) return await parseError(response, publicLogin, assertContext, session?.token);
    const responseBody = response.body === null ? null : await response.arrayBuffer();
    assertContext();
    return new Response(responseBody, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } finally {
    pendingRequests.delete(controller);
    input.signal.removeEventListener('abort', onAbort);
  }
}
