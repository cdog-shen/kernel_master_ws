import { Button, Card, Divider, Flex, Popconfirm, Space, Tag, Typography } from 'antd';
import type { ButtonType } from 'antd/es/button';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '@/i18n/context';
import { formatValue } from './render';
import { toCardFields, type ProColumn } from './types';

/** 卡片操作按钮配置(jcasc BaseCard 的强化版: 支持 confirm/loading/danger/disabled 配置化) */
export interface CardAction<T = unknown> {
  key: string;
  text?: ReactNode;
  type?: ButtonType;
  danger?: boolean;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  hidden?: boolean;
  /** 配置化二次确认(Popconfirm) */
  confirm?: string;
  onClick?: (record: T) => void | Promise<void>;
}

export interface BaseCardProps<T> {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** 状态 Tag 文本 */
  status?: string;
  statusColors?: Record<string, string>;
  /** 数据记录: 字段区 + actions 回调都吃它 */
  record?: T;
  /** 字段区配置(card: true 的 ProColumn 才展示) */
  columns?: ProColumn<T>[];
  actions?: CardAction<T>[];
  footer?: ReactNode;
  loading?: boolean;
  hoverable?: boolean;
  onClick?: () => void;
  size?: 'medium' | 'small';
  style?: CSSProperties;
}

const DEFAULT_STATUS_COLORS: Record<string, string> = {
  success: '#52c41a',
  processing: '#1677ff',
  warning: '#faad14',
  error: '#ff4d4f',
  default: '#d9d9d9',
};

function ActionButton<T>({ action, record }: { action: CardAction<T>; record?: T }) {
  const { t } = useI18n();
  const [running, setRunning] = useState(false);

  const run = async () => {
    if (!action.onClick) return;
    setRunning(true);
    try {
      await action.onClick(record as T);
    } finally {
      setRunning(false);
    }
  };

  const button = (
    <Button
      type={action.type ?? 'default'}
      danger={action.danger}
      disabled={action.disabled}
      loading={action.loading || running}
      icon={action.icon}
      style={{ borderRadius: 1000 }}
      ghost
      onClick={(e) => {
        e.stopPropagation(); // 防止触发卡片点击
        if (!action.confirm) void run();
      }}
    >
      {action.text}
    </Button>
  );

  if (action.confirm) {
    return (
      <span onClick={(e) => e.stopPropagation()}>
        <Popconfirm
          title={action.confirm}
          okText={t('common.confirm')}
          cancelText={t('common.cancel')}
          onConfirm={() => void run()}
        >
          {button}
        </Popconfirm>
      </span>
    );
  }
  return button;
}

/** BaseCard: Header(标题/副标题/状态 Tag) + Body(schema 字段区或 children) + Footer(配置化 actions) */
export function BaseCard<T>({
  title,
  subtitle,
  status,
  statusColors = DEFAULT_STATUS_COLORS,
  record,
  columns,
  actions,
  footer,
  loading = false,
  hoverable = false,
  onClick,
  size = 'medium',
  style,
}: BaseCardProps<T>) {
  const { t } = useI18n();
  const visibleActions = (actions ?? []).filter((a) => !a.hidden);
  const hasFooter = !!footer || visibleActions.length > 0;
  const cardFields = columns ? toCardFields(columns) : [];

  const header = title ? (
    <Space size={8} align="center">
      <Typography.Title level={5} className="!mb-0">
        {title}
      </Typography.Title>
      {subtitle && (
        <Typography.Text type="secondary" className="text-sm">
          {subtitle}
        </Typography.Text>
      )}
      {status && <Tag color={statusColors[status] ?? statusColors.default}>{status}</Tag>}
    </Space>
  ) : undefined;

  return (
    <Card
      title={header}
      hoverable={hoverable}
      loading={loading}
      size={size}
      onClick={onClick}
      style={style}
    >
      {record && cardFields.length > 0 && (
        <Flex vertical gap="small" className="w-full">
          {cardFields.map((col) => (
            <Flex key={col.dataIndex} justify="space-between" align="center" className="w-full">
              <Typography.Text type="secondary">{col.title as ReactNode}</Typography.Text>
              <Typography.Text>{formatValue(col, record[col.dataIndex], t)}</Typography.Text>
            </Flex>
          ))}
        </Flex>
      )}

      {hasFooter && <Divider style={{ margin: '16px 0' }} />}
      {hasFooter &&
        (footer ?? (
          <Space wrap style={{ justifyContent: 'flex-end', width: '100%' }}>
            {visibleActions.map((action) => (
              <ActionButton key={action.key} action={action} record={record} />
            ))}
          </Space>
        ))}
    </Card>
  );
}
