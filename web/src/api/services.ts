import { watchmanClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useServices() {
  return useResourceQuery('watchman', 'services', async (signal) => {
    const { data } = await watchmanClient().GET('/service', { signal });
    return unwrapList(data);
  });
}
