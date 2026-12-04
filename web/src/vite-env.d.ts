/// <reference types="vite/client" />

/** 构建期注入的路由 basepath(与 vite base 同源,见 vite.config.ts);Tauri 构建时为 '/' */
declare const __REANT_BASEPATH__: string;
declare const __CLASP_DEMO_MODE__: boolean;
