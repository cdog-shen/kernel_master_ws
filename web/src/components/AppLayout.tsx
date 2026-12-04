import {
  ApiOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MoonOutlined,
  SunOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Avatar,
  Breadcrumb,
  Button,
  Dropdown,
  Flex,
  Layout,
  Menu,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import { Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { appConfig } from '@/app.config';
import { BackendSelect } from '@/components/BackendSelect';
import { ServerUrlModal } from '@/components/ServerUrlModal';
import { useBackend } from '@/hooks/useBackend';
import { menuItems, menuSections, routeTitle } from '@/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { assetUrl } from '@/utils/assets';

const { Sider, Header, Content, Footer } = Layout;

export default function AppLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, logout, error, refetch } = useAuth();
  const { mode, resolvedMode, setMode } = useTheme();
  const backend = useBackend();
  const { token } = theme.useToken();
  const [collapsed, setCollapsed] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const prerelease =
    appConfig.info.version.includes('alpha') || appConfig.info.version.includes('beta');

  return (
    <Layout className="h-screen overflow-hidden">
      <Sider
        collapsible
        collapsed={collapsed}
        trigger={null}
        width={220}
        className="sticky top-0 !h-screen overflow-y-auto"
      >
        <Flex vertical className="h-full">
          <div className="px-4 pt-6 pb-4">
            <Flex vertical align="center" gap={8}>
              <img
                src={assetUrl(appConfig.info.logo)}
                alt={appConfig.info.appName}
                className={collapsed ? 'h-8 w-8 rounded-md' : 'h-14 w-14 rounded-xl'}
              />
              {!collapsed && (
                <Tag
                  color={prerelease ? 'warning' : 'success'}
                  className="!mr-0 !rounded-full !px-2.5"
                >
                  {appConfig.info.version}
                </Tag>
              )}
            </Flex>
          </div>
          <Menu
            className="flex-1"
            mode="inline"
            defaultOpenKeys={menuSections}
            selectedKeys={[pathname]}
            items={menuItems}
            onClick={({ key }) => {
              void navigate({ to: key });
            }}
          />
          <Button
            className="mb-4 w-full"
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
          >
            {!collapsed && '折叠'}
          </Button>
        </Flex>
      </Sider>
      <Layout className="min-w-0">
        <Header
          className="!px-6 !leading-normal"
          style={{ borderBottom: `1px solid ${token.colorBorderSecondary}` }}
        >
          <Flex justify="space-between" align="center" className="h-full" gap={16}>
            <Breadcrumb
              items={[
                { title: <Link to="/control/home">{appConfig.info.appName}</Link> },
                { title: routeTitle(pathname) },
              ]}
            />
            <Flex align="center" gap={16}>
              {__CLASP_DEMO_MODE__ ? (
                <Tag color="processing" className="!mr-0">
                  演示模式
                </Tag>
              ) : backend.mode === 'select' ? (
                <BackendSelect />
              ) : (
                <Tooltip title={backend.current.url}>
                  <Button type="text" icon={<ApiOutlined />} onClick={() => setServerOpen(true)}>
                    {backend.current.name}
                  </Button>
                </Tooltip>
              )}
              <Tooltip title={`主题模式:${mode}`}>
                <Button
                  type="text"
                  aria-label="切换主题"
                  icon={resolvedMode === 'dark' ? <MoonOutlined /> : <SunOutlined />}
                  onClick={() =>
                    setMode(mode === 'light' ? 'dark' : mode === 'dark' ? 'auto' : 'light')
                  }
                />
              </Tooltip>
              <Dropdown
                trigger={['click']}
                menu={{
                  items: [
                    {
                      key: 'logout',
                      icon: <LogoutOutlined />,
                      label: '登出',
                      onClick: () => {
                        void logout();
                      },
                    },
                  ],
                }}
              >
                <Button
                  type="text"
                  shape="circle"
                  aria-label="用户菜单"
                  aria-haspopup="menu"
                  className="!h-8 !w-8 !p-0"
                >
                  <Avatar>
                    {(user?.full_name || user?.username || '?').slice(0, 1).toUpperCase()}
                  </Avatar>
                </Button>
              </Dropdown>
            </Flex>
          </Flex>
        </Header>
        <Content className="min-h-0 flex-1 overflow-y-auto p-4">
          {error && (
            <Alert
              className="mb-4"
              showIcon
              type="error"
              title="无法读取当前用户资料"
              description={error.message}
              action={<Button onClick={refetch}>重试</Button>}
            />
          )}
          <Outlet />
        </Content>
        <Footer className="!px-0 !pb-3 !pt-1 text-center">
          <Typography.Text type="secondary">{appConfig.info.copyright}</Typography.Text>
        </Footer>
      </Layout>
      {!__CLASP_DEMO_MODE__ && (
        <ServerUrlModal
          open={serverOpen}
          onCancel={() => setServerOpen(false)}
          onSaved={backend.configure}
        />
      )}
    </Layout>
  );
}
