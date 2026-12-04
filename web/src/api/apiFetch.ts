import { LocalizedError, message } from '@/i18n/error';
import { coreFetch } from './core';
import { getApiRoot, type ServiceName } from './environment';

export interface ApiFetchOptions {
  service?: ServiceName;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new LocalizedError(message('error.relativePath'));
  }
  const service = options.service ?? 'watchman';
  const url = new URL(getApiRoot(service) + path);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (
      options.body instanceof FormData ||
      options.body instanceof Blob ||
      options.body instanceof URLSearchParams ||
      typeof options.body === 'string'
    ) {
      body = options.body;
    } else {
      body = JSON.stringify(options.body);
      headers.set('Content-Type', 'application/json');
    }
  }
  const response = await coreFetch(
    new Request(url, { method: options.method ?? 'GET', body, headers, signal: options.signal }),
    service,
  );
  if (response.status === 204) return undefined as T;
  return response.json();
}
