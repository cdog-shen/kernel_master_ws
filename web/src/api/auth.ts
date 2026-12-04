import { message } from '@/i18n/error';
import { ApiError } from './core';
import { watchmanClient } from './client';
import { getApiRoot } from './environment';
import { unwrapMailMan } from './mailman';
import { getSession } from './session';
import { sendRequest } from './transport';

export async function loginRequest(username: string, passwd: string) {
  const { data } = await watchmanClient().POST('/auth/login', { body: { username, passwd } });
  return unwrapMailMan(data);
}

export async function fetchCurrentUser(uid: number, signal?: AbortSignal) {
  const { data } = await watchmanClient().GET('/auth/me/{id}', {
    params: { path: { id: uid } },
    signal,
  });
  const profile = unwrapMailMan(data);
  if (
    profile.ubi?.id !== uid ||
    typeof profile.ubi.username !== 'string' ||
    !Array.isArray(profile.ugi) ||
    !Array.isArray(profile.uai) ||
    !Array.isArray(profile.usi)
  ) {
    throw new ApiError(0, 'invalid_response', message('error.profileMismatch'));
  }
  return profile;
}

export async function logoutRequest(username: string, signal: AbortSignal): Promise<void> {
  const root = getApiRoot('watchman');
  const session = getSession();
  if (!session) return;
  const request = new Request(`${root}/auth/logout`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
    },
    body: JSON.stringify({ username }),
    signal,
    credentials: 'omit',
    redirect: 'error',
  });
  const response = await sendRequest(request, 'watchman');
  await response.body?.cancel();
}
