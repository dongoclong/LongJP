/**
 * Long's Ryū-chan stickers (design/stickers – copied to public/stickers, never redrawn) and the
 * badges drawn in their style: LeaveTicket, RankBadge, SecretTitle (design/stickers/README.md).
 * Images have a fixed size so nothing moves when they load (design.md §7.2).
 */
import type { RyuStage } from '@nihongo/shared';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';

const t = vi.streak;

const STAGE_FILE: Record<RyuStage, string> = {
  egg: 'ryu-0-egg',
  hatched: 'ryu-1-hatched',
  horns: 'ryu-2-horns',
  wings: 'ryu-3-wings',
  flying: 'ryu-4-flying',
  adult: 'ryu-5-adult',
  sleeping: 'ryu-sleeping',
};

function Sticker({
  file,
  size,
  alt,
  className,
}: {
  file: string;
  size: number;
  alt: string;
  className?: string;
}) {
  return (
    <picture
      // a variable, not width/height: a class of the caller can still resize it on phones
      className={cn('inline-block size-(--sticker) shrink-0', className)}
      style={{ ['--sticker' as string]: `${size}px` }}
    >
      <source srcSet={`/stickers/${file}.webp`} type="image/webp" />
      <img
        src={`/stickers/${file}.png`}
        width={size}
        height={size}
        alt={alt}
        className="size-full object-contain"
      />
    </picture>
  );
}

export function RyuChan({
  stage,
  size = 56,
  className,
}: {
  stage: RyuStage;
  size?: number;
  className?: string;
}) {
  return (
    <Sticker
      file={STAGE_FILE[stage]}
      size={size}
      alt={t.ryuAlt(t.stage[stage] ?? stage)}
      className={className}
    />
  );
}

/** The daily hanko 龍 (Long's sticker), tilted like a teacher's stamp (design.md §6). */
export function HankoStamp({ size = 32, className }: { size?: number; className?: string }) {
  return <Sticker file="hanko-ryu" size={size} alt="" className={cn('-rotate-12', className)} />;
}

export function LeaveTicket({ dim = false }: { dim?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-stretch overflow-hidden rounded-[18px] border-2 border-[var(--ticket-line)] bg-[var(--ticket-bg)] text-[var(--ticket-ink)]',
        dim && 'opacity-35 grayscale',
      )}
    >
      <div className="flex flex-col justify-center px-3 py-1.5">
        <span lang="ja" className="font-ja text-lg font-semibold leading-tight">
          {t.ticket.title}
        </span>
        <span className="text-xs">{t.ticket.sub}</span>
      </div>
      <div className="flex items-center border-l-2 border-dashed border-[var(--ticket-line)] px-2">
        <Sticker file="ryu-head-mini" size={28} alt="" />
      </div>
    </div>
  );
}

function Laurel({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 28"
      className={cn('h-7 w-4 shrink-0 text-[var(--rank-line)]', flip && '-scale-x-100')}
      aria-hidden="true"
    >
      <path
        d="M12 26C5 21 3 13 6 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {[6, 11, 16, 21].map((y, i) => (
        <ellipse
          key={y}
          cx={i % 2 ? 9 : 3.5}
          cy={y}
          rx="2.6"
          ry="1.4"
          transform={`rotate(${i % 2 ? 35 : -35} ${i % 2 ? 9 : 3.5} ${y})`}
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

export function RankBadge({ title, from }: { title: string; from: number }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-[14px] border-2 border-[var(--rank-line)] bg-[var(--rank-bg)] px-3 py-1.5 text-[var(--rank-ink)]">
      <Laurel />
      <div className="flex flex-col items-center">
        <span lang="ja" className="font-ja text-lg font-semibold leading-tight">
          {title}
        </span>
        <span className="text-xs">{t.rank.sub(from)}</span>
      </div>
      <Laurel flip />
    </div>
  );
}

function Sakura() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6 shrink-0 text-[var(--secret-line)]"
      aria-hidden="true"
    >
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx="12"
          cy="6.5"
          rx="3.6"
          ry="5"
          fill="currentColor"
          transform={`rotate(${a} 12 12)`}
        />
      ))}
      <circle cx="12" cy="12" r="2.2" fill="var(--secret-bg)" />
    </svg>
  );
}

export function SecretTitle({ title }: { title: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-[14px] border-2 border-[var(--secret-line)] bg-[var(--secret-bg)] px-3 py-1.5 text-[var(--secret-ink)]">
      <Sakura />
      <div className="flex flex-col">
        <span lang="ja" className="font-ja text-lg font-semibold leading-tight">
          {title}
        </span>
        <span className="text-xs">{t.secret.sub}</span>
      </div>
    </div>
  );
}
