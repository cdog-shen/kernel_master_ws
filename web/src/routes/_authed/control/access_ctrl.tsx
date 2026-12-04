import { createFileRoute } from '@tanstack/react-router';
import { useAccess } from '@/api/access';
import { ResourceTable } from '@/components/ResourceTable';
import { accessColumns } from '@/components/resources/iamColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/control/access_ctrl')({ component: AccessPage });

function AccessPage() {
  const { t } = useI18n();
  const query = useAccess();
  return (
    <ResourceTable
      title={t('nav.access')}
      columns={accessColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
