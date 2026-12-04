import { SyncOutlined } from '@ant-design/icons';
import { Alert, Button, Flex, Popconfirm, Tag, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { useLighthouseInstances } from '@/api/lighthouse';
import type { LighthouseSyncState } from '@/api/lighthouseState';
import { ResourceTable } from '@/components/ResourceTable';
import { lighthouseColumns } from '@/components/resources/lighthouseColumns';
import { useLighthouseSync } from '@/hooks/useLighthouseSync';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/i18n/context';
import { formatError } from '@/i18n/error';

export const Route = createFileRoute('/_authed/business/light_house')({
  component: LighthousePage,
});

const LABELS: Record<LighthouseSyncState, MessageKey> = {
  idle: 'lighthouse.idle',
  running: 'lighthouse.running',
  succeeded: 'lighthouse.succeeded',
  failed: 'lighthouse.failed',
  'tracking-timeout': 'lighthouse.timeout',
  'tracking-error': 'lighthouse.trackingError',
  'submission-unknown': 'lighthouse.submissionUnknown',
};

function LighthousePage() {
  const { t } = useI18n();
  const query = useLighthouseInstances();
  const sync = useLighthouseSync();
  const severity =
    sync.state === 'succeeded'
      ? 'success'
      : sync.state === 'failed'
        ? 'error'
        : sync.isRunning
          ? 'info'
          : 'warning';
  const actionLabel = sync.isRunning
    ? 'lighthouse.syncing'
    : __CLASP_DEMO_MODE__
      ? 'lighthouse.simulate'
      : 'lighthouse.cloudSync';
  const { feedback } = sync;
  return (
    <Flex vertical gap={16}>
      <Alert
        showIcon
        type="info"
        title={t(__CLASP_DEMO_MODE__ ? 'lighthouse.demoTitle' : 'lighthouse.realTitle')}
        description={t(__CLASP_DEMO_MODE__ ? 'lighthouse.demoNote' : 'lighthouse.realNote')}
      />
      {feedback && (
        <Alert
          showIcon
          type={severity}
          title={
            <Tag color={severity === 'info' ? 'processing' : severity}>
              {t(
                sync.isRunning && sync.state === 'idle'
                  ? 'lighthouse.submitting'
                  : LABELS[sync.state],
              )}
            </Tag>
          }
          description={
            <Flex vertical gap={8}>
              <Typography.Text>
                {t(
                  feedback.key,
                  feedback.error
                    ? { reason: formatError(t, feedback.error, 'error.request') }
                    : undefined,
                )}
              </Typography.Text>
              {sync.taskId && (
                <Typography.Text copyable>
                  {t('lighthouse.taskId', { id: sync.taskId })}
                </Typography.Text>
              )}
              {sync.stats && (
                <Typography.Text>{t('lighthouse.stats', { ...sync.stats })}</Typography.Text>
              )}
            </Flex>
          }
        />
      )}
      <ResourceTable
        title={t('lighthouse.table')}
        columns={lighthouseColumns(t)}
        rows={query.data ?? []}
        loading={query.isFetching}
        error={query.error}
        reloadText={t('lighthouse.reload')}
        onReload={() => {
          void query.refetch();
        }}
        toolbar={
          <Popconfirm
            title={t(
              __CLASP_DEMO_MODE__ ? 'lighthouse.confirmSimulation' : 'lighthouse.confirmCloud',
            )}
            description={t(
              __CLASP_DEMO_MODE__ ? 'lighthouse.simulationNote' : 'lighthouse.confirmNote',
            )}
            okText={t('lighthouse.confirm')}
            cancelText={t('common.cancel')}
            disabled={sync.isRunning}
            onConfirm={() => sync.start()}
          >
            <Button
              type="primary"
              icon={<SyncOutlined spin={sync.isRunning} />}
              loading={sync.isRunning}
            >
              {t(actionLabel)}
            </Button>
          </Popconfirm>
        }
      />
    </Flex>
  );
}
