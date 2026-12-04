import { createFileRoute } from '@tanstack/react-router';
import { useSubsystems } from '@/api/subsystems';
import { ResourceTable } from '@/components/ResourceTable';
import { subsystemColumns } from '@/components/resources/iamColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/control/subsys_ctrl')({ component: SubsystemsPage });

function SubsystemsPage() {
  const { t } = useI18n();
  const query = useSubsystems();
  return (
    <ResourceTable
      title={t('nav.subsystemRegistry')}
      columns={subsystemColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
