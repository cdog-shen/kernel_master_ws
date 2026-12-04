import { App, Button, Card, Descriptions, Flex, Segmented, Switch, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { appConfig, storageKey, SERVICE_NAMES } from '@/app.config';
import { getDefaultEnvironment, getEnvironmentName } from '@/api/environment';
import { LocaleSelect } from '@/components/LocaleSelect';
import { ServerUrlModal } from '@/components/ServerUrlModal';
import { useBackend } from '@/hooks/useBackend';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useI18n } from '@/i18n/context';
import { formatError } from '@/i18n/error';
import { useTheme, type ThemeMode } from '@/providers/ThemeProvider';

export const Route = createFileRoute('/_authed/settings')({ component: SettingsPage });

function SettingsPage() {
  const { t } = useI18n();
  const { mode, setMode } = useTheme();
  const backend = useBackend();
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useLocalStorage(storageKey('pref-compact-table'), false);
  return (
    <Flex vertical gap={16} className="mx-auto max-w-3xl">
      <Card title={t('common.language')}>
        <LocaleSelect />
      </Card>
      <Card title={t('settings.appearance')}>
        <Flex align="center" justify="space-between" gap={16} wrap>
          <Typography.Text>{t('settings.theme')}</Typography.Text>
          <Segmented<ThemeMode>
            value={mode}
            onChange={setMode}
            options={[
              { label: t('settings.themeLight'), value: 'light' },
              { label: t('settings.themeDark'), value: 'dark' },
              { label: t('settings.themeAuto'), value: 'auto' },
            ]}
          />
        </Flex>
      </Card>
      <Card title={t('settings.tablePreferences')}>
        <Flex align="center" justify="space-between">
          <Typography.Text>{t('settings.compactTable')}</Typography.Text>
          <Switch aria-label={t('settings.compactTable')} checked={compact} onChange={setCompact} />
        </Flex>
      </Card>
      <Card title={t('backend.label')}>
        {__CLASP_DEMO_MODE__ ? (
          <Typography.Text type="secondary">{t('backend.demo')}</Typography.Text>
        ) : (
          <>
            <Descriptions
              column={1}
              items={[
                { key: 'name', label: t('backend.current'), children: getEnvironmentName(t) },
                ...SERVICE_NAMES.map((service) => ({
                  key: service,
                  label: service,
                  children: backend.current.services[service] || t('backend.notConfigured'),
                })),
              ]}
            />
            <Flex gap={8} className="mt-4" wrap>
              <Button onClick={() => setOpen(true)}>{t('backend.configure')}</Button>
              <Button
                onClick={() => {
                  void backend
                    .configure(getDefaultEnvironment())
                    .catch((error: unknown) =>
                      message.error(formatError(t, error, 'backend.switchFailed')),
                    );
                }}
              >
                {t('backend.restore')}
              </Button>
            </Flex>
          </>
        )}
      </Card>
      <Card title={t('settings.about')}>
        <Descriptions
          column={1}
          items={[
            { key: 'name', label: t('nav.app'), children: appConfig.info.appName },
            { key: 'version', label: t('settings.version'), children: appConfig.info.version },
            {
              key: 'copyright',
              label: t('settings.copyright'),
              children: appConfig.info.copyright,
            },
          ]}
        />
      </Card>
      {!__CLASP_DEMO_MODE__ && (
        <ServerUrlModal open={open} onCancel={() => setOpen(false)} onSaved={backend.configure} />
      )}
    </Flex>
  );
}
