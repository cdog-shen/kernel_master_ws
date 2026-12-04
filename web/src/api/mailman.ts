import { message as localMessage } from '@/i18n/error';
import { ApiError } from './core';

export interface MailManOk<T> {
  code: number;
  key: string;
  data: T;
}

export function unwrapMailMan<T>(value: MailManOk<T> | undefined): T {
  if (!value || typeof value !== 'object' || typeof value.code !== 'number') {
    throw new ApiError(0, 'invalid_response', localMessage('error.protocol'));
  }
  if (value.code !== 200) {
    const message = 'msg' in value && typeof value.msg === 'string' ? value.msg : value.key;
    throw new ApiError(value.code, String(value.code), message || localMessage('error.operation'));
  }
  if (!('data' in value))
    throw new ApiError(0, 'invalid_response', localMessage('error.missingData'));
  return value.data;
}

export function unwrapList<T extends { id: string | number }>(
  value: MailManOk<T[]> | undefined,
): T[] {
  const rows = unwrapMailMan(value);
  if (
    !Array.isArray(rows) ||
    rows.some(
      (row) => !row || typeof row !== 'object' || !['number', 'string'].includes(typeof row.id),
    )
  ) {
    throw new ApiError(0, 'invalid_response', localMessage('error.missingRowId'));
  }
  return rows;
}
