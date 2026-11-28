import { useMarket } from '../lib/useMarket';
import { useNow } from '../lib/useNow';

const time = (t: number) => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

const countdown = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Время, на которое актуальны цены, и отсчёт до их следующего обновления. */
export default function PriceClock() {
  const { snapshot, error, loading, nextRefreshAt } = useMarket();
  const now = useNow(1000);

  if (!snapshot) {
    return <div className="clock">{error ? <span className="error">Цены не загрузились</span> : 'Загружаю цены…'}</div>;
  }

  const updated = snapshot.updatedAt ?? snapshot.fetchedAt;
  // Если цены не обновлялись дольше 15 минут, подсвечиваем время: что-то пошло не так.
  const stale = now - updated > 15 * 60_000;
  const left = nextRefreshAt === null ? null : nextRefreshAt - now;

  let status: string;
  if (loading) status = 'обновляю…';
  else if (error) status = `не удалось обновить, повтор через ${countdown(left ?? 0)}`;
  else status = left === null ? '' : `обновление через ${countdown(left)}`;

  return (
    <div
      className={`clock ${stale ? 'stale' : ''}`}
      title="Цены берутся с crossoutcore.ru. Там они обновляются раз в 5 минут, и сайт подтягивает их сам."
    >
      <span className="dot" />
      Цены от <b>{time(updated)}</b>
      {status && <span className={error ? 'error' : 'muted'}> · {status}</span>}
    </div>
  );
}
