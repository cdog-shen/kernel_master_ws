import type { User } from '../types';

export const DEMO_USERNAME = 'demo';
export const DEMO_PASSWORD = 'demo';
export const DEMO_TOKEN = 'clasp-offline-demo-token';

export const demoUser: User = {
  id: 1,
  username: DEMO_USERNAME,
  full_name: '演示用户',
  is_enable: true,
  contact: { email: 'demo@example.test' },
  last_login: '2026-11-30T09:00:00',
  update_time: '2026-11-30T09:00:00',
  auth_source: 'db',
};
