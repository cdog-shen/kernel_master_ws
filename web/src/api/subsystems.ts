import { watchmanClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useSubsystems() {
  return useResourceQuery('watchman', 'subsystems', async (signal) => {
    const { data } = await watchmanClient().GET('/subsystem', { signal });
    return unwrapList(data);
  });
}
