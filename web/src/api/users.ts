import { watchmanClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useUsers() {
  return useResourceQuery('watchman', 'users', async (signal) => {
    const { data } = await watchmanClient().GET('/user', { signal });
    return unwrapList(data);
  });
}
