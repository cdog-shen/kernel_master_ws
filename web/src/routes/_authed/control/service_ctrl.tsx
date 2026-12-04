import { createFileRoute } from '@tanstack/react-router';
import { useServices } from '@/api/services';
import { ResourceTable } from '@/components/ResourceTable';
import { serviceColumns } from '@/components/resources/iamColumns';
import { useI18n } from '@/i18n/context';

export const Route = createFileRoute('/_authed/control/service_ctrl')({ component: ServicesPage });

function ServicesPage() {
  const { t } = useI18n();
  const query = useServices();
  return (
    <ResourceTable
      title={t('nav.services')}
      columns={serviceColumns(t)}
      rows={query.data ?? []}
      loading={query.isFetching}
      error={query.error}
      onReload={() => {
        void query.refetch();
      }}
    />
  );
}
