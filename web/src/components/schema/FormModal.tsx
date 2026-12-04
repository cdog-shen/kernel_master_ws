import { Form, Modal } from 'antd';
import type { NamePath } from 'antd/es/form/interface';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n/context';
import { keyValuePairsToObject, objectToKeyValuePairs } from './keyValue';
import { isSelfManaged, fieldValuePropName, renderField } from './render';
import { toFormFields, type ProColumn } from './types';

export interface FormModalProps<T> {
  open: boolean;
  mode: 'create' | 'edit';
  title: string;
  columns: ProColumn<T>[];
  initialValues?: Partial<T> | null;
  okText?: string;
  width?: number;
  onCancel: () => void;
  /** 抛错时弹窗保持打开;业务错误(冲突提示等)由调用方自行处理 */
  onSubmit: (values: Partial<T>) => Promise<void>;
}

/** JSON 深比较: 只有数据真正变化才重置表单,避免父组件引用更新导致表单误重置 */
function isDataEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function isKeyValueList<T>(col: ProColumn<T>): boolean {
  return col.fieldType === 'keyValueList';
}

/** 表单打开时的入参转换: keyValueList 对象 → 键值对数组 */
function toFormValues<T>(columns: ProColumn<T>[], values: Partial<T>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const col of columns) {
    if (isKeyValueList(col)) {
      out[col.dataIndex] = objectToKeyValuePairs(
        values[col.dataIndex] as Record<string, unknown> | undefined,
      );
    }
  }
  return out;
}

/** 提交前的出参转换: 键值对数组 → 对象(自动数字/布尔解析) */
function fromFormValues<T>(columns: ProColumn<T>[], values: Partial<T>): Partial<T> {
  const out: Record<string, unknown> = { ...values };
  for (const col of columns) {
    if (isKeyValueList(col) && col.dataIndex in out) {
      out[col.dataIndex] = keyValuePairsToObject(
        out[col.dataIndex] as Array<{ key: string; value: string }>,
      );
    }
  }
  return out as Partial<T>;
}

export function FormModal<T>({
  open,
  mode,
  title,
  columns,
  initialValues,
  okText,
  width = 640,
  onCancel,
  onSubmit,
}: FormModalProps<T>) {
  const { t } = useI18n();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const fields = toFormFields(columns, mode);
  const prevValuesRef = useRef<Partial<T> | null>(null);

  useEffect(() => {
    if (open) {
      // 深比较守卫: 引用变了内容没变则不重置,保留用户输入
      if (!isDataEqual(prevValuesRef.current, initialValues)) {
        form.resetFields();
        if (initialValues) {
          form.setFieldsValue(toFormValues(columns, initialValues));
        }
        prevValuesRef.current = initialValues ?? null;
      }
    }
  }, [open, initialValues, columns, form]);

  // 关闭延迟重置: 避开 Modal 关闭动画,避免闪回初始值
  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => {
        form.resetFields();
        prevValuesRef.current = null;
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [open, form]);

  const handleOk = async () => {
    let values: Partial<T>;
    try {
      values = (await form.validateFields()) as Partial<T>;
    } catch {
      return; // 校验失败: 错误信息已在表单内展示,不产生未处理 rejection
    }
    setSubmitting(true);
    try {
      await onSubmit(fromFormValues(columns, values));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      okText={okText ?? t('common.save')}
      cancelText={t('common.cancel')}
      width={width}
      confirmLoading={submitting}
      forceRender
      onOk={() => void handleOk()}
      onCancel={onCancel}
    >
      <Form form={form} layout="vertical">
        {fields.map((col) =>
          isSelfManaged(col) ? (
            <div key={col.dataIndex}>{renderField(col, 'form')}</div>
          ) : (
            <Form.Item
              key={col.dataIndex}
              name={col.dataIndex as NamePath}
              label={col.title as string}
              rules={col.rules}
              valuePropName={fieldValuePropName(col)}
            >
              {renderField(col, 'form')}
            </Form.Item>
          ),
        )}
      </Form>
    </Modal>
  );
}
