import { appConfig } from '@/app.config';
import { message } from '@/i18n/error';
import { cmdbClient, jobCenterClient } from './client';
import { ApiError } from './core';
import { normalizeLighthouse } from './lighthouseView';
import { unwrapList, unwrapMailMan } from './mailman';
import { useResourceQuery } from './query';

export function useLighthouseInstances() {
  return useResourceQuery('cmdb', 'lighthouse', async (signal) => {
    const { data } = await cmdbClient().POST('/table/query', {
      body: { table: 'lighthouse', query: {} },
      signal,
    });
    return unwrapList(data).map(normalizeLighthouse);
  });
}

export async function submitLighthouseSync(signal: AbortSignal): Promise<string> {
  const { data } = await jobCenterClient().POST('/script/async', {
    body: { script: appConfig.lighthouse.script, params: {} },
    signal,
  });
  const id = unwrapMailMan(data);
  if (typeof id !== 'string' || !id.trim() || /\s/.test(id))
    throw new ApiError(0, 'invalid_response', message('error.missingTaskId'));
  return id;
}

export async function fetchJobLog(id: string, signal: AbortSignal) {
  const { data } = await jobCenterClient().POST('/log/get', { body: { id }, signal });
  return unwrapList(data);
}
