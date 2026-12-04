import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';
import { appConfig } from '@/app.config';
import { fetchCurrentUser, loginRequest, logoutRequest } from '@/api/auth';
import { abortPendingRequests, authEvents, ApiError } from '@/api/core';
import {
  environmentKey,
  getEnvironment,
  getEnvironmentRevision,
  subscribeEnvironment,
} from '@/api/environment';
import {
  getSession,
  getSessionRevision,
  setSession,
  subscribeSession,
  subscribeSessionChanges,
} from '@/api/session';
import type { CurrentUser, User } from '@/api/types';
import { message } from '@/i18n/error';

export interface AuthContextValue {
  user: User | null;
  profile: CurrentUser | null;
  isLoading: boolean;
  error: ApiError | null;
  refetch: () => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function contextKey(): string {
  return JSON.stringify([environmentKey(), getSessionRevision()]);
}

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const session = useSyncExternalStore(subscribeSession, getSession);
  const environment = useSyncExternalStore(subscribeEnvironment, getEnvironment);
  const key = environmentKey(environment);
  const sessionRevision = getSessionRevision();
  const meQuery = useQuery<CurrentUser, ApiError>({
    queryKey: ['env', key, 'uid', session?.uid, 'session', sessionRevision, 'watchman', 'me'],
    enabled: session !== null,
    retry: false,
    queryFn: ({ signal }) => {
      if (!session) throw new ApiError(401, 'auth_expired', message('error.sessionExpired'));
      return fetchCurrentUser(session.uid, signal);
    },
  });

  useEffect(() => {
    let previous = contextKey();
    return subscribeSessionChanges((external) => {
      const next = contextKey();
      if (next === previous) return;
      previous = next;
      abortPendingRequests();
      void queryClient.cancelQueries();
      queryClient.clear();
      if (external && !getSession()) authEvents.onUnauthorized();
    });
  }, [queryClient]);

  const login = useCallback(
    async (username: string, password: string) => {
      const loginEnvironment = environmentKey();
      const loginContext = contextKey();
      const environmentRevision = getEnvironmentRevision();
      const assertContext = () => {
        if (contextKey() !== loginContext || environmentRevision !== getEnvironmentRevision()) {
          throw new DOMException('会话或后端已变更', 'AbortError');
        }
      };
      abortPendingRequests();
      await queryClient.cancelQueries();
      assertContext();
      const credentials = await loginRequest(username, password);
      assertContext();
      setSession({ token: credentials.token, uid: credentials.uid });
      const authenticatedRevision = getSessionRevision();
      const queryKey = [
        'env',
        loginEnvironment,
        'uid',
        credentials.uid,
        'session',
        authenticatedRevision,
        'watchman',
        'me',
      ];
      try {
        await queryClient.fetchQuery({
          queryKey,
          queryFn: ({ signal }) => fetchCurrentUser(credentials.uid, signal),
          retry: false,
        });
        if (
          environmentKey() !== loginEnvironment ||
          getSessionRevision() !== authenticatedRevision
        ) {
          throw new DOMException('会话或后端已变更', 'AbortError');
        }
      } catch (error) {
        if (
          environmentKey() === loginEnvironment &&
          getSessionRevision() === authenticatedRevision
        ) {
          abortPendingRequests();
          setSession(null);
          queryClient.removeQueries({ queryKey, exact: true });
        }
        throw error;
      }
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    const previous = getSession();
    const profile = meQuery.data?.ubi;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), appConfig.auth.logoutTimeoutMs);
    const remote =
      previous && profile?.id === previous.uid && profile.username
        ? logoutRequest(profile.username, controller.signal)
        : Promise.resolve();
    abortPendingRequests();
    setSession(null);
    void queryClient.cancelQueries();
    queryClient.clear();
    authEvents.onUnauthorized();
    void remote.catch(() => {}).finally(() => window.clearTimeout(timeout));
  }, [queryClient, meQuery.data]);

  return (
    <AuthContext.Provider
      value={{
        user: meQuery.data?.ubi ?? null,
        profile: meQuery.data ?? null,
        isLoading: session !== null && meQuery.isPending,
        error: meQuery.error,
        refetch: () => {
          void meQuery.refetch();
        },
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
