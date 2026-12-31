import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** Our own font sizes (index.css): unknown to tailwind-merge, which would take them for colors. */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['title', 'hero', 'study', 'study-word'] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
