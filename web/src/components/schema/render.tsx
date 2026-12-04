import type { ReactNode } from 'react';
import type { Translate } from '@/i18n';
import { getFieldType } from './registry';
import type { ProColumn } from './types';

/**
 * 值展示的统一出口: DetailDrawer / DeleteModal / BaseCard 共用。
 * password 恒掩码;boolean 显 是/否;对象 JSON 化;空值使用列级 emptyText(默认 "-")。
 */
export function formatValue<T>(col: ProColumn<T>, value: unknown, t: Translate): ReactNode {
  if (col.fieldType === 'password') return value ? '******' : (col.emptyText ?? '-');
  if (value === null || value === undefined || value === '') return col.emptyText ?? '-';
  if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no');
  if (col.fieldType === 'select' || col.fieldType === 'radio') {
    const hit = col.options?.find((o) => o.value === value);
    if (hit) return hit.label;
  }
  if (col.fieldType === 'jsonView' && typeof value === 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return JSON.stringify(value);
}

function fieldTypeName<T>(col: ProColumn<T>): string {
  return typeof col.fieldType === 'string' ? col.fieldType : 'input';
}

function looseColumn<T>(col: ProColumn<T>): ProColumn<Record<string, unknown>> {
  return col as unknown as ProColumn<Record<string, unknown>>;
}

/** 渲染单个字段控件(表单/搜索栏),未知 fieldType 回退 input */
export function renderField<T>(col: ProColumn<T>, scene: 'form' | 'search'): ReactNode {
  const entry = getFieldType(fieldTypeName(col)) ?? getFieldType('input');
  return entry?.renderer({ column: looseColumn(col), scene }) ?? null;
}

export function fieldValuePropName<T>(col: ProColumn<T>): string {
  return getFieldType(fieldTypeName(col))?.valuePropName ?? 'value';
}

export function isSelfManaged<T>(col: ProColumn<T>): boolean {
  return getFieldType(fieldTypeName(col))?.selfManaged === true;
}
