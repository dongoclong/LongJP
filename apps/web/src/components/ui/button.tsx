import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Buttons (design.md §6), flat: the one primary button is filled (teal on the page, white in the
 * teal field); secondary has a 1px border in the text color; ghost is text only. `wide` fills the
 * column with its label left and its key right (Hôm nay, Ôn).
 */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-md font-semibold transition-[color,background-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-standard)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/88 active:bg-primary/80',
        outline: 'border border-foreground text-foreground hover:bg-muted',
        ghost: 'hover:bg-muted',
      },
      size: {
        default: 'h-11 px-5 text-base',
        sm: 'h-10 px-3.5 text-sm',
        lg: 'h-12 px-6 text-base',
        wide: 'min-h-15 w-full justify-between px-5 text-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
