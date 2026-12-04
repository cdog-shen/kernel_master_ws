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
  message: string;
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
    return { state: 'tracking-error', message: '任务脚本与本次同步请求不一致，不能确认结果。' };
  if (log.status === 1) return { state: 'running', message: '任务已投递，等待或正在执行。' };
  if (log.status === 0)
    return {
      state: 'failed',
      message: '任务执行失败，请依据任务 ID 查看 worker 日志与部分完成情况。',
    };
  if (log.status !== 2)
    return { state: 'tracking-error', message: '无法识别任务状态，不能确认执行结果。' };
  let result: unknown;
  try {
    result = JSON.parse(log.result);
  } catch {
    return {
      state: 'tracking-error',
      message: '进程已结束，但业务结果不是有效 JSON，不能确认同步成功。',
    };
  }
  if (
    !result ||
    typeof result !== 'object' ||
    !('code' in result) ||
    typeof result.code !== 'number'
  ) {
    return { state: 'tracking-error', message: '进程已结束，但缺少业务状态码，不能确认同步成功。' };
  }
  if (result.code !== 200)
    return { state: 'failed', message: '脚本报告业务失败，请依据任务 ID 查看 worker 日志。' };
  return {
    state: 'succeeded',
    message: '演示任务已返回成功状态。',
    ...('data' in result && isStats(result.data) ? { stats: result.data } : {}),
  };
}
