import { App, Button, Card, Descriptions, Flex, Segmented, Switch, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { appConfig, storageKey, SERVICE_NAMES } from '@/app.config';
import { getDefaultEnvironment } from '@/api/environment';
import { ServerUrlModal } from '@/components/ServerUrlModal';
import { useBackend } from '@/hooks/useBackend';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useTheme, type ThemeMode } from '@/providers/ThemeProvider';

export const Route = createFileRoute('/_authed/settings')({ component: SettingsPage });

function SettingsPage() {
  const { mode, setMode } = useTheme();
  const backend = useBackend();
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useLocalStorage(storageKey('pref-compact-table'), false);
  return (
    <Flex vertical gap={16} className="mx-auto max-w-3xl">
      <Card title="外观">
        <Flex align="center" justify="space-between" gap={16} wrap>
          <Typography.Text>主题模式</Typography.Text>
          <Segmented<ThemeMode>
            value={mode}
            onChange={setMode}
            options={[
              { label: '浅色', value: 'light' },
              { label: '深色', value: 'dark' },
              { label: '跟随系统', value: 'auto' },
            ]}
          />
        </Flex>
      </Card>
      <Card title="表格偏好">
        <Flex align="center" justify="space-between">
          <Typography.Text>紧凑表格</Typography.Text>
          <Switch aria-label="紧凑表格" checked={compact} onChange={setCompact} />
        </Flex>
      </Card>
      <Card title="后端环境">
        {__CLASP_DEMO_MODE__ ? (
          <Typography.Text type="secondary">演示环境 · 不连接后端</Typography.Text>
        ) : (
          <>
            <Descriptions
              column={1}
              items={[
                { key: 'name', label: '当前环境', children: backend.current.name },
                ...SERVICE_NAMES.map((service) => ({
                  key: service,
                  label: service,
                  children: backend.current.services[service] || '未配置',
                })),
              ]}
            />
            <Flex gap={8} className="mt-4" wrap>
              <Button onClick={() => setOpen(true)}>配置环境</Button>
              <Button
                onClick={() => {
                  void backend
                    .configure(getDefaultEnvironment())
                    .catch((error: unknown) =>
                      message.error(error instanceof Error ? error.message : '切换失败'),
                    );
                }}
              >
                恢复默认并重新登录
              </Button>
            </Flex>
          </>
        )}
      </Card>
      <Card title="关于">
        <Descriptions
          column={1}
          items={[
            { key: 'name', label: '应用', children: appConfig.info.appName },
            { key: 'version', label: '版本', children: appConfig.info.version },
            { key: 'copyright', label: '版权', children: appConfig.info.copyright },
          ]}
        />
      </Card>
      {!__CLASP_DEMO_MODE__ && (
        <ServerUrlModal open={open} onCancel={() => setOpen(false)} onSaved={backend.configure} />
      )}
    </Flex>
  );
}
