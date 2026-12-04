import { Tag } from 'antd';
import { type ProColumn } from '@/components/schema';
import type { Translate } from '@/i18n';

export function enabledText(t: Translate, enabled: boolean): string {
  return t(enabled ? 'common.enabled' : 'common.disabled');
}

export function enabledColumn(t: Translate) {
  return {
    dataIndex: 'is_enable',
    title: t('fields.status'),
    fieldType: 'switch',
    searchable: true,
    width: 110,
    render: (value: boolean) => (
      <Tag color={value ? 'success' : 'default'}>{enabledText(t, value)}</Tag>
    ),
  } satisfies ProColumn<{ is_enable: boolean }>;
}

export function updatedColumn(t: Translate) {
  return {
    dataIndex: 'update_time',
    title: t('fields.updated'),
    fieldType: false,
    width: 200,
  } satisfies ProColumn<{ update_time: string }>;
}
