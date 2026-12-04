import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appConfig, storageKey } from '@/app.config';
import { THEME_STORAGE_KEY } from '@/providers/ThemeProvider';

/**
 * 防漂移: index.html 的内联防闪烁脚本运行在打包前,无法 import TS,
 * 只能内联 storage key 字面量;这里断言它与 appConfig 派生值一致。
 */
describe('index.html 与 appConfig 一致性', () => {
  const html = readFileSync(join(__dirname, '../../index.html'), 'utf-8');

  it('THEME_STORAGE_KEY 由 storageKeyPrefix 派生', () => {
    expect(THEME_STORAGE_KEY).toBe(`${appConfig.storageKeyPrefix}-theme`);
    expect(THEME_STORAGE_KEY).toBe(storageKey('theme'));
  });

  it('index.html 内联脚本使用同一个 theme storage key', () => {
    expect(html).toContain(`localStorage.getItem('${THEME_STORAGE_KEY}')`);
  });

  it('index.html 标题与 appConfig.info.appName 一致', () => {
    expect(html).toContain(`<title>${appConfig.info.appName}</title>`);
  });
});
