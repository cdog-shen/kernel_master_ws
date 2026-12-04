import { Empty, Flex, Spin, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { BaseCard } from '@/components/schema';
import { accessColumns, userColumns } from '@/components/resources/iamColumns';
import { enabledText } from '@/components/resources/commonColumns';
import { useI18n } from '@/i18n/context';
import { useAuth } from '@/providers/AuthProvider';

export const Route = createFileRoute('/_authed/control/home')({ component: ProfilePage });

function ProfilePage() {
  const { t } = useI18n();
  const { profile, isLoading, error } = useAuth();
  if (!profile)
    return (
      <Spin spinning={isLoading}>
        <Empty description={t(error ? 'profile.retryNote' : 'profile.loading')} />
      </Spin>
    );

  const statusColors = { [t('common.enabled')]: 'success', [t('common.disabled')]: 'default' };
  const permissionFields = accessColumns(t);
  return (
    <Flex vertical gap={16}>
      <Typography.Title level={3} className="!mb-0">
        {t('profile.hello', { name: profile.ubi.full_name || profile.ubi.username })}
      </Typography.Title>
      <BaseCard
        title={t('nav.profile')}
        subtitle={profile.ubi.username}
        record={profile.ubi}
        columns={userColumns(t)}
        status={enabledText(t, profile.ubi.is_enable)}
        statusColors={statusColors}
      />
      <Typography.Title level={4} className="!mb-0">
        {t('profile.permissions')}
      </Typography.Title>
      <Typography.Text type="secondary">{t('profile.permissionNote')}</Typography.Text>
      <Flex wrap gap={16}>
        {profile.uai.map((access) => {
          const service = profile.usi.find((item) => item.id === access.service_id);
          const group = profile.ugi.find((item) => item.id === access.group_id);
          return (
            <BaseCard
              key={access.id}
              title={
                service?.nick_name ||
                service?.service_name ||
                t('profile.serviceId', { id: String(access.service_id) })
              }
              subtitle={group?.group_name || t('profile.groupId', { id: String(access.group_id) })}
              record={access}
              columns={permissionFields}
              status={enabledText(t, access.is_enable)}
              statusColors={statusColors}
              style={{ width: 360, maxWidth: '100%' }}
            />
          );
        })}
        {!profile.uai.length && <Empty description={t('profile.noPermissions')} />}
      </Flex>
    </Flex>
  );
}
