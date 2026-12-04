import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { LocalizedError, message } from '@/i18n/error';
import { ApiError } from './core';
import {
  environmentKey,
  getEnvironment,
  subscribeEnvironment,
  type ServiceName,
} from './environment';
import { getSession, getSessionRevision, subscribeSession } from './session';

export function useResourceQuery<T>(
  service: ServiceName,
  resource: string,
  load: (signal: AbortSignal) => Promise<T>,
) {
  const session = useSyncExternalStore(subscribeSession, getSession);
  const environment = useSyncExternalStore(subscribeEnvironment, getEnvironment);
  return useQuery<T, ApiError>({
    queryKey: [
      'env',
      environmentKey(environment),
      'uid',
      session?.uid,
      'session',
      getSessionRevision(),
      service,
      resource,
    ],
    enabled: session !== null,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await load(signal);
      } catch (error) {
        if (
          error instanceof ApiError ||
          signal.aborted ||
          (error instanceof Error && error.name === 'AbortError')
        )
          throw error;
        throw new ApiError(
          0,
          'request_error',
          error instanceof LocalizedError
            ? error.text
            : error instanceof Error
              ? error.message
              : message('error.request'),
        );
      }
    },
  });
}
