import { createFileRoute } from '@tanstack/react-router';
import { useUsers } from '@/api/users';
import { ResourceTable } from '@/components/ResourceTable';
import { userColumns } from '@/components/resources/iamColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/control/user_info/user')({ component: UsersPage });

function UsersPage() {
  const { t } = useI18n();
  const query = useUsers();
  return (
    <ResourceTable
      title={t('nav.users')}
      columns={userColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
