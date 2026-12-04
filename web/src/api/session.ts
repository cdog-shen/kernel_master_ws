import { storageKey } from '@/app.config';
import { LocalizedError, message } from '@/i18n/error';
import { ENVIRONMENT_EVENT, ENVIRONMENT_STORAGE_KEY, environmentKey } from './environment';

export interface AuthSession {
  token: string;
  uid: number;
}

export const SESSION_STORAGE_KEY = storageKey(__CLASP_DEMO_MODE__ ? 'demo-session' : 'session');
const listeners = new Set<() => void>();
const changeListeners = new Set<(external: boolean) => void>();
let cachedKey = '';
let cachedSession: AuthSession | null = null;
let cachedRevision = '';

function validSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session.token === 'string' &&
    session.token.length > 0 &&
    !/\s/.test(session.token) &&
    typeof session.uid === 'number' &&
    Number.isSafeInteger(session.uid) &&
    session.uid > 0
  );
}

function readSession(): void {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);
  const currentEnvironment = environmentKey();
  const key = JSON.stringify([raw, currentEnvironment]);
  if (key === cachedKey) return;
  cachedKey = key;
  cachedSession = null;
  cachedRevision = '';
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== 'object') return;
    const state = value as Record<string, unknown>;
    if (typeof state.revision !== 'string' || !state.revision) return;
    cachedRevision = state.revision;
    if (state.environment === currentEnvironment && validSession(state.session)) {
      cachedSession = { token: state.session.token, uid: state.session.uid };
    }
  } catch {
    cachedSession = null;
  }
}

export function getSession(): AuthSession | null {
  readSession();
  return cachedSession;
}

export function getSessionRevision(): string {
  readSession();
  return cachedRevision;
}

function notify(external = false): void {
  changeListeners.forEach((listener) => listener(external));
  listeners.forEach((listener) => listener());
}

export function setSession(value: AuthSession | null): void {
  if (value !== null && !validSession(value))
    throw new LocalizedError(message('error.invalidSession'));
  const revision = Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
    part.toString(16),
  ).join('-');
  localStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      revision,
      environment: environmentKey(),
      session: value ? { token: value.token, uid: value.uid } : null,
    }),
  );
  if (!__CLASP_DEMO_MODE__) {
    localStorage.removeItem(storageKey('token'));
    localStorage.removeItem(storageKey('uid'));
    localStorage.removeItem(storageKey('session-environment'));
  }
  notify();
}

export function subscribeSessionChanges(listener: (external: boolean) => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

window.addEventListener('storage', (event) => {
  if (
    event.key === null ||
    event.key === SESSION_STORAGE_KEY ||
    (!__CLASP_DEMO_MODE__ && event.key === ENVIRONMENT_STORAGE_KEY)
  ) {
    notify(true);
  }
});
window.addEventListener(ENVIRONMENT_EVENT, () => notify());
