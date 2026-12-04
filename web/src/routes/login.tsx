import { SettingOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Form, Input, Typography } from 'antd';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { appConfig } from '@/app.config';
import { DEMO_PASSWORD, DEMO_USERNAME } from '@/api/demo/account';
import { BackendSelect } from '@/components/BackendSelect';
import { ServerUrlModal } from '@/components/ServerUrlModal';
import { useBackend } from '@/hooks/useBackend';
import { useAuth } from '@/providers/AuthProvider';
import { assetUrl } from '@/utils/assets';

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { from?: string } => ({
    from: typeof search.from === 'string' ? search.from : undefined,
  }),
  component: LoginPage,
});

function returnPath(from?: string): string {
  if (!from || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return '/';
  const url = new URL(from, window.location.origin);
  if (url.origin !== window.location.origin) return '/';
  const base = __REANT_BASEPATH__ === '/' ? '' : __REANT_BASEPATH__;
  const path =
    base && (url.pathname === base || url.pathname.startsWith(`${base}/`))
      ? url.pathname.slice(base.length) || '/'
      : url.pathname;
  return path === '/login' ? '/' : `${path}${url.search}${url.hash}`;
}

function LoginPage() {
  const navigate = useNavigate();
  const { from } = Route.useSearch();
  const { login } = useAuth();
  const backend = useBackend();
  const { message } = App.useApp();
  const [submitting, setSubmitting] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const finish = async (values: { username: string; password: string }) => {
    setSubmitting(true);
    try {
      await login(values.username.trim(), values.password);
      message.success('登录成功');
      await navigate({ to: returnPath(from) });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        message.error(error instanceof Error ? error.message : '登录失败');
      }
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-[400px]">
        <div className="mb-6 text-center">
          <img
            src={assetUrl(appConfig.info.logo)}
            alt={appConfig.info.appName}
            className="mx-auto mb-3 h-14 w-14 rounded-xl"
          />
          <Typography.Title level={3} className="!mb-1">
            {appConfig.info.appName}
          </Typography.Title>
          <Typography.Text type="secondary">{appConfig.info.version}</Typography.Text>
        </div>
        {__CLASP_DEMO_MODE__ && (
          <Alert
            className="mb-4"
            type="info"
            showIcon
            title="演示模式"
            description={`演示账号：${DEMO_USERNAME} / ${DEMO_PASSWORD}`}
          />
        )}
        <Form layout="vertical" onFinish={(values) => void finish(values)}>
          <Form.Item
            name="username"
            label="用户名"
            rules={[{ required: true, whitespace: true, message: '请输入用户名' }]}
          >
            <Input autoFocus autoComplete="username" disabled={submitting} />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password autoComplete="current-password" disabled={submitting} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting} block>
            登录
          </Button>
        </Form>
        {!__CLASP_DEMO_MODE__ && (
          <div className="mt-4 text-center">
            {backend.mode === 'select' ? (
              <BackendSelect />
            ) : (
              <Button
                type="text"
                size="small"
                icon={<SettingOutlined />}
                onClick={() => setServerOpen(true)}
              >
                服务器设置
              </Button>
            )}
          </div>
        )}
      </Card>
      {!__CLASP_DEMO_MODE__ && (
        <ServerUrlModal
          open={serverOpen}
          onCancel={() => setServerOpen(false)}
          onSaved={backend.configure}
        />
      )}
    </div>
  );
}
