import { Tag } from 'antd';
import type { LighthouseView } from '@/api/types';
import { defineColumns } from '@/components/schema';
import type { MessageKey, Translate } from '@/i18n';

const states = new Map<string, [MessageKey, string]>([
  ['RUNNING', ['instance.running', 'success']],
  ['STOPPED', ['instance.stopped', 'default']],
  ['PENDING', ['instance.pending', 'processing']],
  ['REBOOTING', ['instance.rebooting', 'processing']],
  ['ERROR', ['instance.error', 'error']],
  ['FAILED', ['instance.failed', 'error']],
]);

export function lighthouseColumns(t: Translate) {
  const emptyText = t('common.notProvided');
  return defineColumns<LighthouseView>([
    { dataIndex: 'id', title: 'ID', fieldType: 'number', width: 90, hiddenIn: ['create', 'edit'] },
    {
      dataIndex: 'instance_id',
      title: t('fields.instanceId'),
      fieldType: 'input',
      width: 220,
      searchable: true,
      card: true,
      emptyText,
    },
    {
      dataIndex: 'instance_name',
      title: t('fields.instanceName'),
      fieldType: 'input',
      searchable: true,
      card: true,
      emptyText,
    },
    {
      dataIndex: 'cloud_name',
      title: t('fields.provider'),
      fieldType: 'input',
      searchable: true,
      card: true,
      emptyText,
    },
    {
      dataIndex: 'status',
      title: t('fields.status'),
      fieldType: 'input',
      emptyText,
      render: (value: string | null) => {
        if (value === null) return emptyText;
        const state = states.get(value);
        return (
          <Tag color={state?.[1] ?? 'default'}>
            {state ? t('instance.stateAndCode', { label: t(state[0]), code: value }) : value}
          </Tag>
        );
      },
      card: true,
    },
    { dataIndex: 'cloud_account', title: t('nav.cloudAccounts'), fieldType: 'input', emptyText },
    { dataIndex: 'region', title: t('fields.region'), fieldType: 'input', emptyText },
    { dataIndex: 'zone', title: t('fields.zone'), fieldType: 'input', card: true, emptyText },
    {
      dataIndex: 'nip',
      title: t('fields.privateIp'),
      fieldType: 'input',
      width: 230,
      card: true,
      emptyText,
    },
    { dataIndex: 'wip', title: t('fields.publicIp'), fieldType: 'input', width: 230, emptyText },
    { dataIndex: 'bandwidth', title: t('fields.bandwidth'), fieldType: 'input', emptyText },
    { dataIndex: 'os_type', title: t('fields.platform'), fieldType: 'input', emptyText },
    { dataIndex: 'os_name', title: t('fields.os'), fieldType: 'input', emptyText },
    { dataIndex: 'image_id', title: t('fields.imageId'), fieldType: 'input', emptyText },
    { dataIndex: 'instance_type', title: t('fields.instanceType'), fieldType: 'input', emptyText },
    {
      dataIndex: 'internet_charge_type',
      title: t('fields.billing'),
      fieldType: 'input',
      emptyText,
    },
    {
      dataIndex: 'is_link_server',
      title: t('fields.linkedServer'),
      fieldType: 'switch',
      emptyText,
    },
    { dataIndex: 'project', title: t('fields.project'), fieldType: 'input', emptyText },
    { dataIndex: 'subnet_id', title: t('fields.subnet'), fieldType: 'input', emptyText },
    { dataIndex: 'vpc_id', title: 'VPC ID', fieldType: 'input', emptyText },
    { dataIndex: 'create_at', title: t('fields.created'), fieldType: false, width: 200, emptyText },
    { dataIndex: 'update_at', title: t('fields.updated'), fieldType: false, width: 200 },
    { dataIndex: 'tag', title: t('fields.tags'), fieldType: 'jsonView', hidden: true },
    { dataIndex: 'full_info', title: t('fields.cloudInfo'), fieldType: 'jsonView', hidden: true },
    { dataIndex: 'attach_info', title: t('fields.extraInfo'), fieldType: 'jsonView', hidden: true },
  ]);
}
