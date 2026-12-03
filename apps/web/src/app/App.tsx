import { PinScreen } from '@/features/auth/components/PinScreen';
import { useAuthSessionQuery } from '@/features/auth/hooks/useAuth';
import { HealthPage } from '@/features/health/pages/HealthPage';

/** M1 shell: PIN gate (only when the server requires it) → health page. Router arrives in M4. */
export function App() {
  const session = useAuthSessionQuery();

  if (session.data?.required && !session.data.authenticated) {
    return <PinScreen />;
  }
  return <HealthPage />;
}
