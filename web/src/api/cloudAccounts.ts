import { cloudApiClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useCloudAccounts() {
  return useResourceQuery('cloudApi', 'accounts', async (signal) => {
    const { data } = await cloudApiClient().POST('/account_db/get', { signal });
    return unwrapList(data);
  });
}
