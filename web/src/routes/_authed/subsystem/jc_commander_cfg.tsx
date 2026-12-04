import { createFileRoute } from '@tanstack/react-router';
import { useCronJobs } from '@/api/cronJobs';
import { ResourceTable } from '@/components/ResourceTable';
import { cronJobColumns } from '@/components/resources/subsystemColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/subsystem/jc_commander_cfg')({
  component: CronJobsPage,
});

function CronJobsPage() {
  const { t } = useI18n();
  const query = useCronJobs();
  return (
    <ResourceTable
      title={t('nav.cronJobs')}
      columns={cronJobColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
