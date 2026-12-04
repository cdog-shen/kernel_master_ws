import { Button, Form, Space } from 'antd';
import type { NamePath } from 'antd/es/form/interface';
import { fieldValuePropName, renderField } from './render';
import { toSearchFields, type ProColumn } from './types';

export interface SearchBarProps<T> {
  columns: ProColumn<T>[];
  loading?: boolean;
  /** 值已清理(去掉空串/undefined) */
  onSearch: (values: Record<string, unknown>) => void;
  onReset?: () => void;
}

/** 搜索栏: searchable=true 的字段自动生成,内联布局 */
export function SearchBar<T>({ columns, loading, onSearch, onReset }: SearchBarProps<T>) {
  const [form] = Form.useForm();
  const fields = toSearchFields(columns);
  if (fields.length === 0) return null;

  const handleFinish = (values: Record<string, unknown>) => {
    const cleaned = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== undefined && v !== '' && v !== null),
    );
    onSearch(cleaned);
  };

  return (
    <Form form={form} layout="inline" className="mb-4" onFinish={handleFinish}>
      {fields.map((col) => (
        <Form.Item
          key={col.dataIndex}
          name={col.dataIndex as NamePath}
          label={col.title as string}
          valuePropName={fieldValuePropName(col)}
        >
          {renderField(col, 'search')}
        </Form.Item>
      ))}
      <Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={loading}>
            查询
          </Button>
          <Button
            onClick={() => {
              form.resetFields();
              onReset?.();
            }}
          >
            重置
          </Button>
        </Space>
      </Form.Item>
    </Form>
  );
}
