import { Descriptions, Modal } from 'antd';
import { useState, type ReactNode } from 'react';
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
  title = '删除确认',
  record,
  columns,
  onCancel,
  onConfirm,
}: DeleteModalProps<T>) {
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
      title={title}
      okText="删除"
      okType="danger"
      cancelText="取消"
      confirmLoading={confirming}
      onOk={() => void handleOk()}
      onCancel={onCancel}
    >
      <p className="mb-4">确定要删除以下记录吗?</p>
      {record && (
        <Descriptions
          column={1}
          size="small"
          bordered
          items={toDetailFields(columns).map((col) => ({
            key: col.dataIndex,
            label: col.title as ReactNode,
            children: formatValue(col, record[col.dataIndex]),
          }))}
        />
      )}
    </Modal>
  );
}
