import { Tag } from 'antd';
import type { Access, Group, Service, Subsystem, User } from '@/api/types';
import { defineColumns, type ProColumn } from '@/components/schema';

const identity = {
  dataIndex: 'id',
  title: 'ID',
  fieldType: 'number',
  width: 90,
  card: true,
  hiddenIn: ['create', 'edit'],
} satisfies ProColumn<{ id: number }>;
const updated = {
  dataIndex: 'update_time',
  title: '更新时间',
  fieldType: false,
  width: 200,
} satisfies ProColumn<{ update_time: string }>;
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

export const userColumns = defineColumns<User>([
  identity,
  { dataIndex: 'username', title: '用户名', fieldType: 'input', searchable: true, card: true },
  { dataIndex: 'full_name', title: '全名', fieldType: 'input', searchable: true, card: true },
  enabled,
  {
    dataIndex: 'auth_source',
    title: '认证来源',
    fieldType: 'select',
    options: [
      { label: '数据库', value: 'db' },
      { label: 'LDAP', value: 'ldap' },
    ],
    card: true,
  },
  { dataIndex: 'contact', title: '联系方式', fieldType: 'jsonView', card: true },
  { dataIndex: 'last_login', title: '最近登录', fieldType: false, width: 200, card: true },
  updated,
]);

export const groupColumns = defineColumns<Group>([
  identity,
  {
    dataIndex: 'group_name',
    title: '用户组名称',
    fieldType: 'input',
    searchable: true,
    card: true,
  },
  enabled,
  { dataIndex: 'user_ids', title: '用户 ID', fieldType: 'jsonView', card: true },
  updated,
]);

export const serviceColumns = defineColumns<Service>([
  identity,
  {
    dataIndex: 'service_name',
    title: '服务名称',
    fieldType: 'input',
    searchable: true,
    card: true,
  },
  { dataIndex: 'nick_name', title: '显示名称', fieldType: 'input', searchable: true, card: true },
  { dataIndex: 'service_point', title: '服务入口', fieldType: 'input', card: true },
  enabled,
  updated,
]);

export const accessColumns = defineColumns<Access>([
  identity,
  { dataIndex: 'service_id', title: '服务 ID', fieldType: 'number', searchable: true, card: true },
  { dataIndex: 'group_id', title: '用户组 ID', fieldType: 'number', searchable: true, card: true },
  {
    dataIndex: 'group_access',
    title: '权限',
    fieldType: 'select',
    options: [
      { label: '无权限', value: 0 },
      { label: '只读', value: 1 },
      { label: '读写', value: 2 },
    ],
    card: true,
  },
  enabled,
  { dataIndex: 'comment', title: '备注', fieldType: 'textarea', card: true },
  updated,
]);

export const subsystemColumns = defineColumns<Subsystem>([
  identity,
  {
    dataIndex: 'subsys_name',
    title: '子系统名称',
    fieldType: 'input',
    searchable: true,
    card: true,
  },
  { dataIndex: 'url', title: '服务地址', fieldType: 'input', width: 280, card: true },
  enabled,
  { dataIndex: 'relate_service_id', title: '所属服务 ID', fieldType: 'number', card: true },
  { dataIndex: 'token', title: '内部 Token', fieldType: 'password' },
  updated,
]);
