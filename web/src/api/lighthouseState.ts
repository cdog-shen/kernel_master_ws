import type { MessageKey } from '@/i18n';
import type { JobLog } from './types';

export type LighthouseSyncState =
  | 'idle'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'tracking-timeout'
  | 'tracking-error'
  | 'submission-unknown';
export interface SyncStats {
  created: number;
  updated: number;
  total: number;
}
export interface LogEvaluation {
  state: 'running' | 'succeeded' | 'failed' | 'tracking-error';
  messageKey: MessageKey;
  stats?: SyncStats;
}

function isStats(value: unknown): value is SyncStats {
  if (
    !value ||
    typeof value !== 'object' ||
    !('created' in value) ||
    !('updated' in value) ||
    !('total' in value)
  )
    return false;
  const { created, updated, total } = value;
  return (
    typeof created === 'number' &&
    typeof updated === 'number' &&
    typeof total === 'number' &&
    Number.isSafeInteger(created) &&
    Number.isSafeInteger(updated) &&
    Number.isSafeInteger(total) &&
    created >= 0 &&
    updated >= 0 &&
    total >= 0 &&
    created + updated === total
  );
}

export function trackingExpired(startedAt: number, now: number, timeoutMs: number): boolean {
  return now - startedAt >= timeoutMs;
}

export function evaluateLighthouseLog(log: JobLog, expectedScript: string): LogEvaluation {
  if (log.script !== expectedScript)
    return { state: 'tracking-error', messageKey: 'lighthouse.scriptMismatch' };
  if (log.status === 1) return { state: 'running', messageKey: 'lighthouse.jobRunning' };
  if (log.status === 0) return { state: 'failed', messageKey: 'lighthouse.jobFailed' };
  if (log.status !== 2) return { state: 'tracking-error', messageKey: 'lighthouse.unknownStatus' };
  let result: unknown;
  try {
    result = JSON.parse(log.result);
  } catch {
    return { state: 'tracking-error', messageKey: 'lighthouse.invalidResult' };
  }
  if (
    !result ||
    typeof result !== 'object' ||
    !('code' in result) ||
    typeof result.code !== 'number'
  ) {
    return { state: 'tracking-error', messageKey: 'lighthouse.missingResultCode' };
  }
  if (result.code !== 200) return { state: 'failed', messageKey: 'lighthouse.resultFailed' };
  return {
    state: 'succeeded',
    messageKey: 'lighthouse.resultSucceeded',
    ...('data' in result && isStats(result.data) ? { stats: result.data } : {}),
  };
}
