import { createFileRoute } from '@tanstack/react-router';
import { useUsers } from '@/api/users';
import { ResourceTable } from '@/components/ResourceTable';
import { userColumns } from '@/components/resources/iamColumns';

export const Route = createFileRoute('/_authed/control/user_info/user')({ component: UsersPage });

function UsersPage() {
  const query = useUsers();
  return (
    <ResourceTable
      title="用户信息管理"
      columns={userColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
