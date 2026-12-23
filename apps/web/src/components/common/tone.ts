/**
 * The flavors of design.md §2.1 and what carries which (§2.3). Class names are written out in full
 * so Tailwind finds them.
 */
export type Flavor = 'matcha' | 'sakura' | 'fuji' | 'kihada' | 'sora';
/** `tab`: the flavor of the open tab (AppLayout sets it); `plain`: Settings' neutral. */
export type Tone = Flavor | 'tab' | 'plain';

/** Block / label background with the ink that goes on it. */
export const TONE_SURFACE: Record<Tone, string> = {
  matcha: 'bg-matcha-bg text-matcha-ink',
  sakura: 'bg-sakura-bg text-sakura-ink',
  fuji: 'bg-fuji-bg text-fuji-ink',
  kihada: 'bg-kihada-bg text-kihada-ink',
  sora: 'bg-sora-bg text-sora-ink',
  tab: 'bg-tab-bg text-tab-ink',
  plain: 'bg-plain-bg text-foreground',
};

/** Bar fill and accents. */
export const TONE_STRONG: Record<Tone, string> = {
  matcha: 'bg-matcha',
  sakura: 'bg-sakura',
  fuji: 'bg-fuji',
  kihada: 'bg-kihada',
  sora: 'bg-sora',
  tab: 'bg-tab',
  plain: 'bg-muted-foreground',
};

/** Content type → flavor (design.md §2.3). */
export const TYPE_FLAVOR: Record<string, Tone> = {
  kanji: 'sakura',
  radical: 'sakura',
  vocab: 'matcha',
  grammar: 'fuji',
  rule: 'fuji',
  culture: 'sora',
  passage: 'sora',
};
