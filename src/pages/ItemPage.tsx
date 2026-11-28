import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { buildRecipe, fetchHistory, hasHistory } from '../api/client';
import { ItemIcon } from '../components/ItemName';
import PriceChart from '../components/PriceChart';
import { computeCraft, type Choice, type NodeResult } from '../lib/craft';
import { coins, int, percent, rarityClass, signed } from '../lib/format';
import { useMarket } from '../lib/useMarket';
import { useSettings } from '../lib/settings';
import { useAsync } from '../lib/useAsync';

// key сбрасывает выбор «купить/крафт» и плату за верстак при переходе на другой предмет.
export default function ItemRoute() {
  const id = Number(useParams().id);
  return <ItemPage key={id} id={id} />;
}

function ItemPage({ id }: { id: number }) {
  const { snapshot, error } = useMarket();
  // Дерево крафта пересобирается при каждом обновлении цен.
  const recipe = useMemo(() => (snapshot ? buildRecipe(snapshot, id) : null), [snapshot, id]);
  const history = useAsync(() => fetchHistory(id), [id]);
  const [settings] = useSettings();
  const [benchCost, setBenchCost] = useState(0);
  const [overrides, setOverrides] = useState<Record<string, Choice>>({});

  const result = useMemo(
    () => (recipe ? computeCraft(recipe, { ...settings, benchCost }, overrides) : null),
    [recipe, settings, benchCost, overrides],
  );

  if (!result) {
    return error ? <p className="error">Не удалось загрузить цены: {error}</p> : <p className="muted">Загружаю цены…</p>;
  }

  const item = result.item;
  const hasRecipe = result.ingredients.length > 0;
  const toggle = (path: string, choice: Choice) => setOverrides({ ...overrides, [path]: choice });

  return (
    <section>
      <p><Link to="/">← Каталог</Link></p>
      <div className={`item-head ${rarityClass(item.rarity)}`}>
        <ItemIcon item={item} size={96} />
        <div>
          <h1 className="name">{item.name}</h1>
          <p className="meta">
            <span className="name">{item.rarity}</span>
            {item.type && <> · {item.type}</>}
            {item.faction && <> · {item.faction}</>}
          </p>
          <p className="meta">
            предложений {int(item.sellOffers)}, запросов {int(item.buyOrders)}
          </p>
        </div>
      </div>

      <div className="cards">
        <div className="card">
          <div className="label">Продажа, от</div>
          <div className="value">{coins(item.sellPrice)}</div>
          <div className="sub">столько стоит купить сразу</div>
        </div>
        <div className="card">
          <div className="label">Покупка, до</div>
          <div className="value">{coins(item.buyPrice)}</div>
          <div className="sub">столько дадут, если продать сразу</div>
        </div>
        {hasRecipe && (
          <>
            <div className="card">
              <div className="label">Себестоимость крафта</div>
              <div className="value">{coins(result.craftCostPerUnit)}</div>
            </div>
            <div className={`card ${result.profit >= 0 ? 'good' : 'bad'}`}>
              <div className="label">Прибыль с продажи</div>
              <div className="value">{signed(result.profit)}</div>
              <div className="sub">{percent(result.margin)} · выручка {coins(result.sellNet)}</div>
            </div>
            {result.saveVsBuy !== null && (
              <div className={`card ${result.saveVsBuy >= 0 ? 'good' : 'bad'}`}>
                <div className="label">{result.saveVsBuy >= 0 ? 'Крафт дешевле покупки на' : 'Покупка дешевле крафта на'}</div>
                <div className="value">{coins(Math.abs(result.saveVsBuy))}</div>
              </div>
            )}
          </>
        )}
      </div>

      {hasRecipe ? (
        <>
          <h2>Калькулятор крафта</h2>
          <div className="filters">
            <label>
              Плата за верстак
              <input type="number" min={0} step={1} value={benchCost} onChange={(e) => setBenchCost(Math.max(0, Number(e.target.value)))} />
            </label>
            {Object.keys(overrides).length > 0 && (
              <button onClick={() => setOverrides({})}>Сбросить на самый дешёвый вариант</button>
            )}
          </div>
          <p className="muted">
            Для каждого компонента выбран самый дешёвый вариант. Нажми «купить» или «крафт», чтобы посчитать по-своему.
            {item.resultAmount > 1 && ` За один крафт получается ${item.resultAmount} шт., цены указаны за одну.`}
          </p>
          <div className="table-wrap">
            <table className="tree">
              <thead>
                <tr>
                  <th>Компонент</th>
                  <th>Кол-во</th>
                  <th>Купить</th>
                  <th>Скрафтить</th>
                  <th>Выбрано</th>
                </tr>
              </thead>
              <tbody>
                {result.ingredients.map((n) => (
                  <Row key={n.path} node={n} depth={0} onToggle={toggle} />
                ))}
                <tr className="total">
                  <td colSpan={4}>Итого за крафт{benchCost > 0 ? ' с верстаком' : ''}</td>
                  <td className="num">{coins(result.craftCostPerUnit * item.resultAmount)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="muted">Этот предмет не крафтится, его можно только купить.</p>
      )}

      {hasHistory && <h2>Цена за 14 дней</h2>}
      {!hasHistory ? null : history.loading ? (
        <p className="muted">Загружаю историю…</p>
      ) : history.error ? (
        <p className="error">История недоступна: {history.error}</p>
      ) : (
        <PriceChart points={history.data ?? []} />
      )}
    </section>
  );
}

function Row({
  node,
  depth,
  onToggle,
}: {
  node: NodeResult;
  depth: number;
  onToggle: (path: string, c: Choice) => void;
}) {
  const btn = (c: Choice, cost: number | null) =>
    cost === null ? (
      <span className="muted">—</span>
    ) : (
      <button className={`pick ${node.choice === c ? 'on' : ''}`} onClick={() => onToggle(node.path, c)}>
        {coins(cost)}
      </button>
    );
  return (
    <>
      <tr className={`${depth ? 'sub' : ''} ${rarityClass(node.item.rarity)}`}>
        <td style={{ paddingLeft: 8 + depth * 20 }}>
          <span className="item-name">
            {depth > 0 && <span className="muted">↳</span>}
            <ItemIcon item={node.item} size={28} />
            <Link to={`/item/${node.item.id}`} className="name">{node.item.name}</Link>
          </span>
          {!node.isCheapest && <span className="tag warn" title="Есть вариант дешевле">не самый дешёвый</span>}
        </td>
        <td className="num">{int(node.qty)}</td>
        <td className="num">{btn('buy', node.buyCost)}</td>
        <td className="num">{btn('craft', node.craftCost)}</td>
        <td className="num">{coins(node.cost)}</td>
      </tr>
      {node.choice === 'craft' &&
        node.children.map((c) => <Row key={c.path} node={c} depth={depth + 1} onToggle={onToggle} />)}
    </>
  );
}
