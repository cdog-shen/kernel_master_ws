import type { MessageKey, Translate } from '@/i18n';

export type FilterKind = 'text' | 'number' | 'boolean';
export const FILTER_OPERATORS = {
  contains: 'filter.contains',
  equals: 'filter.equals',
  notEquals: 'filter.notEquals',
  startsWith: 'filter.startsWith',
  endsWith: 'filter.endsWith',
  greaterThan: 'filter.greaterThan',
  greaterOrEqual: 'filter.greaterOrEqual',
  lessThan: 'filter.lessThan',
  lessOrEqual: 'filter.lessOrEqual',
  isEmpty: 'filter.isEmpty',
  isNotEmpty: 'filter.isNotEmpty',
} as const satisfies Record<string, MessageKey>;
export type FilterOperator = keyof typeof FILTER_OPERATORS;
export interface FilterRule {
  operator: FilterOperator;
  value: string;
}

function isOperator(value: unknown): value is FilterOperator {
  return typeof value === 'string' && Object.hasOwn(FILTER_OPERATORS, value);
}

export function readFilter(value: unknown): FilterRule | null {
  if (typeof value !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('operator' in parsed) ||
      !isOperator(parsed.operator) ||
      !('value' in parsed) ||
      typeof parsed.value !== 'string'
    )
      return null;
    return { operator: parsed.operator, value: parsed.value };
  } catch {
    return null;
  }
}

export function valueText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function filterKind(
  fieldType?: string | false,
  options?: { value: string | number }[],
): FilterKind {
  if (fieldType === 'switch') return 'boolean';
  if (
    fieldType === 'number' ||
    (options?.length && options.every((option) => typeof option.value === 'number'))
  )
    return 'number';
  return 'text';
}

export function operatorOptions(kind: FilterKind, t: Translate) {
  const values: FilterOperator[] =
    kind === 'text'
      ? ['contains', 'equals', 'notEquals', 'startsWith', 'endsWith', 'isEmpty', 'isNotEmpty']
      : kind === 'number'
        ? [
            'equals',
            'notEquals',
            'greaterThan',
            'greaterOrEqual',
            'lessThan',
            'lessOrEqual',
            'isEmpty',
            'isNotEmpty',
          ]
        : ['equals', 'notEquals', 'isEmpty', 'isNotEmpty'];
  return values.map((value) => ({ value, label: t(FILTER_OPERATORS[value]) }));
}

export function matchesFilter(actual: unknown, rule: FilterRule | null, kind: FilterKind): boolean {
  if (!rule) return true;
  const empty =
    actual === null ||
    actual === undefined ||
    actual === '' ||
    (Array.isArray(actual) && actual.length === 0);
  if (rule.operator === 'isEmpty') return empty;
  if (rule.operator === 'isNotEmpty') return !empty;
  if (empty) return false;
  if (kind === 'number') {
    const left =
      typeof actual === 'number'
        ? actual
        : typeof actual === 'string' && actual.trim()
          ? Number(actual)
          : NaN;
    const right = rule.value.trim() ? Number(rule.value) : NaN;
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
    switch (rule.operator) {
      case 'equals':
        return left === right;
      case 'notEquals':
        return left !== right;
      case 'greaterThan':
        return left > right;
      case 'greaterOrEqual':
        return left >= right;
      case 'lessThan':
        return left < right;
      case 'lessOrEqual':
        return left <= right;
      default:
        return false;
    }
  }
  if (kind === 'boolean') {
    if (rule.operator !== 'equals' && rule.operator !== 'notEquals') return false;
    if (typeof actual !== 'boolean' || !['true', 'false'].includes(rule.value)) return false;
    return rule.operator === 'notEquals'
      ? actual !== (rule.value === 'true')
      : actual === (rule.value === 'true');
  }
  const left = valueText(actual).toLocaleLowerCase();
  const right = rule.value.toLocaleLowerCase();
  switch (rule.operator) {
    case 'equals':
      return left === right;
    case 'notEquals':
      return left !== right;
    case 'contains':
      return left.includes(right);
    case 'startsWith':
      return left.startsWith(right);
    case 'endsWith':
      return left.endsWith(right);
    default:
      return false;
  }
}

export function compareValues(left: unknown, right: unknown): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  if (typeof left === 'boolean' && typeof right === 'boolean') return Number(left) - Number(right);
  return valueText(left).localeCompare(valueText(right), 'zh-CN', { numeric: true });
}
