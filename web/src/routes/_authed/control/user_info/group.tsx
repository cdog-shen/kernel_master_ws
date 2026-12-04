import { createFileRoute } from '@tanstack/react-router';
import { useGroups } from '@/api/groups';
import { ResourceTable } from '@/components/ResourceTable';
import { groupColumns } from '@/components/resources/iamColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/control/user_info/group')({ component: GroupsPage });

function GroupsPage() {
  const { t } = useI18n();
  const query = useGroups();
  return (
    <ResourceTable
      title={t('nav.groups')}
      columns={groupColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
