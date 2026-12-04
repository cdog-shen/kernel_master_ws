import { createFileRoute } from '@tanstack/react-router';
import { useCloudAccounts } from '@/api/cloudAccounts';
import { ResourceTable } from '@/components/ResourceTable';
import { cloudAccountColumns } from '@/components/resources/subsystemColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/subsystem/capi_cfg')({
  component: CloudAccountsPage,
});

function CloudAccountsPage() {
  const { t } = useI18n();
  const query = useCloudAccounts();
  return (
    <ResourceTable
      title={t('nav.cloudAccounts')}
      columns={cloudAccountColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
