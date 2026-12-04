import { Card, Empty, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authed/subsystem/cmdb_cfg')({
  component: CmdbSettingsPage,
});

function CmdbSettingsPage() {
  return (
    <Card title="CMDB 配置">
      <Empty description="CMDB 暂无配置项" />
      <Typography.Paragraph type="secondary" className="mt-4 !mb-0">
        此入口保留旧版状态，实例信息在业务流程中的 LightHouse 页面查看。
      </Typography.Paragraph>
    </Card>
  );
}
