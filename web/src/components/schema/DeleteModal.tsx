import { Descriptions, Modal } from 'antd';
import { useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n/context';
import { formatValue } from './render';
import { toDetailFields, type ProColumn } from './types';

export interface DeleteModalProps<T> {
  open: boolean;
  title?: string;
  record: T | null;
  columns: ProColumn<T>[];
  onCancel: () => void;
  /** 抛错时弹窗保持打开 */
  onConfirm: (record: T) => Promise<void>;
}

/** 删除确认: Descriptions 回显(antd v6 items API) + 危险按钮确认 */
export function DeleteModal<T>({
  open,
  title,
  record,
  columns,
  onCancel,
  onConfirm,
}: DeleteModalProps<T>) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);

  const handleOk = async () => {
    if (!record) return;
    setConfirming(true);
    try {
      await onConfirm(record);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Modal
      open={open}
      title={title ?? t('schema.deleteTitle')}
      okText={t('common.delete')}
      okType="danger"
      cancelText={t('common.cancel')}
      confirmLoading={confirming}
      onOk={() => void handleOk()}
      onCancel={onCancel}
    >
      <p className="mb-4">{t('schema.deletePrompt')}</p>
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
    </Modal>
  );
}
