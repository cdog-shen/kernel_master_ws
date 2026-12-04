import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { authEvents } from '@/api/core';
import { getEnvironmentRevision } from '@/api/environment';
import { getSession } from '@/api/session';
import DynamicBackground from '@/components/DynamicBackground';
import { AuthProvider } from '@/providers/AuthProvider';
import { BackendProvider } from '@/providers/BackendProvider';
import { I18nProvider } from '@/providers/I18nProvider';
import { QueryProvider, queryClient } from '@/providers/QueryProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { router } from '@/router';
import './index.css';

authEvents.onUnauthorized = () => {
  const revision = getEnvironmentRevision();
  const from = router.state.location.pathname === '/login' ? undefined : router.state.location.href;
  void queryClient.cancelQueries().then(() => {
    if (getSession() || revision !== getEnvironmentRevision()) return;
    queryClient.clear();
    void router.navigate({ to: '/login', search: from ? { from } : {}, replace: true });
  });
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <ThemeProvider>
        <QueryProvider>
          <BackendProvider>
            <AuthProvider>
              <DynamicBackground />
              <RouterProvider router={router} />
            </AuthProvider>
          </BackendProvider>
        </QueryProvider>
      </ThemeProvider>
    </I18nProvider>
  </StrictMode>,
);
