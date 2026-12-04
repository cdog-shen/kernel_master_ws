import { Descriptions, Drawer } from 'antd';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/context';
import { formatValue } from './render';
import { toDetailFields, type ProColumn } from './types';

export interface DetailDrawerProps<T> {
  open: boolean;
  title?: ReactNode;
  record: T | null;
  columns: ProColumn<T>[];
  /** antd v6: Drawer 宽度用 size('default'|'large'| 数字) */
  size?: 'default' | 'large' | number;
  onClose: () => void;
}

/** 详情抽屉: 同一份 ProColumn 驱动的第五种视图(detail !== false 的字段) */
export function DetailDrawer<T>({
  open,
  title,
  record,
  columns,
  size = 'default',
  onClose,
}: DetailDrawerProps<T>) {
  const { t } = useI18n();
  return (
    <Drawer open={open} title={title ?? t('table.details')} size={size} onClose={onClose}>
      {record && (
        <Descriptions
          column={1}
          size="small"
          bordered
          items={toDetailFields(columns).map((col) => ({
            key: col.dataIndex,
            label: col.title as ReactNode,
            children: formatValue(col, record[col.dataIndex], t),
          }))}
        />
      )}
    </Drawer>
  );
}
