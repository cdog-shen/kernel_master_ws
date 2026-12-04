import type { Access, Group, Service, Subsystem, User } from '@/api/types';
import { defineColumns, type ProColumn } from '@/components/schema';
import type { Translate } from '@/i18n';
import { enabledColumn, updatedColumn } from './commonColumns';

const identity = {
  dataIndex: 'id',
  title: 'ID',
  fieldType: 'number',
  width: 90,
  card: true,
  hiddenIn: ['create', 'edit'],
} satisfies ProColumn<{ id: number }>;

export const userColumns = (t: Translate) =>
  defineColumns<User>([
    identity,
    {
      dataIndex: 'username',
      title: t('auth.username'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    {
      dataIndex: 'full_name',
      title: t('fields.name'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    enabledColumn(t),
    {
      dataIndex: 'auth_source',
      title: t('fields.authSource'),
      fieldType: 'select',
      options: [
        { label: t('fields.database'), value: 'db' },
        { label: 'LDAP', value: 'ldap' },
      ],
      card: true,
    },
    { dataIndex: 'contact', title: t('fields.contact'), fieldType: 'jsonView', card: true },
    {
      dataIndex: 'last_login',
      title: t('fields.lastLogin'),
      fieldType: false,
      width: 200,
      card: true,
    },
    updatedColumn(t),
  ]);

export const groupColumns = (t: Translate) =>
  defineColumns<Group>([
    identity,
    {
      dataIndex: 'group_name',
      title: t('fields.groupName'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    enabledColumn(t),
    { dataIndex: 'user_ids', title: t('fields.userIds'), fieldType: 'jsonView', card: true },
    updatedColumn(t),
  ]);

export const serviceColumns = (t: Translate) =>
  defineColumns<Service>([
    identity,
    {
      dataIndex: 'service_name',
      title: t('fields.serviceName'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    {
      dataIndex: 'nick_name',
      title: t('fields.displayName'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    { dataIndex: 'service_point', title: t('fields.servicePoint'), fieldType: 'input', card: true },
    enabledColumn(t),
    updatedColumn(t),
  ]);

export const accessColumns = (t: Translate) =>
  defineColumns<Access>([
    identity,
    {
      dataIndex: 'service_id',
      title: t('fields.serviceId'),
      fieldType: 'number',
      searchable: true,
      card: true,
    },
    {
      dataIndex: 'group_id',
      title: t('fields.groupId'),
      fieldType: 'number',
      searchable: true,
      card: true,
    },
    {
      dataIndex: 'group_access',
      title: t('fields.permission'),
      fieldType: 'select',
      options: [
        { label: t('fields.noAccess'), value: 0 },
        { label: t('fields.readOnly'), value: 1 },
        { label: t('fields.readWrite'), value: 2 },
      ],
      card: true,
    },
    enabledColumn(t),
    { dataIndex: 'comment', title: t('fields.notes'), fieldType: 'textarea', card: true },
    updatedColumn(t),
  ]);

export const subsystemColumns = (t: Translate) =>
  defineColumns<Subsystem>([
    identity,
    {
      dataIndex: 'subsys_name',
      title: t('fields.subsystemName'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    {
      dataIndex: 'url',
      title: t('fields.subsystemUrl'),
      fieldType: 'input',
      width: 280,
      card: true,
    },
    enabledColumn(t),
    {
      dataIndex: 'relate_service_id',
      title: t('fields.relatedService'),
      fieldType: 'number',
      card: true,
    },
    { dataIndex: 'token', title: t('fields.internalToken'), fieldType: 'password' },
    updatedColumn(t),
  ]);
