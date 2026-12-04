import {
  appConfig,
  storageKey,
  SERVICE_NAMES,
  type BackendProfile,
  type ServiceName,
} from '@/app.config';

import type { Translate } from '@/i18n';
import { LocalizedError, message } from '@/i18n/error';

export { SERVICE_NAMES };
export type { BackendProfile, ServiceName };

export const ENVIRONMENT_STORAGE_KEY = storageKey('backend-profile');
export const ENVIRONMENT_EVENT = storageKey('environment-change');
const DEFAULT_PROFILE: BackendProfile = appConfig.backend.backends[0] ?? {
  id: 'same-origin',
  name: '同源部署',
  services: { ...appConfig.backend.services },
};
const DEMO_PROFILE: BackendProfile = {
  id: 'demo',
  name: '演示环境',
  services: { ...appConfig.backend.services },
};
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedProfile = DEFAULT_PROFILE;
let revision = 0;

export function validateApiRoot(value: string, optional = false): boolean {
  if (!value) return optional;
  if (value.startsWith('//') || value.includes('\\')) return false;
  try {
    const url = new URL(value, window.location.origin);
    if (!value.startsWith('/') && !/^https?:\/\//.test(value)) return false;
    if (url.username || url.password || url.search || url.hash) return false;
    return (
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        (url.origin === window.location.origin ||
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
    );
  } catch {
    return false;
  }
}

export function isBackendProfile(value: unknown): value is BackendProfile {
  if (!value || typeof value !== 'object') return false;
  const profile = value as Record<string, unknown>;
  if (typeof profile.id !== 'string' || !profile.id.trim()) return false;
  if (typeof profile.name !== 'string' || !profile.name.trim()) return false;
  if (!profile.services || typeof profile.services !== 'object') return false;
  const services = profile.services as Record<string, unknown>;
  return SERVICE_NAMES.every(
    (service) =>
      typeof services[service] === 'string' &&
      validateApiRoot(services[service], service !== 'watchman'),
  );
}

export function getDefaultEnvironment(): BackendProfile {
  return __CLASP_DEMO_MODE__ ? DEMO_PROFILE : DEFAULT_PROFILE;
}

export function getEnvironment(): BackendProfile {
  if (__CLASP_DEMO_MODE__) return DEMO_PROFILE;
  const raw = localStorage.getItem(ENVIRONMENT_STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      cachedProfile = isBackendProfile(parsed) ? parsed : DEFAULT_PROFILE;
    } catch {
      cachedProfile = DEFAULT_PROFILE;
    }
  }
  return cachedProfile;
}

export function getEnvironmentName(t: Translate, profile = getEnvironment()): string {
  return !appConfig.backend.backends.length &&
    profile.name === DEFAULT_PROFILE.name &&
    environmentKey(profile) === environmentKey(DEFAULT_PROFILE)
    ? t('backend.sameOrigin')
    : profile.name;
}

export function environmentKey(profile = getEnvironment()): string {
  return JSON.stringify([profile.id, ...SERVICE_NAMES.map((name) => profile.services[name])]);
}

export function getEnvironmentRevision(): number {
  return revision;
}

export function getApiRoot(service: ServiceName): string {
  const root = getEnvironment().services[service];
  if (!root || !validateApiRoot(root))
    throw new LocalizedError(message('error.serviceEndpoint', { service }));
  return new URL(root, window.location.origin).href.replace(/\/+$/, '');
}

export function setEnvironment(profile: BackendProfile): void {
  if (__CLASP_DEMO_MODE__) throw new LocalizedError(message('error.demoIsolated'));
  if (!isBackendProfile(profile)) throw new LocalizedError(message('error.backendInvalid'));
  localStorage.setItem(ENVIRONMENT_STORAGE_KEY, JSON.stringify(profile));
  cachedRaw = undefined;
  revision += 1;
  window.dispatchEvent(new Event(ENVIRONMENT_EVENT));
  listeners.forEach((listener) => listener());
}

export function subscribeEnvironment(listener: () => void): () => void {
  if (__CLASP_DEMO_MODE__) return () => {};
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ENVIRONMENT_STORAGE_KEY) {
      revision += 1;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
