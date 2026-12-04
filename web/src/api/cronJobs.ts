import { jobCenterClient } from './client';
import { unwrapList } from './mailman';
import { useResourceQuery } from './query';

export function useCronJobs() {
  return useResourceQuery('jobCenter', 'cron', async (signal) => {
    const { data } = await jobCenterClient().POST('/cron/get', { body: {}, signal });
    return unwrapList(data);
  });
}
