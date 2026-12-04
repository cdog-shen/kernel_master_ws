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

const entries = [
  { path: '/control/home', title: '个人信息', icon: <DashboardOutlined />, section: 'identity' },
  {
    path: '/control/user_info/user',
    title: '用户管理',
    icon: <UserOutlined />,
    section: 'identity',
  },
  {
    path: '/control/user_info/group',
    title: '用户组管理',
    icon: <TeamOutlined />,
    section: 'identity',
  },
  { path: '/control/service_ctrl', title: '服务管理', icon: <ApiOutlined />, section: 'identity' },
  {
    path: '/control/access_ctrl',
    title: '权限管理',
    icon: <SafetyOutlined />,
    section: 'identity',
  },
  {
    path: '/control/subsys_ctrl',
    title: '子系统管理',
    icon: <IdcardOutlined />,
    section: 'identity',
  },
  { path: '/subsystem/capi_cfg', title: '云账号', icon: <CloudOutlined />, section: 'subsystems' },
  {
    path: '/subsystem/jc_commander_cfg',
    title: '定时任务',
    icon: <TableOutlined />,
    section: 'subsystems',
  },
  {
    path: '/subsystem/cmdb_cfg',
    title: 'CMDB 配置',
    icon: <DatabaseOutlined />,
    section: 'subsystems',
  },
  {
    path: '/business/light_house',
    title: 'LightHouse 实例',
    icon: <CloudOutlined />,
    section: 'business',
  },
  { path: '/settings', title: '设置', icon: <SettingOutlined />, section: 'settings' },
];
const sections = [
  { key: 'identity', label: '身份与权限' },
  { key: 'subsystems', label: '子系统配置' },
  { key: 'business', label: '业务流程' },
  { key: 'settings', label: '应用' },
];

export const menuItems: MenuProps['items'] = sections.map((section) => ({
  key: section.key,
  label: section.label,
  children: entries
    .filter((entry) => entry.section === section.key)
    .map((entry) => ({ key: entry.path, label: entry.title, icon: entry.icon })),
}));
export const menuSections = sections.map((section) => section.key);

export function routeTitle(path: string): string {
  return entries.find((entry) => entry.path === path)?.title ?? path;
}
