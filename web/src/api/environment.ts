import {
  appConfig,
  storageKey,
  SERVICE_NAMES,
  type BackendProfile,
  type ServiceName,
} from '@/app.config';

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

export function environmentKey(profile = getEnvironment()): string {
  return JSON.stringify([profile.id, ...SERVICE_NAMES.map((name) => profile.services[name])]);
}

export function getEnvironmentRevision(): number {
  return revision;
}

export function getApiRoot(service: ServiceName): string {
  const root = getEnvironment().services[service];
  if (!root || !validateApiRoot(root)) throw new Error(`未配置可用的 ${service} API 地址`);
  return new URL(root, window.location.origin).href.replace(/\/+$/, '');
}

export function setEnvironment(profile: BackendProfile): void {
  if (__CLASP_DEMO_MODE__) throw new Error('演示模式不连接真实后端');
  if (!isBackendProfile(profile)) throw new Error('后端环境配置无效');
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
