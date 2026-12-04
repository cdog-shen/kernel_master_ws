import '@testing-library/jest-dom/vitest';
import { transferableAbortController } from 'node:util';

// HTTP 原语使用同一来源，避免 jsdom signal 被 Node fetch 的品牌校验拒绝。
const nativeController = transferableAbortController();
globalThis.AbortController = nativeController.constructor as typeof AbortController;
globalThis.AbortSignal = nativeController.signal.constructor as typeof AbortSignal;
window.scrollTo = () => {};

// antd 组件在 jsdom 里需要 matchMedia
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

// antd v6 多个组件依赖 ResizeObserver, jsdom 未实现
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
