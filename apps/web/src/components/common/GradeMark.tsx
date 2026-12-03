/**
 * The red teacher's mark ○ △ × (design.md §1, §6): Shu, rotated -6°, the stroke draws itself in
 * --dur-mark (stroke-dashoffset). Reduced motion → it simply appears (index.css).
 * The only place Shu is used, together with the hanko.
 */
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';

export type Grade = 'correct' | 'near' | 'wrong';

// Hand-drawn paths in a 56×56 box; the circle is left slightly open like a pen stroke.
const STROKES: Record<Grade, string[]> = {
  correct: [
    'M33 8.5C19 7 8.5 17 9.5 30.5 10.5 43 24 50 37 45.5 48.5 41 51 25 42.5 15.5 39 12 34.5 10.5 29 11.5',
  ],
  near: ['M28.5 8.5 47.5 45.5 8.5 46 27 10'],
  wrong: ['M12.5 11.5 44.5 45', 'M45 11 11.5 45.5'],
};

const LABEL: Record<Grade, string> = {
  correct: vi.grade.correct,
  near: vi.grade.near,
  wrong: vi.grade.wrong,
};

export function GradeMark({ grade, className }: { grade: Grade; className?: string }) {
  return (
    <svg
      viewBox="0 0 56 56"
      role="img"
      aria-label={LABEL[grade]}
      className={cn('-rotate-6 text-mark', className)}
    >
      {STROKES[grade].map((d, i) => (
        <path
          key={d}
          d={d}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            strokeDasharray: 1,
            ['--mark-length' as string]: 1,
            animation: `draw-mark var(--dur-mark) var(--ease-mark) both`,
            animationDelay: i > 0 ? 'calc(var(--dur-mark) * 0.6)' : undefined,
          }}
        />
      ))}
    </svg>
  );
}
