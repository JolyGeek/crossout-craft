import { useMemo, useState } from 'react';
import { filterItems } from '../api/client';
import type { Item, ItemFilter } from '../api/types';
import ItemFilters from '../components/ItemFilters';
import ItemName from '../components/ItemName';
import { coins, int, rarityClass, roi } from '../lib/format';
import { useMarket } from '../lib/useMarket';
import { useSettings } from '../lib/settings';

type SortKey = 'liquidity' | 'name' | 'sellPrice' | 'sellOffers' | 'buyPrice' | 'buyOrders' | 'profit' | 'roi';
const PAGE = 100;

export default function Catalog() {
  const { items, snapshot, error } = useMarket();
  const [filter, setFilter] = useState<ItemFilter>({});
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'liquidity', desc: true });
  const [limit, setLimit] = useState(PAGE);
  const [{ fee }] = useSettings();

  const rows = useMemo(() => {
    // «Прибыль» и «ROI» считаются как в игре: купить через запрос, продать через предложение с комиссией.
    const profitOf = (i: Item) => i.sellPrice * (1 - fee) - i.buyPrice;
    const roiOf = (i: Item) => (i.buyPrice > 0 ? profitOf(i) / i.buyPrice : NaN);
    const value = (i: Item): number | string => {
      switch (sort.key) {
        case 'liquidity':
          return i.sellOffers + i.buyOrders;
        case 'name':
          return i.name;
        case 'profit':
          return profitOf(i);
        case 'roi':
          return Number.isFinite(roiOf(i)) ? roiOf(i) : -Infinity;
        default:
          return i[sort.key];
      }
    };
    return filterItems(items, filter)
      .sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
        return sort.desc ? -c : c;
      })
      .map((item) => ({ item, profit: profitOf(item), roi: roiOf(item) }));
  }, [items, filter, sort, fee]);

  if (!snapshot) {
    return error ? <p className="error">Не удалось загрузить цены: {error}</p> : <p className="muted">Загружаю цены…</p>;
  }

  const th = (key: SortKey, label: string, title?: string) => (
    <th
      onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : key !== 'name' })}
      className={`sortable ${sort.key === key ? 'sorted' : ''}`}
      title={title}
    >
      {label} {sort.key === key ? (sort.desc ? '▼' : '▲') : ''}
    </th>
  );

  return (
    <section>
      <h1>Каталог предметов</h1>
      <ItemFilters items={items} value={filter} onChange={(f) => { setFilter(f); setLimit(PAGE); }} />
      <p className="muted">
        Найдено: {int(rows.length)}. Сверху самые ходовые предметы: у них больше всего предложений и запросов.
      </p>
      <div className="table-wrap">
        <table className="market">
          <thead>
            <tr>
              {th('name', 'Предмет')}
              {th('sellPrice', 'Продажа, от', 'Самое дешёвое предложение: столько стоит купить предмет сразу')}
              {th('sellOffers', 'Кол-во', 'Сколько предложений о продаже')}
              {th('buyPrice', 'Покупка, до', 'Самый дорогой запрос: столько дадут, если продать сразу (до комиссии)')}
              {th('buyOrders', 'Кол-во', 'Сколько запросов на покупку')}
              {th('profit', 'Прибыль', 'Купить по цене «Покупка, до» и продать по цене «Продажа, от» с учётом комиссии')}
              {th('roi', 'ROI', 'Прибыль, делённая на цену покупки')}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map(({ item, profit, roi: r }) => (
              <tr key={item.id} className={rarityClass(item.rarity)}>
                <td>
                  <ItemName item={item} subtitle={item.craftable ? `${item.type || item.category} · крафт` : undefined} />
                </td>
                <td className="num">{coins(item.sellPrice)}</td>
                <td className="num">{int(item.sellOffers)}</td>
                <td className="num">{coins(item.buyPrice)}</td>
                <td className="num">{int(item.buyOrders)}</td>
                <td className={`num ${profit >= 0 ? 'pos' : 'neg'}`}>{coins(profit)}</td>
                <td className={`num ${r >= 0 ? 'pos' : 'neg'}`}>{roi(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button className="more" onClick={() => setLimit(limit + PAGE)}>Показать ещё</button>
      )}
    </section>
  );
}
