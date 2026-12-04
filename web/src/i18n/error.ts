import { appConfig } from '@/app.config';
import { createTranslator, type MessageKey, type MessageValues, type Translate } from './index';

export interface Message {
  key: MessageKey;
  values?: MessageValues;
}

export function message(key: MessageKey, values?: MessageValues): Message {
  return { key, values };
}

export function formatMessage(t: Translate, text: string | Message): string {
  return typeof text === 'string' ? text : t(text.key, text.values);
}

const fallbackTranslate = createTranslator(appConfig.i18n.defaultLocale);

export class LocalizedError extends Error {
  readonly text: Message | string;

  constructor(text: Message | string) {
    super(formatMessage(fallbackTranslate, text));
    this.text = text;
  }
}

export function formatError(t: Translate, error: unknown, fallback: MessageKey): string {
  if (error instanceof LocalizedError) return formatMessage(t, error.text);
  return error instanceof Error && error.message ? error.message : t(fallback);
}
