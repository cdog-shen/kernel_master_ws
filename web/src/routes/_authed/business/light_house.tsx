import { SyncOutlined } from '@ant-design/icons';
import { Alert, Button, Flex, Popconfirm, Tag, Typography } from 'antd';
import { createFileRoute } from '@tanstack/react-router';
import { useLighthouseInstances } from '@/api/lighthouse';
import type { LighthouseSyncState } from '@/api/lighthouseState';
import { ResourceTable } from '@/components/ResourceTable';
import { lighthouseColumns } from '@/components/resources/lighthouseColumns';
import { useLighthouseSync } from '@/hooks/useLighthouseSync';

export const Route = createFileRoute('/_authed/business/light_house')({
  component: LighthousePage,
});

const LABELS: Record<LighthouseSyncState, string> = {
  idle: '等待提交',
  running: '已投递 / 跟踪中',
  succeeded: '演示任务返回成功',
  failed: '失败',
  'tracking-timeout': '跟踪超时',
  'tracking-error': '结果未确认',
  'submission-unknown': '提交未确认',
};

function LighthousePage() {
  const query = useLighthouseInstances();
  const sync = useLighthouseSync();
  const severity =
    sync.state === 'succeeded'
      ? 'success'
      : sync.state === 'failed'
        ? 'error'
        : sync.isRunning
          ? 'info'
          : 'warning';
  return (
    <Flex vertical gap={16}>
      <Alert
        showIcon
        type="info"
        title={
          __CLASP_DEMO_MODE__ ? '本地演示：表格与异步接口交互' : '业务 Demo：表格与异步接口交互'
        }
        description={
          __CLASP_DEMO_MODE__
            ? '当前使用本地样例数据。模拟同步不会访问云端或写入 CMDB。'
            : '本页用于演示表格、Job-Center 提交/跟踪和接口调用，真实采集及脚本业务仍待重构，不保证实际同步可用。调用按现有任务权限执行；离开页面仅停止跟踪，不会取消后台任务。'
        }
      />
      {sync.feedback && (
        <Alert
          showIcon
          type={severity}
          title={
            <Tag color={severity === 'info' ? 'processing' : severity}>
              {sync.isRunning && sync.state === 'idle' ? '正在提交' : LABELS[sync.state]}
            </Tag>
          }
          description={
            <Flex vertical gap={8}>
              <Typography.Text>{sync.feedback}</Typography.Text>
              {sync.taskId && <Typography.Text copyable>任务 ID：{sync.taskId}</Typography.Text>}
              {sync.stats && (
                <Typography.Text>
                  新增 {sync.stats.created} · 更新 {sync.stats.updated} · 合计 {sync.stats.total}
                </Typography.Text>
              )}
            </Flex>
          }
        />
      )}
      <ResourceTable
        title="LightHouse 实例（业务 Demo）"
        columns={lighthouseColumns}
        rows={query.data ?? []}
        loading={query.isFetching}
        error={query.error}
        reloadText="重新加载列表"
        onReload={() => {
          void query.refetch();
        }}
        toolbar={
          <Popconfirm
            title={__CLASP_DEMO_MODE__ ? '确认启动模拟同步？' : '确认启动云端同步？'}
            description={
              __CLASP_DEMO_MODE__
                ? '仅模拟任务投递和跟踪，不会访问云端或写入 CMDB。'
                : '同步会增改 CMDB。若此前提交或跟踪未确认，请先核实后台作业，避免重复或并发执行。'
            }
            okText="确认同步"
            cancelText="取消"
            disabled={sync.isRunning}
            onConfirm={() => sync.start()}
          >
            <Button
              type="primary"
              icon={<SyncOutlined spin={sync.isRunning} />}
              loading={sync.isRunning}
            >
              {sync.isRunning ? '同步中' : __CLASP_DEMO_MODE__ ? '模拟同步' : '同步云端'}
            </Button>
          </Popconfirm>
        }
      />
    </Flex>
  );
}
