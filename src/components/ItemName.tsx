import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Item } from '../api/types';
import { rarityClass } from '../lib/format';

/** Картинка предмета. Если картинки нет или она не загрузилась, показываем пустую плашку. */
export function ItemIcon({ item, size = 44 }: { item: Item; size?: number }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size };
  if (!item.image || failed) return <span className="icon icon-empty" style={style} aria-hidden="true" />;
  return (
    <img
      className="icon"
      src={item.image}
      alt=""
      loading="lazy"
      decoding="async"
      style={style}
      onError={() => setFailed(true)}
    />
  );
}

/** Картинка, название цветом редкости и тип предмета под ним, как в игровом маркете. */
export default function ItemName({ item, size = 44, subtitle }: { item: Item; size?: number; subtitle?: string }) {
  const sub = subtitle ?? item.type;
  return (
    <span className="item-name">
      <ItemIcon item={item} size={size} />
      <span className="item-text">
        <Link to={`/item/${item.id}`} className={`name ${rarityClass(item.rarity)}`} title={item.rarity || undefined}>
          {item.name}
        </Link>
        {sub && <span className="type">{sub}</span>}
      </span>
    </span>
  );
}
