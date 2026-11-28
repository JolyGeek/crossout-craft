import type { MarketSnapshot } from './crossoutcore';
import { clientRefreshDelayMs, RETRY_AFTER_ERROR_MS } from './schedule';

/*
 * Хранилище данных рынка в браузере. Загружает снимок цен и сам обновляет его
 * по расписанию crossoutcore, пока сайт открыт. Страницы подписываются на него
 * через хук useMarket и перерисовываются, когда приходят новые цены.
 */

export interface MarketState {
  snapshot: MarketSnapshot | null;
  /** Текст последней ошибки загрузки. Старые цены при этом остаются на экране. */
  error: string | null;
  /** Идёт загрузка или обновление. */
  loading: boolean;
  /** Когда сайт в следующий раз запросит цены. */
  nextRefreshAt: number | null;
}

export interface MarketStoreOptions {
  load: () => Promise<MarketSnapshot>;
  now?: () => number;
}

export function createMarketStore({ load, now = Date.now }: MarketStoreOptions) {
  let state: MarketState = { snapshot: null, error: null, loading: false, nextRefreshAt: null };
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inflight: Promise<void> | null = null;
  let started = false;

  const set = (patch: Partial<MarketState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };

  const schedule = (delayMs: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void refresh(), delayMs);
    set({ nextRefreshAt: now() + delayMs });
  };

  function refresh(): Promise<void> {
    if (inflight) return inflight;
    set({ loading: true });
    inflight = load()
      .then(
        (snapshot) => {
          set({ snapshot, error: null, loading: false });
          schedule(clientRefreshDelayMs(snapshot.nextUpdateAt, now()));
        },
        (e: unknown) => {
          set({ error: e instanceof Error ? e.message : String(e), loading: false });
          schedule(RETRY_AFTER_ERROR_MS);
        },
      )
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }

  // Фоновые вкладки браузер «усыпляет», и таймер может опоздать.
  // Когда вкладка снова видна, сразу догоняем пропущенное обновление.
  const onVisible = () => {
    if (document.visibilityState === 'visible' && state.nextRefreshAt !== null && now() >= state.nextRefreshAt) {
      void refresh();
    }
  };

  function start() {
    if (started) return;
    started = true;
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    void refresh();
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      start();
      return () => listeners.delete(listener);
    },
    refresh,
    start,
  };
}

export type MarketStore = ReturnType<typeof createMarketStore>;
