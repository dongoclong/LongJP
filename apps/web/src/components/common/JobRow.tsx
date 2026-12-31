/** A job in a list: its name, what it holds, its buttons on the right (design.md §5.2 "Sau đó"). */
import type { ReactNode } from 'react';

export function JobRow({
  title,
  note,
  children,
}: {
  title: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
      <div className="flex min-w-44 flex-1 flex-col">
        <span className="text-xl leading-snug font-semibold">{title}</span>
        {note && <span className="text-muted-foreground">{note}</span>}
      </div>
      {children && <span className="flex items-center gap-2">{children}</span>}
    </li>
  );
}
