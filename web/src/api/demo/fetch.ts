import { appConfig } from '@/app.config';
import { createTranslator, type MessageKey } from '@/i18n';
import { getApiRoot, type ServiceName } from '../environment';
import type { JobLog } from '../types';
import { DEMO_PASSWORD, DEMO_TOKEN, DEMO_USERNAME, demoUser } from './account';
import {
  access,
  cloudAccounts,
  cronJobs,
  groups,
  instances,
  profile,
  services,
  subsystems,
  users,
} from './fixtures';

const watchmanLists = new Map<string, readonly unknown[]>([
  ['GET /user', users],
  ['GET /group', groups],
  ['GET /service', services],
  ['GET /access', access],
  ['GET /subsystem', subsystems],
]);
let jobSequence = 0;
let latestJob: JobLog | undefined;

function ok<T>(key: string, data: T): Response {
  return Response.json({ code: 200, key, data });
}

const defaultText = createTranslator(appConfig.i18n.defaultLocale);

function fail(status: number, key: Extract<MessageKey, `demo.${string}`>): Response {
  return Response.json({ code: status, key, msg: defaultText(key) }, { status });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readBody(input: Request): Promise<Record<string, unknown> | null> {
  let value: unknown;
  try {
    value = await input.json();
  } catch {
    value = null;
  }
  input.signal.throwIfAborted();
  return isObject(value) ? value : null;
}

async function jobResponse(input: Request, endpoint: string): Promise<Response | undefined> {
  switch (endpoint) {
    case 'POST /cron/get':
      return (await readBody(input))
        ? ok('Demo cron list', cronJobs)
        : fail(400, 'demo.invalidCronQuery');
    case 'POST /script/async': {
      const body = await readBody(input);
      if (body?.script !== appConfig.lighthouse.script || !isObject(body.params)) {
        return fail(400, 'demo.invalidSync');
      }
      latestJob = {
        id: `demo-lighthouse-${++jobSequence}`,
        script: body.script,
        exec_type: 'async',
        commander: 'demo',
        worker: 'demo',
        status: 1,
        params: body.params,
        result: '',
        finish_time: '',
        update_time: new Date().toISOString(),
        comment: '本地演示，不执行云端任务',
      };
      return ok('Demo job submitted', latestJob.id);
    }
    case 'POST /log/get': {
      const body = await readBody(input);
      if (typeof body?.id !== 'string' || !body.id) {
        return fail(400, 'demo.missingLogId');
      }
      if (latestJob?.id !== body.id) return ok('Demo job log', []);
      const snapshot = latestJob;
      if (snapshot.status === 1) {
        const finished = new Date().toISOString();
        latestJob = {
          ...snapshot,
          status: 2,
          result: JSON.stringify({ code: 200, data: { info: 'ok' } }),
          finish_time: finished,
          update_time: finished,
        };
      }
      return ok('Demo job log', [snapshot]);
    }
    default:
      return undefined;
  }
}

export async function demoFetch(input: Request, service: ServiceName): Promise<Response> {
  input.signal.throwIfAborted();
  const root = new URL(getApiRoot(service));
  const url = new URL(input.url);
  const prefix = root.pathname.replace(/\/+$/, '');
  if (url.origin !== root.origin || !url.pathname.startsWith(`${prefix}/`)) {
    return fail(404, 'demo.unknownEndpoint');
  }
  const endpoint = `${input.method} ${url.pathname.slice(prefix.length)}`;

  if (service === 'watchman' && endpoint === 'POST /auth/login') {
    const body = await readBody(input);
    if (body?.username !== DEMO_USERNAME || body.passwd !== DEMO_PASSWORD) {
      return fail(401, 'demo.useDemoAccount');
    }
    return ok('Demo login', { uid: demoUser.id, token: DEMO_TOKEN, token_type: 'Bearer' });
  }

  if (input.headers.get('Authorization') !== `Bearer ${DEMO_TOKEN}`) {
    return fail(401, 'demo.sessionExpired');
  }
  if (service === 'watchman' && endpoint === `GET /auth/me/${demoUser.id}`) {
    return ok('Demo current user', profile);
  }
  if (service === 'watchman' && endpoint === 'POST /auth/logout') {
    const body = await readBody(input);
    if (body?.username !== DEMO_USERNAME) return fail(400, 'demo.userMismatch');
    return ok('Demo logout', null);
  }
  if (service === 'watchman') {
    const rows = watchmanLists.get(endpoint);
    if (rows) return ok('Demo list', rows);
  }
  if (service === 'cloudApi' && endpoint === 'POST /account_db/get') {
    return ok('Demo cloud accounts', cloudAccounts);
  }
  if (service === 'cmdb' && endpoint === 'POST /table/query') {
    const body = await readBody(input);
    if (body?.table !== 'lighthouse' || !isObject(body.query)) {
      return fail(400, 'demo.invalidInstanceQuery');
    }
    return ok('Demo Lighthouse instances', instances);
  }
  if (service === 'jobCenter') {
    const response = await jobResponse(input, endpoint);
    if (response) return response;
  }
  return fail(404, 'demo.unknownEndpoint');
}
