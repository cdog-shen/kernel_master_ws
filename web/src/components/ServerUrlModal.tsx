import { Button, Form, Input, Modal, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { appConfig, SERVICE_NAMES } from '@/app.config';
import {
  getEnvironment,
  validateApiRoot,
  type BackendProfile,
  type ServiceName,
} from '@/api/environment';

const LABELS: Record<ServiceName, string> = {
  watchman: 'Watchman',
  cmdb: 'CMDB',
  cloudApi: 'Cloud API',
  jobCenter: 'Job-Center',
};
type FormValues = { name: string } & Record<ServiceName, string>;

export interface ServerUrlModalProps {
  open: boolean;
  profile?: BackendProfile;
  onCancel: () => void;
  onSaved: (profile: BackendProfile) => Promise<void>;
}

export function ServerUrlModal({ open, profile, onCancel, onSaved }: ServerUrlModalProps) {
  const [form] = Form.useForm<FormValues>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(getEnvironment);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open && !__CLASP_DEMO_MODE__) {
      const initial = profile ?? getEnvironment();
      setEditing(initial);
      form.setFieldsValue({ name: initial.name, ...initial.services });
      setError(null);
    }
    return () => pending.current?.abort();
  }, [open, profile, form]);

  const submit = async (values: FormValues) => {
    if (__CLASP_DEMO_MODE__) return;
    setSaving(true);
    setError(null);
    const controller = new AbortController();
    pending.current = controller;
    const next: BackendProfile = {
      id: editing.id,
      name: values.name.trim(),
      services: {
        watchman: values.watchman.trim().replace(/\/+$/, ''),
        cmdb: (values.cmdb ?? '').trim().replace(/\/+$/, ''),
        cloudApi: (values.cloudApi ?? '').trim().replace(/\/+$/, ''),
        jobCenter: (values.jobCenter ?? '').trim().replace(/\/+$/, ''),
      },
    };
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      if (appConfig.backend.healthCheck) {
        const url = new URL(next.services.watchman, window.location.origin).href.replace(
          /\/+$/,
          '',
        );
        const response = await fetch(`${url}/hey`, {
          signal: controller.signal,
          credentials: 'omit',
          redirect: 'error',
        });
        if (!response.ok) throw new Error(`Watchman 健康检查未通过 (HTTP ${response.status})`);
      }
      if (controller.signal.aborted) throw new Error('健康检查超时，请检查服务地址');
      await onSaved(next);
      onCancel();
    } catch (cause) {
      setError(
        controller.signal.aborted
          ? '健康检查已取消或超时'
          : cause instanceof Error
            ? cause.message
            : '保存失败',
      );
    } finally {
      clearTimeout(timer);
      setSaving(false);
      pending.current = null;
    }
  };

  return (
    <Modal
      open={open && !__CLASP_DEMO_MODE__}
      title="配置后端环境"
      footer={null}
      onCancel={() => {
        pending.current?.abort();
        onCancel();
      }}
    >
      <Typography.Paragraph type="secondary">
        API
        地址独立于前端部署路径。更换环境会退出当前会话；仅填写你信任的地址。留空的子系统将显示未配置，不会沿用旧环境。
      </Typography.Paragraph>
      <Form form={form} layout="vertical" onFinish={(values) => void submit(values)}>
        <Form.Item
          name="name"
          label="环境名称"
          rules={[{ required: true, whitespace: true, message: '请输入名称' }]}
        >
          <Input maxLength={64} />
        </Form.Item>
        {SERVICE_NAMES.map((service) => (
          <Form.Item
            key={service}
            name={service}
            label={`${LABELS[service]} API 根`}
            rules={[
              { required: service === 'watchman', message: '请输入 Watchman API 地址' },
              {
                validator: (_, value?: string) =>
                  validateApiRoot(value?.trim() ?? '', service !== 'watchman')
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error('请输入同源绝对路径或 HTTPS 地址，仅本地联调允许 HTTP'),
                      ),
              },
            ]}
          >
            <Input placeholder={appConfig.backend.services[service]} autoComplete="off" />
          </Form.Item>
        ))}
        {error && (
          <Typography.Paragraph type="danger" role="alert">
            {error}
          </Typography.Paragraph>
        )}
        <Button type="primary" htmlType="submit" block loading={saving}>
          保存并重新登录
        </Button>
      </Form>
    </Modal>
  );
}
