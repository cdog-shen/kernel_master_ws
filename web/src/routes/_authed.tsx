import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { useEffect, useSyncExternalStore } from 'react';
import { getSession, getSessionRevision, subscribeSession } from '@/api/session';
import AppLayout from '@/components/AppLayout';

export const Route = createFileRoute('/_authed')({
  beforeLoad: ({ location }) => {
    if (!getSession()) throw redirect({ to: '/login', search: { from: location.href } });
  },
  component: ProtectedLayout,
});

function ProtectedLayout() {
  const session = useSyncExternalStore(subscribeSession, getSession);
  const router = useRouter();
  useEffect(() => {
    if (!session) {
      void router.navigate({
        to: '/login',
        search: { from: router.state.location.href },
        replace: true,
      });
    }
  }, [session, router]);
  return session ? <AppLayout key={getSessionRevision()} /> : null;
}
