import { appConfig } from '@/app.config';
import type {
  Access,
  CloudAccount,
  CronJob,
  CurrentUser,
  Group,
  LighthouseInstance,
  Service,
  Subsystem,
  User,
} from '../types';
import { demoUser } from './account';

const updated = demoUser.update_time;

export const users = [
  demoUser,
  ...Array.from({ length: 12 }, (_, index) => {
    const number = String(index + 1).padStart(2, '0');
    return {
      ...demoUser,
      id: index + 2,
      username: `demo-operator-${number}`,
      full_name: `演示操作员 ${number}`,
      is_enable: index % 4 !== 0,
      contact: index % 3 === 0 ? null : { email: `operator-${number}@example.test` },
      auth_source: index % 2 === 0 ? 'ldap' : 'db',
    };
  }),
] satisfies User[];

export const groups: (Group & { user_ids: number[] })[] = [
  { id: 1, group_name: '演示运维组', is_enable: true, update_time: updated, user_ids: [1, 3, 4] },
  { id: 2, group_name: '演示只读组', is_enable: false, update_time: updated, user_ids: [] },
];

export const services = [
  {
    id: 1,
    service_name: 'watchman-demo',
    nick_name: '演示身份管理',
    service_point: '/api/user',
    is_enable: true,
    update_time: updated,
  },
  {
    id: 2,
    service_name: 'cmdb-demo',
    nick_name: '演示资产管理',
    service_point: '/api/table/query',
    is_enable: true,
    update_time: updated,
  },
] satisfies Service[];

export const access = [
  {
    id: 1,
    service_id: 1,
    group_id: 1,
    group_access: 1,
    is_enable: true,
    update_time: updated,
    comment: '演示用只读权限',
  },
  {
    id: 2,
    service_id: 2,
    group_id: 2,
    group_access: 0,
    is_enable: false,
    update_time: updated,
    comment: '',
  },
] satisfies Access[];

export const profile: CurrentUser = {
  ubi: demoUser,
  ugi: groups.filter((group) => group.user_ids.includes(demoUser.id)),
  uai: access.filter((entry) => entry.group_id === 1),
  usi: services,
};

export const subsystems = [
  {
    id: 1,
    subsys_name: 'cmdb-demo',
    url: 'https://cmdb.example.test/api',
    is_enable: true,
    relate_service_id: 2,
    update_time: updated,
    token: 'demo-fixture-subsystem-token',
  },
] satisfies Subsystem[];

export const cloudAccounts = [
  {
    id: 1,
    provider: 'tencent',
    nick_name: '演示云账号',
    ak: 'demo-fixture-cloud-ak',
    sk: 'demo-fixture-cloud-sk',
    is_enable: true,
    update_time: updated,
    comment: '合成密钥，仅用于查看掩码和详情',
  },
  {
    id: 2,
    provider: 'tencent',
    nick_name: '停用演示账号',
    ak: 'demo-fixture-disabled-ak',
    sk: 'demo-fixture-disabled-sk',
    is_enable: false,
    update_time: updated,
    comment: '',
  },
] satisfies CloudAccount[];

export const cronJobs = [
  {
    id: 'demo-cron-01',
    script: 'demo_inventory_check',
    frequency: 3600,
    times: 0,
    params: { notify: false, limit: 0, tags: ['offline', 'inventory'] },
    comment: '展示零值、布尔值和 JSON 参数',
    is_enable: false,
    launch_at: '2026-11-30T10:00:00',
    update_time: updated,
  },
  {
    id: 'demo-cron-02',
    script: appConfig.lighthouse.script,
    frequency: 86400,
    times: 3,
    params: {},
    comment: '演示任务，不实际调度',
    is_enable: true,
    launch_at: '2026-12-01T08:00:00',
    update_time: updated,
  },
] satisfies CronJob[];

export const instances = [
  {
    id: 1,
    provider: 'tencent',
    zone: 'ap-beijing-3',
    instance_id: 'lhins-demo-01',
    instance_name: '演示边缘节点',
    platform: 'LINUX',
    status: 'RUNNING',
    private_ip: '10.20.0.21',
    tag: { environment: 'demo', role: 'edge' },
    full_info: {
      PublicAddresses: ['203.0.113.21'],
      CreatedTime: '2026-11-20T08:00:00Z',
      BlueprintId: 'blueprint-demo-linux',
      OsName: 'Ubuntu 24.04 LTS',
      InternetAccessible: {
        InternetMaxBandwidthOut: 0,
        InternetChargeType: 'TRAFFIC_POSTPAID_BY_HOUR',
      },
    },
    attach_info: {
      cloud_account: '演示云账号',
      region: 'ap-beijing',
      is_link_server: false,
      instance_type: '2 vCPU · 4 GiB',
      project: '演示项目',
    },
    update_at: updated,
  },
  {
    id: 2,
    provider: 'tencent',
    zone: 'ap-beijing-4',
    instance_id: 'lhins-demo-02',
    instance_name: '演示应用节点',
    platform: 'LINUX',
    status: 'STOPPED',
    private_ip: '["10.20.1.22","10.20.1.23"]',
    tag: [],
    full_info: { PublicAddresses: [], OsName: 'Debian 12' },
    attach_info: {},
    update_at: updated,
  },
] satisfies LighthouseInstance[];
