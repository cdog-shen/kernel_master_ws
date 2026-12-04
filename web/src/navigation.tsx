import {
  ApiOutlined,
  CloudOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  IdcardOutlined,
  SafetyOutlined,
  SettingOutlined,
  TableOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import type { MessageKey, Translate } from '@/i18n';

const sections = {
  identity: 'nav.identity',
  subsystems: 'nav.subsystems',
  business: 'nav.business',
  settings: 'nav.app',
} as const satisfies Record<string, MessageKey>;

const entries = [
  { path: '/control/home', title: 'nav.profile', icon: <DashboardOutlined />, section: 'identity' },
  {
    path: '/control/user_info/user',
    title: 'nav.users',
    icon: <UserOutlined />,
    section: 'identity',
  },
  {
    path: '/control/user_info/group',
    title: 'nav.groups',
    icon: <TeamOutlined />,
    section: 'identity',
  },
  {
    path: '/control/service_ctrl',
    title: 'nav.services',
    icon: <ApiOutlined />,
    section: 'identity',
  },
  {
    path: '/control/access_ctrl',
    title: 'nav.access',
    icon: <SafetyOutlined />,
    section: 'identity',
  },
  {
    path: '/control/subsys_ctrl',
    title: 'nav.subsystemRegistry',
    icon: <IdcardOutlined />,
    section: 'identity',
  },
  {
    path: '/subsystem/capi_cfg',
    title: 'nav.cloudAccounts',
    icon: <CloudOutlined />,
    section: 'subsystems',
  },
  {
    path: '/subsystem/jc_commander_cfg',
    title: 'nav.cronJobs',
    icon: <TableOutlined />,
    section: 'subsystems',
  },
  {
    path: '/subsystem/cmdb_cfg',
    title: 'nav.cmdb',
    icon: <DatabaseOutlined />,
    section: 'subsystems',
  },
  {
    path: '/business/light_house',
    title: 'nav.lighthouse',
    icon: <CloudOutlined />,
    section: 'business',
  },
  { path: '/settings', title: 'nav.settings', icon: <SettingOutlined />, section: 'settings' },
] as const;

export const menuSections = Object.keys(sections);

export function menuItems(t: Translate): MenuProps['items'] {
  return Object.entries(sections).map(([key, title]) => ({
    key,
    label: t(title),
    children: entries
      .filter((entry) => entry.section === key)
      .map((entry) => ({
        key: entry.path,
        label: t(entry.title),
        icon: entry.icon,
      })),
  }));
}

export function routeTitle(path: string, t: Translate): string {
  const entry = entries.find((entry) => entry.path === path);
  return entry ? t(entry.title) : path;
}
