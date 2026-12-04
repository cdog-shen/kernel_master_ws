import type { ReactNode } from 'react';
import type { Rule } from 'antd/es/form';
import type { ColumnType } from 'antd/es/table';
import type { Translate } from '@/i18n';
import { formatValue } from './render';

/**
 * 内置字段类型 → 期望的值类型映射。
 * ProColumn 用它在编译期校验 "字段类型与列值类型匹配"(如 switch 必须对应 boolean)。
 */
export interface FieldTypeValueMap {
  input: string | number | undefined;
  password: string | undefined;
  textarea: string | undefined;
  number: number | undefined;
  select: string | number | undefined;
  switch: boolean | undefined;
  date: string | undefined;
  time: string | undefined;
  radio: string | number | undefined;
  checkbox: string[] | undefined;
  keyValueList: Record<string, unknown> | undefined;
  jsonView: unknown;
}

export type BuiltinFieldType = keyof FieldTypeValueMap;

/** 给定列值类型 V,允许使用的内置字段类型(自定义注册类型用任意 string) */
export type FieldTypesFor<V> =
  | { [F in BuiltinFieldType]: V extends FieldTypeValueMap[F] ? F : never }[BuiltinFieldType]
  | (string & {});

interface ProColumnBase<T> extends Omit<ColumnType<T>, 'dataIndex'> {
  /** 表单控件类型(注册表 key,内置见 FieldTypeValueMap); false = 不出现在表单 */
  fieldType?: string | false;
  emptyText?: ReactNode;
  /** 是否进搜索栏 */
  searchable?: boolean;
  /** 是否进详情抽屉(默认 true) */
  detail?: boolean;
  /** 是否进 BaseCard 字段区(默认 false, 卡片只展示显式标记的字段) */
  card?: boolean;
  rules?: Rule[];
  options?: { label: string; value: string | number }[];
  /** 透传给表单控件的额外 props */
  fieldProps?: Record<string, unknown>;
  /** 在指定模式下不渲染表单字段 */
  hiddenIn?: Array<'create' | 'edit'>;
}

/**
 * ★ 单一 Schema: 一份 ProColumn<T>[] 同时驱动
 * ① Table 列 ② FormModal 表单 ③ SearchBar 搜索栏 ④ DetailDrawer 详情 ⑤ BaseCard 卡片。
 * dataIndex 约束为 keyof T;fieldType 与列值类型在编译期关联校验。
 */
export type ProColumn<T> = {
  [K in Extract<keyof T, string>]: ProColumnBase<T> & {
    dataIndex: K;
    fieldType?: FieldTypesFor<T[K]> | false;
  };
}[Extract<keyof T, string>];

/** 定义列配置的辅助函数,保留字面量类型推断 */
export function defineColumns<T>(columns: ProColumn<T>[]): ProColumn<T>[] {
  return columns;
}

export function toFormFields<T>(columns: ProColumn<T>[], mode: 'create' | 'edit'): ProColumn<T>[] {
  return columns.filter((c) => c.fieldType !== false && !(c.hiddenIn ?? []).includes(mode));
}

export function toSearchFields<T>(columns: ProColumn<T>[]): ProColumn<T>[] {
  return columns.filter((c) => c.searchable === true);
}

export function toDetailFields<T>(columns: ProColumn<T>[]): ProColumn<T>[] {
  return columns.filter((c) => c.detail !== false);
}

export function toCardFields<T>(columns: ProColumn<T>[]): ProColumn<T>[] {
  return columns.filter((c) => c.card === true);
}

/**
 * Table 列适配: 无自定义 render 的 password 列强制掩码(恒掩码在五种视图一致),
 * select/radio 列回显 option label。有自定义 render 的列原样保留。
 */
export function toTableColumns<T>(columns: ProColumn<T>[], t: Translate): ProColumn<T>[] {
  return columns.map((col) => {
    if (col.render) return col;
    if (col.fieldType === 'password' || col.fieldType === 'select' || col.fieldType === 'radio') {
      return {
        ...col,
        render: (value: unknown, record: T) => formatValue(col, value ?? record[col.dataIndex], t),
      } as ProColumn<T>;
    }
    return col;
  });
}
