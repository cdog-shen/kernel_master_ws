import { createRootRoute, Outlet } from '@tanstack/react-router';

/**
 * 根布局: Providers 已在 main.tsx 挂载(主题/查询/认证/后端),
 * 这里只保留路由出口,保证 login 与 _authed 页面共享同一套 Provider。
 */
export const Route = createRootRoute({
  component: () => <Outlet />,
});
