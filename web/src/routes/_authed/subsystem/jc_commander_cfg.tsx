import { createFileRoute } from '@tanstack/react-router';
import { useCronJobs } from '@/api/cronJobs';
import { ResourceTable } from '@/components/ResourceTable';
import { cronJobColumns } from '@/components/resources/subsystemColumns';

export const Route = createFileRoute('/_authed/subsystem/jc_commander_cfg')({
  component: CronJobsPage,
});

function CronJobsPage() {
  const query = useCronJobs();
  return (
    <ResourceTable
      title="定时任务"
      columns={cronJobColumns}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
