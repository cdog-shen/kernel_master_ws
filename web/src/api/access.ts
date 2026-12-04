import { watchmanClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useAccess() {
  return useResourceQuery('watchman', 'access', async (signal) => {
    const { data } = await watchmanClient().GET('/access', { signal });
    return unwrapList(data);
  });
}
