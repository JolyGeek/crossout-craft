import { useMemo, useSyncExternalStore } from 'react';
import { marketStore } from '../api/client';
import { normalizeItems } from '../api/normalize';

/** Текущие цены рынка. Компонент перерисовывается, когда цены обновляются. */
export function useMarket() {
  const state = useSyncExternalStore(marketStore.subscribe, marketStore.getState);
  const items = useMemo(() => (state.snapshot ? normalizeItems(state.snapshot.items) : []), [state.snapshot]);
  return { ...state, items };
}
