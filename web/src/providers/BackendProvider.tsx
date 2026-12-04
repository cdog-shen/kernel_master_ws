import { useQueries, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';
import { appConfig, storageKey } from '@/app.config';
import { abortPendingRequests, authEvents } from '@/api/core';
import {
  getDefaultEnvironment,
  getEnvironment,
  isBackendProfile,
  setEnvironment,
  subscribeEnvironment,
  type BackendProfile,
} from '@/api/environment';
import { setSession } from '@/api/session';
import { LocalizedError, message } from '@/i18n/error';

export interface BackendItem extends BackendProfile {
  temp: boolean;
  healthy?: boolean;
  checking?: boolean;
}

export type BackendMode = 'config' | 'select';

export interface BackendContextValue {
  mode: BackendMode;
  current: BackendProfile & { url: string };
  items: BackendItem[];
  selectedName: string;
  select: (id: string) => Promise<void>;
  configure: (profile: BackendProfile) => Promise<void>;
  addTempEndpoint: (profile: BackendProfile) => Promise<void>;
  removeTempEndpoint: (id: string) => Promise<void>;
}

const BackendContext = createContext<BackendContextValue | null>(null);
const TEMP_KEY = storageKey('temp-environments');

function loadTemporary(): BackendProfile[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(TEMP_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isBackendProfile) : [];
  } catch {
    return [];
  }
}

async function probe(profile: BackendProfile, signal: AbortSignal): Promise<boolean> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(onAbort, 3000);
  try {
    const root = new URL(profile.services.watchman, window.location.origin).href.replace(
      /\/+$/,
      '',
    );
    return (
      await fetch(`${root}/hey`, {
        signal: controller.signal,
        credentials: 'omit',
        redirect: 'error',
      })
    ).ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

export function BackendProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const current = useSyncExternalStore(subscribeEnvironment, getEnvironment);
  const [temporary, setTemporary] = useState(() => (__CLASP_DEMO_MODE__ ? [] : loadTemporary()));
  const configured = __CLASP_DEMO_MODE__ ? [] : appConfig.backend.backends;
  const profiles = [...configured, ...temporary];
  const health = useQueries({
    queries:
      configured.length && appConfig.backend.healthCheck
        ? profiles.map((profile) => ({
            queryKey: ['backend-health', profile.services.watchman],
            queryFn: ({ signal }: { signal: AbortSignal }) => probe(profile, signal),
            refetchInterval: 30_000,
            staleTime: 15_000,
            retry: false,
          }))
        : [],
  });

  const configure = useCallback(
    async (profile: BackendProfile) => {
      if (__CLASP_DEMO_MODE__) throw new LocalizedError(message('error.demoIsolated'));
      if (!isBackendProfile(profile)) throw new LocalizedError(message('error.backendInvalid'));
      abortPendingRequests();
      await queryClient.cancelQueries();
      setSession(null);
      queryClient.clear();
      setEnvironment(profile);
      authEvents.onUnauthorized();
    },
    [queryClient],
  );

  const addTempEndpoint = async (profile: BackendProfile) => {
    if (__CLASP_DEMO_MODE__) throw new LocalizedError(message('error.demoIsolated'));
    if (!isBackendProfile(profile)) throw new LocalizedError(message('error.backendInvalid'));
    const next = [...temporary.filter((item) => item.id !== profile.id), profile];
    localStorage.setItem(TEMP_KEY, JSON.stringify(next));
    setTemporary(next);
    await configure(profile);
  };

  const removeTempEndpoint = async (id: string) => {
    if (__CLASP_DEMO_MODE__) throw new LocalizedError(message('error.demoIsolated'));
    if (current.id === id) await configure(getDefaultEnvironment());
    const next = temporary.filter((item) => item.id !== id);
    localStorage.setItem(TEMP_KEY, JSON.stringify(next));
    setTemporary(next);
  };

  return (
    <BackendContext.Provider
      value={{
        mode: configured.length ? 'select' : 'config',
        current: {
          ...current,
          url: new URL(current.services.watchman, window.location.origin).href.replace(/\/+$/, ''),
        },
        items: profiles.map((profile, index) => ({
          ...profile,
          temp: !configured.some((item) => item.id === profile.id),
          healthy: health[index]?.data,
          checking: health[index]?.isPending,
        })),
        selectedName: current.id,
        select: async (id) => {
          const profile = profiles.find((item) => item.id === id);
          if (!profile) throw new LocalizedError(message('error.backendNotFound'));
          await configure(profile);
        },
        configure,
        addTempEndpoint,
        removeTempEndpoint,
      }}
    >
      {children}
    </BackendContext.Provider>
  );
}

export function useBackend(): BackendContextValue {
  const context = useContext(BackendContext);
  if (!context) throw new Error('useBackend must be used within BackendProvider');
  return context;
}
