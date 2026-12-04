import { createFileRoute } from '@tanstack/react-router';
import { useGroups } from '@/api/groups';
import { ResourceTable } from '@/components/ResourceTable';
import { groupColumns } from '@/components/resources/iamColumns';

export const Route = createFileRoute('/_authed/control/user_info/group')({ component: GroupsPage });

function GroupsPage() {
  const query = useGroups();
  return (
    <ResourceTable
      title="用户组信息管理"
      columns={groupColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
