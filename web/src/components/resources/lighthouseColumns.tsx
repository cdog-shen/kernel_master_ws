import { Tag } from 'antd';
import type { LighthouseView } from '@/api/types';
import { defineColumns } from '@/components/schema';

const COLORS: Record<string, string> = {
  RUNNING: 'success',
  STOPPED: 'default',
  PENDING: 'processing',
  REBOOTING: 'processing',
  ERROR: 'error',
  FAILED: 'error',
};

export const lighthouseColumns = defineColumns<LighthouseView>([
  { dataIndex: 'id', title: 'ID', fieldType: 'number', width: 90, hiddenIn: ['create', 'edit'] },
  {
    dataIndex: 'instance_id',
    title: '实例 ID',
    fieldType: 'input',
    width: 220,
    searchable: true,
    card: true,
  },
  {
    dataIndex: 'instance_name',
    title: '实例名称',
    fieldType: 'input',
    searchable: true,
    card: true,
  },
  { dataIndex: 'cloud_name', title: '云厂商', fieldType: 'input', searchable: true, card: true },
  {
    dataIndex: 'status',
    title: '状态',
    fieldType: 'input',
    render: (value: string) => <Tag color={COLORS[value] ?? 'default'}>{value}</Tag>,
    card: true,
  },
  { dataIndex: 'cloud_account', title: '云账号', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'region', title: '地域', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'zone', title: '可用区', fieldType: 'input', card: true },
  {
    dataIndex: 'nip',
    title: '私网地址',
    fieldType: 'input',
    width: 230,
    card: true,
    emptyText: '未提供',
  },
  { dataIndex: 'wip', title: '公网地址', fieldType: 'input', width: 230, emptyText: '未提供' },
  { dataIndex: 'bandwidth', title: '带宽 (Mbps)', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'os_type', title: '系统类型', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'os_name', title: '系统名称', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'image_id', title: '镜像 ID', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'instance_type', title: '实例类型', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'internet_charge_type', title: '网络计费', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'is_link_server', title: '关联服务器', fieldType: 'switch', emptyText: '未提供' },
  { dataIndex: 'project', title: '项目', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'subnet_id', title: '子网 ID', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'vpc_id', title: 'VPC ID', fieldType: 'input', emptyText: '未提供' },
  { dataIndex: 'create_at', title: '创建时间', fieldType: false, width: 200, emptyText: '未提供' },
  { dataIndex: 'update_at', title: '更新时间', fieldType: false, width: 200 },
  { dataIndex: 'tag', title: '标签', fieldType: 'jsonView', hidden: true },
  { dataIndex: 'full_info', title: '云端原始信息', fieldType: 'jsonView', hidden: true },
  { dataIndex: 'attach_info', title: '附加信息', fieldType: 'jsonView', hidden: true },
]);
