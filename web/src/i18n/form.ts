import type { FormInstance } from 'antd';
import { useEffect } from 'react';
import { useI18n } from './context';

export function useLocaleValidation<T>(form: FormInstance<T>, enabled = true): void {
  const { locale } = useI18n();
  useEffect(() => {
    if (!enabled) return;
    const fields = form
      .getFieldsError()
      .filter(({ errors }) => errors.length)
      .map(({ name }) => name);
    if (fields.length) void form.validateFields(fields).catch(() => {});
  }, [form, enabled, locale]);
}
