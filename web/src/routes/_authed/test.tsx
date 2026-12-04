import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/_authed/test')({
  beforeLoad: () => {
    throw redirect({ to: '/control/home' });
  },
});
