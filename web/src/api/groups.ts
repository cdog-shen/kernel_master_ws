import { watchmanClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useGroups() {
  return useResourceQuery('watchman', 'groups', async (signal) => {
    const { data } = await watchmanClient().GET('/group', { signal });
    return unwrapList(data);
  });
}
