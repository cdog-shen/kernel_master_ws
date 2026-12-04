import { Segmented } from 'antd';
import { LOCALES, type Locale } from '@/i18n';
import { useI18n } from '@/i18n/context';

const names: Record<Locale, string> = { 'zh-CN': '简体中文', 'en-US': 'English' };
const options = LOCALES.map((value) => ({
  value,
  label: <span lang={value}>{names[value]}</span>,
}));

export function LocaleSelect() {
  const { locale, setLocale, t } = useI18n();
  return (
    <Segmented<Locale>
      aria-label={t('common.language')}
      size="small"
      options={options}
      value={locale}
      onChange={setLocale}
    />
  );
}
