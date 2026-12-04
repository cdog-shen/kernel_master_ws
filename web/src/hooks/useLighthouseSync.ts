import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { appConfig } from '@/app.config';
import { ApiError } from '@/api/core';
import { environmentKey, getEnvironment, subscribeEnvironment } from '@/api/environment';
import { fetchJobLog, submitLighthouseSync } from '@/api/lighthouse';
import {
  evaluateLighthouseLog,
  trackingExpired,
  type LighthouseSyncState,
  type SyncStats,
} from '@/api/lighthouseState';
import { getSession, getSessionRevision, subscribeSession } from '@/api/session';
import type { MessageKey } from '@/i18n';

interface TrackedTask {
  id: string;
  environment: string;
  uid: number;
  revision: string;
  startedAt: number;
}

function logKey(task: TrackedTask) {
  return [
    'env',
    task.environment,
    'uid',
    task.uid,
    'session',
    task.revision,
    'jobCenter',
    'sync-log',
    task.id,
  ];
}

export function useLighthouseSync() {
  const queryClient = useQueryClient();
  const session = useSyncExternalStore(subscribeSession, getSession);
  const environment = useSyncExternalStore(subscribeEnvironment, getEnvironment);
  const key = environmentKey(environment);
  const sessionRevision = getSessionRevision();
  const [task, setTask] = useState<TrackedTask | null>(null);
  const [state, setState] = useState<LighthouseSyncState>('idle');
  const [feedback, setFeedback] = useState<{ key: MessageKey; error?: Error } | null>(null);
  const [stats, setStats] = useState<SyncStats | null>(null);
  const stateRef = useRef<LighthouseSyncState>('idle');
  const generation = useRef(0);
  const active = useRef(false);
  const taskToken = useRef<string | null>(null);
  const pendingSubmit = useRef<AbortController | null>(null);
  const { mutateAsync, reset, isPending } = useMutation<string, Error, AbortSignal>({
    mutationKey: [
      'env',
      key,
      'uid',
      session?.uid,
      'session',
      sessionRevision,
      'jobCenter',
      'lighthouse-sync',
    ],
    mutationFn: submitLighthouseSync,
    retry: false,
  });
  const transition = useCallback(
    (
      next: LighthouseSyncState,
      key: MessageKey | null,
      nextStats: SyncStats | null = null,
      error?: Error,
    ) => {
      stateRef.current = next;
      setState(next);
      setFeedback(key ? { key, error } : null);
      setStats(nextStats);
      if (next !== 'running') active.current = false;
    },
    [],
  );

  useEffect(() => {
    generation.current += 1;
    pendingSubmit.current?.abort();
    taskToken.current = null;
    setTask(null);
    transition('idle', null);
    reset();
    return () => {
      generation.current += 1;
      pendingSubmit.current?.abort();
      active.current = false;
    };
  }, [key, session?.uid, session?.token, sessionRevision, transition, reset]);

  const ownsTask =
    !!task &&
    task.environment === key &&
    task.uid === session?.uid &&
    task.revision === sessionRevision &&
    taskToken.current === session?.token;
  const queryKey = useMemo(
    () =>
      task
        ? logKey(task)
        : [
            'env',
            key,
            'uid',
            session?.uid,
            'session',
            sessionRevision,
            'jobCenter',
            'sync-log',
            null,
          ],
    [task, key, session?.uid, sessionRevision],
  );
  const logs = useQuery({
    queryKey,
    enabled: ownsTask && state === 'running',
    retry: false,
    staleTime: 0,
    refetchInterval: ownsTask && state === 'running' ? appConfig.lighthouse.pollingMs : false,
    refetchIntervalInBackground: false,
    queryFn: ({ signal }) => {
      if (
        !task ||
        environmentKey() !== task.environment ||
        getSession()?.uid !== task.uid ||
        getSessionRevision() !== task.revision ||
        getSession()?.token !== taskToken.current ||
        stateRef.current !== 'running'
      ) {
        throw new DOMException('跟踪上下文已变更', 'AbortError');
      }
      return fetchJobLog(task.id, signal);
    },
  });

  useEffect(() => {
    if (!task) return;
    return () => {
      void queryClient.cancelQueries({ queryKey: logKey(task), exact: true });
    };
  }, [task, queryClient]);

  useEffect(() => {
    if (!task || !ownsTask || state !== 'running') return;
    const expire = () => {
      if (stateRef.current !== 'running') return;
      if (!trackingExpired(task.startedAt, Date.now(), appConfig.lighthouse.trackingTimeoutMs)) {
        timer = window.setTimeout(expire, appConfig.lighthouse.pollingMs);
        return;
      }
      transition('tracking-timeout', 'lighthouse.trackingExpired');
      void queryClient.cancelQueries({ queryKey: logKey(task), exact: true });
    };
    let timer = window.setTimeout(
      expire,
      Math.max(0, task.startedAt + appConfig.lighthouse.trackingTimeoutMs - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [task, ownsTask, state, queryClient, transition]);

  useEffect(() => {
    if (!task || !ownsTask || stateRef.current !== 'running') return;
    if (logs.error instanceof ApiError && [400, 403, 404].includes(logs.error.status)) {
      transition('tracking-error', 'lighthouse.logDenied');
      return;
    }
    if (!logs.data) return;
    const matches = logs.data.filter((log) => log.id === task.id);
    if (!matches.length && !logs.data.length) return;
    if (matches.length !== 1) {
      transition('tracking-error', 'lighthouse.logMismatch');
      return;
    }
    if (trackingExpired(task.startedAt, Date.now(), appConfig.lighthouse.trackingTimeoutMs)) {
      transition('tracking-timeout', 'lighthouse.trackingExpired');
      return;
    }
    const result = evaluateLighthouseLog(matches[0], appConfig.lighthouse.script);
    transition(result.state, result.messageKey, result.stats ?? null);
    if (result.state === 'succeeded') {
      void queryClient.invalidateQueries({
        queryKey: [
          'env',
          task.environment,
          'uid',
          task.uid,
          'session',
          task.revision,
          'cmdb',
          'lighthouse',
        ],
        exact: true,
      });
    }
  }, [task, ownsTask, logs.data, logs.error, queryClient, transition]);

  const start = useCallback(async () => {
    const owner = getSession();
    if (active.current || !owner) return;
    const ownerEnvironment = environmentKey();
    const ownerRevision = getSessionRevision();
    const sequence = ++generation.current;
    const controller = new AbortController();
    pendingSubmit.current = controller;
    taskToken.current = null;
    setTask(null);
    transition('idle', 'lighthouse.submitPending');
    active.current = true;
    const current = () =>
      generation.current === sequence &&
      environmentKey() === ownerEnvironment &&
      getSessionRevision() === ownerRevision &&
      getSession()?.token === owner.token &&
      getSession()?.uid === owner.uid;
    const timeout = window.setTimeout(
      () => controller.abort(),
      appConfig.lighthouse.submitTimeoutMs,
    );
    try {
      const id = await mutateAsync(controller.signal);
      if (!current()) return;
      const nextTask: TrackedTask = {
        id,
        environment: ownerEnvironment,
        uid: owner.uid,
        revision: ownerRevision,
        startedAt: Date.now(),
      };
      queryClient.removeQueries({ queryKey: logKey(nextTask), exact: true });
      taskToken.current = owner.token;
      setTask(nextTask);
      transition('running', 'lighthouse.submitAccepted');
    } catch (error) {
      if (!current()) return;
      const uncertain =
        controller.signal.aborted ||
        !(error instanceof ApiError) ||
        ['network_error', 'invalid_response'].includes(error.code) ||
        error.status >= 500;
      transition(
        uncertain ? 'submission-unknown' : 'failed',
        uncertain ? 'lighthouse.submitUnconfirmed' : 'lighthouse.submitFailed',
        null,
        error instanceof Error && !uncertain ? error : undefined,
      );
    } finally {
      window.clearTimeout(timeout);
      if (pendingSubmit.current === controller) pendingSubmit.current = null;
      if (generation.current === sequence && stateRef.current !== 'running') active.current = false;
    }
  }, [mutateAsync, queryClient, transition]);

  const feedbackMessage: typeof feedback =
    ownsTask && state === 'running' && logs.error ? { key: 'lighthouse.logUnavailable' } : feedback;
  return {
    start,
    taskId: ownsTask ? (task?.id ?? null) : null,
    state,
    feedback: feedbackMessage,
    stats,
    isRunning: isPending || (ownsTask && state === 'running'),
  };
}
