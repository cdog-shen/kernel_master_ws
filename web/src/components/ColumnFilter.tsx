import { Button, Flex, Input, Select } from 'antd';
import type { FilterDropdownProps } from 'antd/es/table/interface';
import {
  operatorOptions,
  readFilter,
  type FilterKind,
  type FilterOperator,
  type FilterRule,
} from './resourceFiltering';

interface ColumnFilterProps extends FilterDropdownProps {
  kind: FilterKind;
  label: string;
  options?: { label: string; value: string | number }[];
}

export function ColumnFilter({
  kind,
  label,
  options,
  selectedKeys,
  setSelectedKeys,
  confirm,
  clearFilters,
}: ColumnFilterProps) {
  const rule: FilterRule = readFilter(selectedKeys[0]) ?? {
    operator: kind === 'text' ? 'contains' : 'equals',
    value: '',
  };
  const update = (patch: Partial<FilterRule>) =>
    setSelectedKeys([JSON.stringify({ ...rule, ...patch })]);
  const withoutValue = rule.operator === 'isEmpty' || rule.operator === 'isNotEmpty';
  const apply = () => confirm({ closeDropdown: true });
  const choices =
    kind === 'boolean'
      ? [
          { label: '启用 / 是', value: 'true' },
          { label: '停用 / 否', value: 'false' },
        ]
      : options?.map((option) => ({ label: option.label, value: String(option.value) }));
  return (
    <Flex vertical gap={8} className="w-64 p-3" onKeyDown={(event) => event.stopPropagation()}>
      <Select<FilterOperator>
        aria-label={`${label}筛选运算符`}
        value={rule.operator}
        options={operatorOptions(kind)}
        onChange={(operator) => update({ operator })}
      />
      {!withoutValue &&
        (choices?.length ? (
          <Select
            aria-label={`${label}筛选值`}
            value={rule.value || undefined}
            allowClear
            options={choices}
            onChange={(value?: string) => update({ value: value ?? '' })}
          />
        ) : (
          <Input
            aria-label={`${label}筛选值`}
            type={kind === 'number' ? 'number' : 'text'}
            value={rule.value}
            onChange={(event) => update({ value: event.target.value })}
            onPressEnter={() => {
              if (rule.value !== '') apply();
            }}
          />
        ))}
      <Flex gap={8}>
        <Button
          type="primary"
          size="small"
          disabled={!withoutValue && rule.value === ''}
          onClick={apply}
        >
          应用
        </Button>
        <Button size="small" onClick={() => clearFilters?.({ confirm: true, closeDropdown: true })}>
          清除
        </Button>
      </Flex>
    </Flex>
  );
}
