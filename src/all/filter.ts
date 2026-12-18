import type { FilterMode } from "../store/boxStore";

/** Filters that make sense for every game; the "All" page applies them to each box. */
export interface AllFilters {
  search: string;
  filterMode: FilterMode;
  rarityFilter: number[];
}

export interface FilterItem {
  owned: boolean;
  /** every name of the character, in every language (for searching) */
  names: string[];
  rarity?: number;
}

export function matchesAllFilters(filters: AllFilters, item: FilterItem): boolean {
  if (filters.filterMode === "owned" && !item.owned) return false;
  if (filters.filterMode === "unowned" && item.owned) return false;

  const query = filters.search.trim().toLowerCase();
  if (query && !item.names.some((name) => name.toLowerCase().includes(query))) {
    return false;
  }

  if (
    filters.rarityFilter.length > 0 &&
    (item.rarity === undefined || !filters.rarityFilter.includes(item.rarity))
  ) {
    return false;
  }
  return true;
}
