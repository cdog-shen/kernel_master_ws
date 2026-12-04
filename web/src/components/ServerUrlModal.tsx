import { Button, Form, Input, Modal, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { appConfig, SERVICE_NAMES } from '@/app.config';
import {
  getEnvironment,
  validateApiRoot,
  type BackendProfile,
  type ServiceName,
} from '@/api/environment';
import { useI18n } from '@/i18n/context';
import { formatError, LocalizedError, message } from '@/i18n/error';
import { useLocaleValidation } from '@/i18n/form';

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
  const { t } = useI18n();
  const [form] = Form.useForm<FormValues>();
  useLocaleValidation(form, open && !__CLASP_DEMO_MODE__);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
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
        if (!response.ok)
          throw new LocalizedError(
            message('backend.probeFailed', { status: String(response.status) }),
          );
      }
      controller.signal.throwIfAborted();
      await onSaved(next);
      onCancel();
    } catch (cause) {
      setError(
        controller.signal.aborted
          ? new LocalizedError(message('backend.probeAborted'))
          : cause instanceof Error
            ? cause
            : new LocalizedError(message('backend.saveFailed')),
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
      title={t('backend.configureTitle')}
      footer={null}
      onCancel={() => {
        pending.current?.abort();
        onCancel();
      }}
    >
      <Typography.Paragraph type="secondary">{t('backend.configurationNote')}</Typography.Paragraph>
      <Form form={form} layout="vertical" onFinish={(values) => void submit(values)}>
        <Form.Item
          name="name"
          label={t('backend.name')}
          rules={[{ required: true, whitespace: true, message: t('backend.nameRequired') }]}
        >
          <Input maxLength={64} />
        </Form.Item>
        {SERVICE_NAMES.map((service) => (
          <Form.Item
            key={service}
            name={service}
            label={t('backend.apiRoot', { service: LABELS[service] })}
            rules={[
              { required: service === 'watchman', message: t('backend.watchmanRequired') },
              {
                validator: (_, value?: string) =>
                  validateApiRoot(value?.trim() ?? '', service !== 'watchman')
                    ? Promise.resolve()
                    : Promise.reject(new Error(t('backend.invalidRoot'))),
              },
            ]}
          >
            <Input placeholder={appConfig.backend.services[service]} autoComplete="off" />
          </Form.Item>
        ))}
        {error && (
          <Typography.Paragraph type="danger" role="alert">
            {formatError(t, error, 'backend.saveFailed')}
          </Typography.Paragraph>
        )}
        <Button type="primary" htmlType="submit" block loading={saving}>
          {t('backend.saveAndLogin')}
        </Button>
      </Form>
    </Modal>
  );
}
