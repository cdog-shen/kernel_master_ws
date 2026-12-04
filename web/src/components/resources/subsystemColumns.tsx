import type { CloudAccount, CronJob } from '@/api/types';
import { defineColumns } from '@/components/schema';
import type { Translate } from '@/i18n';
import { enabledColumn, updatedColumn } from './commonColumns';

export const cloudAccountColumns = (t: Translate) =>
  defineColumns<CloudAccount>([
    { dataIndex: 'id', title: 'ID', fieldType: 'number', width: 90, hiddenIn: ['create', 'edit'] },
    {
      dataIndex: 'provider',
      title: t('fields.provider'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    {
      dataIndex: 'nick_name',
      title: t('fields.accountNickname'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    enabledColumn(t),
    { dataIndex: 'ak', title: 'AK', fieldType: 'password' },
    { dataIndex: 'sk', title: 'SK', fieldType: 'password' },
    { dataIndex: 'comment', title: t('fields.notes'), fieldType: 'textarea', card: true },
    updatedColumn(t),
  ]);

export const cronJobColumns = (t: Translate) =>
  defineColumns<CronJob>([
    {
      dataIndex: 'id',
      title: t('fields.taskId'),
      fieldType: 'input',
      width: 280,
      hiddenIn: ['create', 'edit'],
    },
    {
      dataIndex: 'script',
      title: t('fields.script'),
      fieldType: 'input',
      searchable: true,
      card: true,
    },
    { dataIndex: 'frequency', title: t('fields.frequency'), fieldType: 'number', card: true },
    { dataIndex: 'times', title: t('fields.runs'), fieldType: 'number', card: true },
    { dataIndex: 'params', title: t('fields.parameters'), fieldType: 'jsonView', card: true },
    { dataIndex: 'comment', title: t('fields.notes'), fieldType: 'textarea', card: true },
    enabledColumn(t),
    {
      dataIndex: 'launch_at',
      title: t('fields.launchAt'),
      fieldType: false,
      width: 200,
      card: true,
    },
    updatedColumn(t),
  ]);
