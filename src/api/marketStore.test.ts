import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketSnapshot } from './crossoutcore';
import { createMarketStore } from './marketStore';
import { CLIENT_LAG_MS, RETRY_AFTER_ERROR_MS } from './schedule';

const snap = (updatedAt: number, nextUpdateAt: number): MarketSnapshot => ({
  source: 'test',
  updatedAt,
  nextUpdateAt,
  fetchedAt: updatedAt,
  items: [],
  recipes: {},
});

describe('хранилище цен', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T17:41:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('загружает цены и обновляет их сразу после планового обновления crossoutcore', async () => {
    const t0 = Date.now();
    const load = vi
      .fn<() => Promise<MarketSnapshot>>()
      .mockResolvedValueOnce(snap(t0 - 60_000, t0 + 4 * 60_000))
      .mockResolvedValueOnce(snap(t0 + 4 * 60_000, t0 + 9 * 60_000));
    const store = createMarketStore({ load });
    const seen: number[] = [];
    store.subscribe(() => seen.push(store.getState().snapshot?.updatedAt ?? 0));

    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.getState().snapshot?.updatedAt).toBe(t0 - 60_000);
    expect(store.getState().nextRefreshAt).toBe(t0 + 4 * 60_000 + CLIENT_LAG_MS);

    // За секунду до срока новых запросов нет.
    await vi.advanceTimersByTimeAsync(4 * 60_000 + CLIENT_LAG_MS - 1000);
    expect(load).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(load).toHaveBeenCalledTimes(2);
    expect(store.getState().snapshot?.updatedAt).toBe(t0 + 4 * 60_000);
    expect(seen).toContain(t0 + 4 * 60_000);
  });

  it('при ошибке оставляет старые цены и повторяет через минуту', async () => {
    const t0 = Date.now();
    const load = vi
      .fn<() => Promise<MarketSnapshot>>()
      .mockResolvedValueOnce(snap(t0, t0 + 30_000))
      .mockRejectedValueOnce(new Error('нет связи'))
      .mockResolvedValueOnce(snap(t0 + 5 * 60_000, t0 + 10 * 60_000));
    const store = createMarketStore({ load });
    store.start();

    await vi.advanceTimersByTimeAsync(30_000 + CLIENT_LAG_MS);
    expect(load).toHaveBeenCalledTimes(2);
    expect(store.getState().error).toBe('нет связи');
    expect(store.getState().snapshot?.updatedAt).toBe(t0);

    await vi.advanceTimersByTimeAsync(RETRY_AFTER_ERROR_MS);
    expect(load).toHaveBeenCalledTimes(3);
    expect(store.getState().error).toBeNull();
    expect(store.getState().snapshot?.updatedAt).toBe(t0 + 5 * 60_000);
  });

  it('не запускает второй запрос, пока идёт первый', async () => {
    let resolve!: (s: MarketSnapshot) => void;
    const load = vi.fn(() => new Promise<MarketSnapshot>((r) => (resolve = r)));
    const store = createMarketStore({ load });
    void store.refresh();
    void store.refresh();
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.getState().loading).toBe(true);
    resolve(snap(Date.now(), Date.now() + 60_000));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().loading).toBe(false);
  });
});
