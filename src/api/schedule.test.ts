import { describe, expect, it } from 'vitest';
import { CLIENT_LAG_MS, clientRefreshDelayMs, SERVER_LAG_MS, serverCacheTtlMs, SOURCE_PERIOD_MS } from './schedule';

const now = 1_000_000_000_000;
const min = 60_000;

describe('расписание обновления цен', () => {
  it('сервер забирает данные чуть позже планового обновления crossoutcore', () => {
    expect(serverCacheTtlMs(now + 3 * min, now)).toBe(3 * min + SERVER_LAG_MS);
  });

  it('браузер приходит позже сервера, чтобы застать свежий снимок', () => {
    expect(clientRefreshDelayMs(now + 3 * min, now)).toBe(3 * min + CLIENT_LAG_MS);
    expect(CLIENT_LAG_MS).toBeGreaterThan(SERVER_LAG_MS);
  });

  it('если crossoutcore опаздывает, проверяет снова через короткую паузу, а не мгновенно', () => {
    expect(serverCacheTtlMs(now - 2 * min, now)).toBe(30_000);
    expect(clientRefreshDelayMs(now - 2 * min, now)).toBe(15_000);
  });

  it('не ждёт дольше 10 минут, даже если время обновления странное', () => {
    expect(serverCacheTtlMs(now + 60 * min, now)).toBe(10 * min);
    expect(clientRefreshDelayMs(now + 60 * min, now)).toBe(10 * min);
  });

  it('без времени следующего обновления обновляет раз в 5 минут', () => {
    expect(serverCacheTtlMs(null, now)).toBe(SOURCE_PERIOD_MS);
    expect(clientRefreshDelayMs(null, now)).toBe(SOURCE_PERIOD_MS);
  });
});
