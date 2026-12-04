import { createFileRoute } from '@tanstack/react-router';
import { useAccess } from '@/api/access';
import { ResourceTable } from '@/components/ResourceTable';
import { accessColumns } from '@/components/resources/iamColumns';

export const Route = createFileRoute('/_authed/control/access_ctrl')({ component: AccessPage });

function AccessPage() {
  const query = useAccess();
  return (
    <ResourceTable
      title="用户组权限管理"
      columns={accessColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
