import { createFileRoute } from '@tanstack/react-router';
import { useServices } from '@/api/services';
import { ResourceTable } from '@/components/ResourceTable';
import { serviceColumns } from '@/components/resources/iamColumns';

export const Route = createFileRoute('/_authed/control/service_ctrl')({ component: ServicesPage });

function ServicesPage() {
  const query = useServices();
  return (
    <ResourceTable
      title="服务管理"
      columns={serviceColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
