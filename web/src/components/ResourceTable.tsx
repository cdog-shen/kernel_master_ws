import { EyeOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Checkbox, Empty, Flex, Popover, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { FilterDropdownProps } from 'antd/es/table/interface';
import { useEffect, useMemo, useState, type Key, type ReactNode } from 'react';
import { storageKey } from '@/app.config';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { DetailDrawer, SearchBar, toTableColumns, type ProColumn } from './schema';
import { formatValue } from './schema/render';
import { ColumnFilter } from './ColumnFilter';
import {
  compareValues,
  filterKind,
  matchesFilter,
  readFilter,
  valueText,
} from './resourceFiltering';

interface ResourceTableProps<T> {
  title: string;
  columns: ProColumn<T>[];
  rows: T[];
  loading: boolean;
  error?: Error | null;
  onReload: () => void;
  toolbar?: ReactNode;
  reloadText?: string;
}

export function ResourceTable<T extends { id: string | number }>({
  title,
  columns,
  rows,
  loading,
  error,
  onReload,
  toolbar,
  reloadText = '刷新',
}: ResourceTableProps<T>) {
  const [filters, setFilters] = useState<Record<string, unknown>>({});
  const [selected, setSelected] = useState<Key[]>([]);
  const [visible, setVisible] = useState(() =>
    columns.filter((column) => !column.hidden).map((column) => column.dataIndex),
  );
  const [detailId, setDetailId] = useState<Key | null>(null);
  const [revision, setRevision] = useState(0);
  const [compact] = useLocalStorage(storageKey('pref-compact-table'), false);
  const detail = rows.find((row) => row.id === detailId) ?? null;

  useEffect(() => {
    const ids = new Set<Key>(rows.map((row) => row.id));
    setSelected((previous) => previous.filter((key) => ids.has(key)));
    setDetailId((previous) => (previous !== null && !ids.has(previous) ? null : previous));
  }, [rows]);

  const filteredRows = useMemo(
    () =>
      rows.filter((row) =>
        Object.entries(filters).every(([key, wanted]) => {
          const column = columns.find(
            (candidate) => candidate.dataIndex === key && candidate.fieldType !== 'password',
          );
          if (!column || wanted === undefined || wanted === null || wanted === '') return true;
          const actual = row[column.dataIndex];
          return typeof wanted === 'number' ||
            typeof wanted === 'boolean' ||
            column.fieldType === 'select' ||
            column.fieldType === 'radio'
            ? actual === wanted
            : valueText(actual).toLocaleLowerCase().includes(valueText(wanted).toLocaleLowerCase());
        }),
      ),
    [rows, filters, columns],
  );

  const tableColumns: ColumnsType<T> = toTableColumns(columns).map((column) => {
    const field = column.dataIndex;
    const secret = column.fieldType === 'password';
    const kind = filterKind(column.fieldType, column.options);
    const label = typeof column.title === 'string' ? column.title : field;
    return {
      ...column,
      key: field,
      width: column.width ?? 180,
      ellipsis: true,
      hidden: !visible.includes(field),
      sorter: secret
        ? false
        : (column.sorter ?? ((left: T, right: T) => compareValues(left[field], right[field]))),
      render: secret
        ? (value: unknown) => formatValue(column, value)
        : (column.render ?? ((value: unknown) => formatValue(column, value))),
      filterDropdown: secret
        ? undefined
        : (props: FilterDropdownProps) => (
            <ColumnFilter {...props} kind={kind} label={label} options={column.options} />
          ),
      filterOnClose: false,
      onFilter: secret
        ? undefined
        : (value: Key | boolean, row: T) => matchesFilter(row[field], readFilter(value), kind),
    };
  });
  tableColumns.push({
    key: '_detail',
    title: '操作',
    width: 100,
    fixed: 'right',
    render: (_, row) => (
      <Button size="small" type="link" icon={<EyeOutlined />} onClick={() => setDetailId(row.id)}>
        详情
      </Button>
    ),
  });

  const reset = () => {
    setFilters({});
    setSelected([]);
    setRevision((value) => value + 1);
  };
  return (
    <Card title={title}>
      <Flex vertical gap={16}>
        {error && (
          <Alert
            showIcon
            type="error"
            title="数据读取失败"
            description={error.message}
            action={<Button onClick={onReload}>重试</Button>}
          />
        )}
        <Flex gap={8} justify="space-between" align="start" wrap>
          <SearchBar
            columns={columns.filter((column) => column.fieldType !== 'password')}
            loading={loading}
            onSearch={(values) => {
              setFilters(values);
              setSelected([]);
            }}
            onReset={reset}
          />
          <Flex gap={8} align="center" wrap>
            {toolbar}
            <Typography.Text type="secondary">已选 {selected.length} 条</Typography.Text>
            <Popover
              trigger="click"
              title="显示列（至少一列）"
              content={
                <Checkbox.Group<Extract<keyof T, string>>
                  className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-2"
                  value={visible}
                  options={columns.map((column) => ({
                    value: column.dataIndex,
                    label:
                      typeof column.title === 'function'
                        ? column.dataIndex
                        : (column.title ?? column.dataIndex),
                  }))}
                  onChange={(keys) => {
                    if (keys.length) setVisible(keys);
                  }}
                />
              }
            >
              <Button icon={<SettingOutlined />}>列设置</Button>
            </Popover>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={onReload}>
              {reloadText}
            </Button>
          </Flex>
        </Flex>
        <Table<T>
          key={revision}
          rowKey="id"
          size={compact ? 'small' : 'medium'}
          loading={loading}
          dataSource={filteredRows}
          columns={tableColumns}
          scroll={{ x: 'max-content' }}
          rowSelection={{
            selectedRowKeys: selected,
            onChange: setSelected,
            selections: [Table.SELECTION_ALL, Table.SELECTION_INVERT, Table.SELECTION_NONE],
          }}
          pagination={{
            defaultPageSize: 10,
            pageSizeOptions: [5, 10],
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={error ? '读取失败，请重试' : '暂无数据'}
              />
            ),
          }}
        />
      </Flex>
      <DetailDrawer
        open={!!detail}
        title={`${title} · 详情`}
        record={detail}
        columns={columns}
        onClose={() => setDetailId(null)}
      />
    </Card>
  );
}
