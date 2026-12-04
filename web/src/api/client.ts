import createClient from 'openapi-fetch';
import { coreFetch } from './core';
import { getApiRoot, type ServiceName } from './environment';
import type { paths as WatchmanPaths } from './generated/watchman';
import type { paths as CloudApiPaths } from './generated/cloud-api';
import type { paths as CmdbPaths } from './generated/cmdb';
import type { paths as JobCenterPaths } from './generated/jc-commander';

function transport(service: ServiceName) {
  return (input: RequestInfo | URL, init?: RequestInit) =>
    coreFetch(new Request(input, init), service);
}

export function watchmanClient() {
  return createClient<WatchmanPaths>({
    baseUrl: getApiRoot('watchman'),
    fetch: transport('watchman'),
  });
}

export function cloudApiClient() {
  return createClient<CloudApiPaths>({
    baseUrl: getApiRoot('cloudApi'),
    fetch: transport('cloudApi'),
  });
}

export function cmdbClient() {
  return createClient<CmdbPaths>({ baseUrl: getApiRoot('cmdb'), fetch: transport('cmdb') });
}

export function jobCenterClient() {
  return createClient<JobCenterPaths>({
    baseUrl: getApiRoot('jobCenter'),
    fetch: transport('jobCenter'),
  });
}
