import { Link } from 'react-router';
import { vi } from '@/i18n/vi';

export function NotFoundPage() {
  return (
    <section className="flex flex-col items-start gap-3">
      <h1 className="text-xl font-semibold">{vi.notFound.title}</h1>
      <Link to="/" className="text-primary underline-offset-4 hover:underline">
        {vi.notFound.back}
      </Link>
    </section>
  );
}
