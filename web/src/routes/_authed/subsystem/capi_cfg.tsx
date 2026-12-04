import { createFileRoute } from '@tanstack/react-router';
import { useCloudAccounts } from '@/api/cloudAccounts';
import { ResourceTable } from '@/components/ResourceTable';
import { cloudAccountColumns } from '@/components/resources/subsystemColumns';

export const Route = createFileRoute('/_authed/subsystem/capi_cfg')({
  component: CloudAccountsPage,
});

function CloudAccountsPage() {
  const query = useCloudAccounts();
  return (
    <ResourceTable
      title="云账号"
      columns={cloudAccountColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
