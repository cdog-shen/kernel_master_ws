import { Card, Empty, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/subsystem/cmdb_cfg')({
  component: CmdbSettingsPage,
});

function CmdbSettingsPage() {
  const { t } = useI18n();
  return (
    <Card title={t('nav.cmdb')}>
      <Empty description={t('cmdb.empty')} />
      <Typography.Paragraph type="secondary" className="mt-4 !mb-0">
        {t('cmdb.note')}
      </Typography.Paragraph>
    </Card>
  );
}
