import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

// basepath 由构建期注入,与 vite base 同源(见 vite.config.ts),
// 子路径部署(如 /myapp/)下路由匹配与静态资源路径不会分叉
export const router = createRouter({ routeTree, basepath: __REANT_BASEPATH__ });

// 类型注册: 全局 Link/navigate 的路由类型安全由此而来
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
