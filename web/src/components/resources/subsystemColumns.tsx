import { Tag } from 'antd';
import type { CloudAccount, CronJob } from '@/api/types';
import { defineColumns, type ProColumn } from '@/components/schema';

const enabled = {
  dataIndex: 'is_enable',
  title: '状态',
  fieldType: 'switch',
  searchable: true,
  width: 110,
  render: (value: boolean) => (
    <Tag color={value ? 'success' : 'default'}>{value ? '启用' : '停用'}</Tag>
  ),
} satisfies ProColumn<{ is_enable: boolean }>;
const updated = {
  dataIndex: 'update_time',
  title: '更新时间',
  fieldType: false,
  width: 200,
} satisfies ProColumn<{ update_time: string }>;

export const cloudAccountColumns = defineColumns<CloudAccount>([
  { dataIndex: 'id', title: 'ID', fieldType: 'number', width: 90, hiddenIn: ['create', 'edit'] },
  { dataIndex: 'provider', title: '云厂商', fieldType: 'input', searchable: true, card: true },
  { dataIndex: 'nick_name', title: '账号昵称', fieldType: 'input', searchable: true, card: true },
  enabled,
  { dataIndex: 'ak', title: 'AK', fieldType: 'password' },
  { dataIndex: 'sk', title: 'SK', fieldType: 'password' },
  { dataIndex: 'comment', title: '备注', fieldType: 'textarea', card: true },
  updated,
]);

export const cronJobColumns = defineColumns<CronJob>([
  {
    dataIndex: 'id',
    title: '任务 ID',
    fieldType: 'input',
    width: 280,
    hiddenIn: ['create', 'edit'],
  },
  { dataIndex: 'script', title: '脚本', fieldType: 'input', searchable: true, card: true },
  { dataIndex: 'frequency', title: '频率', fieldType: 'number', card: true },
  { dataIndex: 'times', title: '次数', fieldType: 'number', card: true },
  { dataIndex: 'params', title: '参数', fieldType: 'jsonView', card: true },
  { dataIndex: 'comment', title: '备注', fieldType: 'textarea', card: true },
  enabled,
  { dataIndex: 'launch_at', title: '启动时间', fieldType: false, width: 200, card: true },
  updated,
]);
