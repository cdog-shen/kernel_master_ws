import {
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Switch,
  TimePicker,
} from 'antd';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/context';
import type { ProColumn } from './types';

/**
 * 字段类型注册表: 用户可 registerFieldType 注册自定义控件而不改库代码。
 *
 * renderer 返回放入 Form.Item 的控件;selfManaged=true 的条目(如 keyValueList)
 * 自带 Form.Item/Form.List 结构,FormModal 不再外包 Form.Item。
 *
 * 注册表内以 Record<string, unknown> 为记录类型(此时所有内置 fieldType 都合法),
 * 调用侧(render.tsx)再把具体实体的 ProColumn<T> 适配进来。
 */
export interface FieldRenderContext {
  column: ProColumn<Record<string, unknown>>;
  /** 渲染场景: 表单 / 搜索栏 */
  scene: 'form' | 'search';
}

export type FieldRenderer = (ctx: FieldRenderContext) => ReactNode;

export interface FieldTypeEntry {
  renderer: FieldRenderer;
  /** antd Form.Item 的 valuePropName(switch 为 'checked') */
  valuePropName?: string;
  /** 自带 Form.Item 结构(如 Form.List),不再外包 */
  selfManaged?: boolean;
}

const registry = new Map<string, FieldTypeEntry>();

export function registerFieldType(name: string, entry: FieldTypeEntry): void {
  registry.set(name, entry);
}

export function getFieldType(name: string): FieldTypeEntry | undefined {
  return registry.get(name);
}

// --- 内置字段类型 ---

registerFieldType('input', {
  renderer: ({ column }) => <Input {...column.fieldProps} />,
});
registerFieldType('password', {
  // 恒掩码: 表单里是 Password;详情/卡片里由 formatValue 统一显示 ******
  renderer: ({ column }) => <Input.Password {...column.fieldProps} />,
});
registerFieldType('textarea', {
  renderer: ({ column }) => <Input.TextArea rows={4} {...column.fieldProps} />,
});
registerFieldType('number', {
  renderer: ({ column }) => <InputNumber className="w-full" {...column.fieldProps} />,
});
registerFieldType('select', {
  renderer: ({ column }) => <Select options={column.options} allowClear {...column.fieldProps} />,
});
registerFieldType('switch', {
  renderer: ({ column }) => <Switch {...column.fieldProps} />,
  valuePropName: 'checked',
});
registerFieldType('date', {
  renderer: ({ column }) => <DatePicker className="w-full" {...column.fieldProps} />,
});
registerFieldType('time', {
  renderer: ({ column }) => <TimePicker className="w-full" {...column.fieldProps} />,
});
registerFieldType('radio', {
  renderer: ({ column }) => <Radio.Group options={column.options} {...column.fieldProps} />,
});
registerFieldType('checkbox', {
  renderer: ({ column }) => <Checkbox.Group options={column.options} {...column.fieldProps} />,
});

/**
 * keyValueList: 键值对编辑器(Form.List 自管理)。
 * 值的 对象↔数组 双向转换由 FormModal 统一处理(见 keyValue.ts)。
 */
function KeyValueListField({ column }: FieldRenderContext) {
  const { t } = useI18n();
  const name = column.dataIndex as string;
  return (
    <Form.Item
      label={column.title as ReactNode}
      required={column.rules?.some((r) => (r as { required?: boolean }).required)}
    >
      <Form.List name={name} initialValue={[{ key: '', value: '' }]}>
        {(fields, { add, remove }) => (
          <>
            {fields.map(({ key, name: fieldName, ...rest }) => (
              <div key={key} className="mb-2 flex gap-2">
                <Form.Item
                  {...rest}
                  name={[fieldName, 'key']}
                  rules={[{ required: true, message: t('schema.keyRequired') }]}
                  className="!mb-0 flex-1"
                >
                  <Input placeholder={t('schema.key')} />
                </Form.Item>
                <Form.Item {...rest} name={[fieldName, 'value']} className="!mb-0 flex-[2]">
                  <Input placeholder={t('schema.value')} />
                </Form.Item>
                <Button
                  type="text"
                  danger
                  onClick={() => remove(fieldName)}
                  disabled={fields.length === 1}
                >
                  {t('common.delete')}
                </Button>
              </div>
            ))}
            <Button type="dashed" onClick={() => add()} block>
              {t('schema.addKeyValue')}
            </Button>
          </>
        )}
      </Form.List>
    </Form.Item>
  );
}

registerFieldType('keyValueList', {
  renderer: (ctx) => <KeyValueListField {...ctx} />,
  selfManaged: true,
});

registerFieldType('jsonView', {
  // jsonView 主要用于详情/卡片展示;表单里退化为只读文本域
  renderer: ({ column }) => <Input.TextArea rows={4} disabled {...column.fieldProps} />,
});
