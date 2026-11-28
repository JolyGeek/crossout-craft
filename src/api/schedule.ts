/*
 * Расписание обновления цен.
 *
 * crossoutcore.ru обновляет цены раз в 5 минут и сам сообщает время
 * следующего обновления (nextUpdateAt). Сервер забирает свежую страницу
 * чуть позже этого момента, а сайт в браузере приходит за данными ещё
 * немного позже, чтобы застать на сервере уже новый снимок.
 */

/** Как часто crossoutcore обновляет цены, если время следующего обновления неизвестно. */
export const SOURCE_PERIOD_MS = 5 * 60_000;
/** Запас после планового обновления crossoutcore, прежде чем сервер загрузит страницу заново. */
export const SERVER_LAG_MS = 20_000;
/** Запас для браузера: приходит позже сервера, чтобы получить уже обновлённый снимок. */
export const CLIENT_LAG_MS = 35_000;
/** Через сколько повторить попытку, если загрузить данные не удалось. */
export const RETRY_AFTER_ERROR_MS = 60_000;

const MAX_DELAY_MS = 10 * 60_000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Сколько сервер хранит снимок, прежде чем снова загрузить страницу crossoutcore. */
export function serverCacheTtlMs(nextUpdateAt: number | null, now: number): number {
  if (!nextUpdateAt) return SOURCE_PERIOD_MS;
  // Если crossoutcore опаздывает с обновлением, проверяем снова не чаще раза в 30 секунд.
  return clamp(nextUpdateAt + SERVER_LAG_MS - now, 30_000, MAX_DELAY_MS);
}

/** Через сколько браузеру снова запросить цены у сервера. */
export function clientRefreshDelayMs(nextUpdateAt: number | null, now: number): number {
  if (!nextUpdateAt) return SOURCE_PERIOD_MS;
  return clamp(nextUpdateAt + CLIENT_LAG_MS - now, 15_000, MAX_DELAY_MS);
}
