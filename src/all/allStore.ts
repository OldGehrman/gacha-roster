import { create } from "zustand";

import type { FilterMode } from "../store/boxStore";

interface AllFiltersStore {
  search: string;
  filterMode: FilterMode;
  rarityFilter: number[];
  setSearch: (text: string) => void;
  setFilterMode: (mode: FilterMode) => void;
  setRarityFilter: (rarities: number[]) => void;
}

/** Not persisted (like the filters of the other tabs): they only live while the page is open. */
export const useAllFilters = create<AllFiltersStore>()((set) => ({
  search: "",
  filterMode: "all",
  rarityFilter: [],
  setSearch: (search) => set({ search }),
  setFilterMode: (filterMode) => set({ filterMode }),
  setRarityFilter: (rarityFilter) => set({ rarityFilter }),
}));
