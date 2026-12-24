import { JlptBadge, RegisterTag } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { titleLang } from './format';

const t = vi.speaking.readAloud;

/** Title line of a session: back to the list, the text's name, level and register. */
export function SessionHead({
  title,
  jlptLevel,
  register,
  onClose,
}: {
  title: string;
  jlptLevel: string | null;
  register: string;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button variant="ghost" size="sm" className="-ml-3" onClick={onClose}>
        ← {t.back}
      </Button>
      <h2 className="min-w-0 text-lg font-bold" lang={titleLang(title)}>
        {title}
      </h2>
      <JlptBadge level={jlptLevel} />
      <RegisterTag register={register} />
    </div>
  );
}
