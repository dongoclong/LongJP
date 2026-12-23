/**
 * A placeholder the size of the real content (design.md §6 Skeleton, §7.2): no spinner, no
 * "đang tải" in the middle of the screen, so nothing jumps when the data arrives.
 */
import type { ReactNode } from 'react';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-md bg-muted', className)} aria-hidden="true" />;
}

/** A group of skeletons announced once to screen readers. */
export function SkeletonGroup({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className} role="status" aria-busy="true">
      <span className="sr-only">{vi.common.loading}</span>
      {children}
    </div>
  );
}

/** An item / rule / lesson page loading: the head block and a few lines, at their real size. */
export function DetailSkeleton() {
  return (
    <SkeletonGroup className="flex min-h-[60dvh] flex-col gap-6">
      <Skeleton className="h-36 rounded-xl" />
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-24 rounded-lg" />
    </SkeletonGroup>
  );
}
