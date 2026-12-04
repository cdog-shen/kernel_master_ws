import { Empty, Flex, Spin, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { BaseCard } from '@/components/schema';
import { accessColumns, userColumns } from '@/components/resources/iamColumns';
import { useAuth } from '@/providers/AuthProvider';

export const Route = createFileRoute('/_authed/control/home')({ component: ProfilePage });

function ProfilePage() {
  const { profile, isLoading, error } = useAuth();
  if (!profile)
    return (
      <Spin spinning={isLoading}>
        <Empty description={error ? '用户资料读取失败，请重试' : '正在读取用户资料'} />
      </Spin>
    );
  return (
    <Flex vertical gap={16}>
      <Typography.Title level={3} className="!mb-0">
        你好,{profile.ubi.full_name || profile.ubi.username}
      </Typography.Title>
      <BaseCard
        title="个人信息"
        subtitle={profile.ubi.username}
        record={profile.ubi}
        columns={userColumns}
        status={profile.ubi.is_enable ? '启用' : '停用'}
        statusColors={{ 启用: 'success', 停用: 'default' }}
      />
      <Typography.Title level={4} className="!mb-0">
        当前权限
      </Typography.Title>
      <Typography.Text type="secondary">
        此处展示当前用户的权限记录，实际调用仍由后端鉴权。
      </Typography.Text>
      <Flex wrap gap={16}>
        {profile.uai.map((access) => {
          const service = profile.usi.find((item) => item.id === access.service_id);
          const group = profile.ugi.find((item) => item.id === access.group_id);
          return (
            <BaseCard
              key={access.id}
              title={service?.nick_name || service?.service_name || `服务 #${access.service_id}`}
              subtitle={group?.group_name || `用户组 #${access.group_id}`}
              record={access}
              columns={accessColumns}
              status={access.is_enable ? '启用' : '停用'}
              statusColors={{ 启用: 'success', 停用: 'default' }}
              style={{ width: 360, maxWidth: '100%' }}
            />
          );
        })}
        {!profile.uai.length && <Empty description="暂无权限记录" />}
      </Flex>
    </Flex>
  );
}
