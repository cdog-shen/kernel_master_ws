import { createFileRoute } from '@tanstack/react-router';
import { useSubsystems } from '@/api/subsystems';
import { ResourceTable } from '@/components/ResourceTable';
import { subsystemColumns } from '@/components/resources/iamColumns';

export const Route = createFileRoute('/_authed/control/subsys_ctrl')({ component: SubsystemsPage });

function SubsystemsPage() {
  const query = useSubsystems();
  return (
    <ResourceTable
      title="子系统管理"
      columns={subsystemColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
