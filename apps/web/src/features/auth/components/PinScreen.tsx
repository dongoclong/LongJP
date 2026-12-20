import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { vi } from '@/i18n/vi';
import { ApiError } from '@/lib/api-client';
import { usePinLoginMutation } from '../hooks/useAuth';

function errorMessage(error: unknown): string {
  if (error instanceof ApiError && (error.code === 'PIN_INVALID' || error.code === 'PIN_LOCKED')) {
    return vi.auth.errors[error.code];
  }
  return vi.auth.errors.unknown;
}

export function PinScreen() {
  const [pin, setPin] = useState('');
  const login = usePinLoginMutation();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pin && !login.isPending) login.mutate({ pin });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{vi.auth.title}</h1>
      <p className="text-sm text-muted-foreground">{vi.auth.description}</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label htmlFor="pin" className="text-sm font-medium">
          {vi.auth.pinLabel}
        </label>
        <Input
          id="pin"
          type="password"
          // a PIN for the internet has letters too (R18): the normal keyboard, not digits only
          autoCapitalize="off"
          autoComplete="current-password"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          aria-invalid={login.isError || undefined}
          aria-describedby="pin-error"
        />
        <p id="pin-error" className="min-h-5 text-sm text-destructive" aria-live="polite">
          {login.isError ? errorMessage(login.error) : ''}
        </p>
        <Button type="submit" disabled={!pin || login.isPending}>
          {login.isPending ? vi.auth.submitting : vi.auth.submit}
        </Button>
      </form>
    </main>
  );
}
