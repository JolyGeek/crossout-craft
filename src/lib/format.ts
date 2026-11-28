const nf = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intf = new Intl.NumberFormat('ru-RU');

export const coins = (v: number | null | undefined): string =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : nf.format(v);

export const int = (v: number): string => intf.format(v);

export const percent = (v: number): string =>
  Number.isFinite(v) ? `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%` : '—';

export const signed = (v: number): string => `${v >= 0 ? '+' : ''}${coins(v)}`;

/** Цвет редкости как в игровом маркете. Названия бывают на русском (crossoutcore) и на английском (тестовые данные). */
const RARITY_KEYS: Record<string, string> = {
  Базовая: 'base',
  Обычная: 'common',
  Редкая: 'rare',
  Особая: 'special',
  Эпическая: 'epic',
  Легендарная: 'legendary',
  Реликтовая: 'relic',
  Common: 'common',
  Rare: 'rare',
  Special: 'special',
  Epic: 'epic',
  Legendary: 'legendary',
  Relic: 'relic',
};

/** CSS-класс редкости: задаёт цвет названия и полоски слева у строки. */
export const rarityClass = (rarity: string): string => `rarity-${RARITY_KEYS[rarity] ?? 'common'}`;

/** ROI как в игре: две цифры после запятой. */
export const roi = (v: number): string => (Number.isFinite(v) ? `${(v * 100).toFixed(2)}%` : '—');
