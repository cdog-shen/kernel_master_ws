import { theme as antdTheme, type ThemeConfig } from 'antd';
import { appConfig } from '@/app.config';

/**
 * antd 明暗 ThemeConfig 全部从 appConfig.theme 派生。
 * colorBgLayout 透明以露出动态曲线背景。
 */
export function getThemeConfig(mode: 'light' | 'dark'): ThemeConfig {
  const dark = mode === 'dark';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      wireframe: true,
      colorPrimary: appConfig.theme.colorPrimary,
      colorInfo: appConfig.theme.colorPrimary,
      borderRadius: appConfig.theme.borderRadius,
      fontFamily: appConfig.theme.fontFamily,
      colorBgLayout: 'transparent',
    },
    components: {
      Layout: {
        // AntD 的 Header/Sider 默认深色背景(#001529), 不跟随浅色 token;
        // 显式对齐到容器背景色, 保证明暗模式都吃到主题
        headerBg: dark ? '#141414' : '#ffffff',
        siderBg: dark ? '#141414' : '#ffffff',
      },
    },
  };
}
