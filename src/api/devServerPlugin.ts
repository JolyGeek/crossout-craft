import type { Plugin } from 'vite';
import { fetchSnapshot, type MarketSnapshot } from './crossoutcore.ts';
import { RETRY_AFTER_ERROR_MS, serverCacheTtlMs } from './schedule.ts';

/**
 * Отдаёт /api/market в режиме разработки: загружает страницу crossoutcore.ru
 * и держит снимок до следующего планового обновления цен на crossoutcore.
 */
export function marketApiPlugin(): Plugin {
  let cache: { expiresAt: number; body: string } | null = null;
  let inflight: Promise<MarketSnapshot> | null = null;

  return {
    name: 'crossout-market-api',
    configureServer(server) {
      server.middlewares.use('/api/market', async (_req, res) => {
        try {
          if (!cache || Date.now() >= cache.expiresAt) {
            try {
              inflight ??= fetchSnapshot().finally(() => (inflight = null));
              const snapshot = await inflight;
              cache = {
                expiresAt: Date.now() + serverCacheTtlMs(snapshot.nextUpdateAt, Date.now()),
                body: JSON.stringify(snapshot),
              };
            } catch (e) {
              // crossoutcore недоступен: отдаём последние известные цены и пробуем снова через минуту.
              if (!cache) throw e;
              cache.expiresAt = Date.now() + RETRY_AFTER_ERROR_MS;
            }
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(cache.body);
        } catch (e) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(e instanceof Error ? e.message : String(e));
        }
      });
    },
  };
}
