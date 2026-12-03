import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { PinScreen } from '@/features/auth/components/PinScreen';
import { useAuthSessionQuery } from '@/features/auth/hooks/useAuth';
import { createAppRouter } from './router';

/** PIN gate (only when the server requires it, architecture R2) → the routed app. */
export function App() {
  const session = useAuthSessionQuery();
  const [router] = useState(createAppRouter);

  if (session.isPending) return null;
  if (session.data?.required && !session.data.authenticated) {
    return <PinScreen />;
  }
  return <RouterProvider router={router} />;
}
