import { messages, type MessageKey } from './messages';

export type { MessageKey } from './messages';
export const LOCALES = ['zh-CN', 'en-US'] as const;
export type Locale = (typeof LOCALES)[number];
export type MessageValues = Readonly<Record<string, string | number>>;
export type Translate = (key: MessageKey, values?: MessageValues) => string;

export function isLocale(value: unknown): value is Locale {
  return value === 'zh-CN' || value === 'en-US';
}

export function isMessageKey(value: unknown): value is MessageKey {
  return typeof value === 'string' && Object.hasOwn(messages, value);
}

export function createTranslator(locale: Locale): Translate {
  const index = locale === 'zh-CN' ? 0 : 1;
  const number = new Intl.NumberFormat(locale);
  return (key, values) =>
    (messages[key]?.[index] ?? key).replace(/\{(\w+)\}/g, (token, name: string) => {
      const value = values && Object.hasOwn(values, name) ? values[name] : undefined;
      return typeof value === 'number' ? number.format(value) : (value ?? token);
    });
}
