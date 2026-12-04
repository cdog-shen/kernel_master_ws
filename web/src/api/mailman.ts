import { ApiError } from './core';

export interface MailManOk<T> {
  code: number;
  key: string;
  data: T;
}

export function unwrapMailMan<T>(value: MailManOk<T> | undefined): T {
  if (!value || typeof value !== 'object' || typeof value.code !== 'number') {
    throw new ApiError(0, 'invalid_response', '服务响应不符合 MailMan 协议');
  }
  if (value.code !== 200) {
    const message = 'msg' in value && typeof value.msg === 'string' ? value.msg : value.key;
    throw new ApiError(value.code, String(value.code), message || '业务操作失败');
  }
  if (!('data' in value)) throw new ApiError(0, 'invalid_response', '服务响应缺少 data');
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
    throw new ApiError(0, 'invalid_response', '服务列表缺少有效的记录标识');
  }
  return rows;
}
