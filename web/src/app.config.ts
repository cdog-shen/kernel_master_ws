export const SERVICE_NAMES = ['watchman', 'cmdb', 'cloudApi', 'jobCenter'] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

export interface BackendProfile {
  id: string;
  name: string;
  services: Record<ServiceName, string>;
}

export const appConfig = {
  info: {
    appName: 'C.L.A.S.P.',
    version: '0.1.0-alpha',
    copyright: '© 2026 C.L.A.S.P.',
    logo: 'logo.svg',
  },
  theme: {
    colorPrimary: '#1677ff',
    borderRadius: 16,
    fontFamily: '"Maple Mono NF CN", "PingFang SC", "Microsoft YaHei", monospace',
    darkMode: 'auto' as 'light' | 'dark' | 'auto',
  },
  background: {
    enabled: true,
    curveCount: 3,
    colors: {
      light: ['#d3adf7', '#91caff', '#87e8de'],
      dark: ['#722ed1', '#1677ff', '#13c2c2'],
    },
    chaos: 0.5,
    speed: 1,
    opacity: 0.35,
    lineWidth: 1.5,
  },
  backend: {
    backends: [] as BackendProfile[],
    services: {
      watchman: '/km/watchman/api',
      cmdb: '/km/cmdb/api',
      cloudApi: '/km/cloudapi/api',
      jobCenter: '/km/jc_commander_1/api',
    },
    devTargets: {
      watchman: 'http://127.0.0.1:8000',
      cmdb: 'http://127.0.0.1:9001',
      cloudApi: 'http://127.0.0.1:9002',
      jobCenter: 'http://127.0.0.1:9003',
    },
    healthCheck: true,
    allowTempEndpoint: true,
  },
  i18n: { defaultLocale: 'zh-CN' },
  deploy: { basePath: '/' },
  features: { versionCheck: false },
  auth: { logoutTimeoutMs: 3000 },
  lighthouse: {
    script: 'business_LightHouseCheck',
    pollingMs: 2000,
    trackingTimeoutMs: 300_000,
    submitTimeoutMs: 30_000,
  },
  storageKeyPrefix: 'clasp',
} as const;

export type AppConfig = typeof appConfig;

export function storageKey(name: string): string {
  return `${appConfig.storageKeyPrefix}-${name}`;
}
