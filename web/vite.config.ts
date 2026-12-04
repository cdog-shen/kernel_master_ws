/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import { appConfig, SERVICE_NAMES } from './src/app.config';

const base = process.env.REANT_BASE ?? appConfig.deploy.basePath;
if (!base.startsWith('/') || !base.endsWith('/') || base.startsWith('//')) {
  throw new Error('Web 部署前缀必须是首尾带 / 的站内路径');
}
const basepath = base.replace(/\/+$/, '') || '/';
const proxy = Object.fromEntries(
  SERVICE_NAMES.map((service) => {
    const root = appConfig.backend.services[service];
    return [
      root,
      {
        target: appConfig.backend.devTargets[service],
        changeOrigin: true,
        rewrite: (path: string) => `/api${path.slice(root.length)}`,
      },
    ];
  }),
);

export default defineConfig(({ command, mode, isPreview }) => {
  const demo = command === 'serve' && mode === 'demo' && !isPreview;
  return {
    base,
    define: { __REANT_BASEPATH__: JSON.stringify(basepath), __CLASP_DEMO_MODE__: demo },
    plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: { outDir: 'dist', emptyOutDir: true },
    server: { port: 5173, strictPort: true, proxy: demo ? undefined : proxy },
    preview: { proxy },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      testTimeout: 15_000,
    },
  };
});
