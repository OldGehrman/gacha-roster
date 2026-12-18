import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { FilterMode } from "../store/boxStore";
import { createSafeStorage } from "../utils/storage";
import { getArt, getOperatorById, POTENTIAL_MAX } from "./data";
import type { ArtMode, PotentialLevel } from "./types";

/** Same limit as the Reverse: 1999 box. */
export const AK_USER_ID_MAX = 20;

/** The part of the state that is saved and shared. */
export interface ArkBox {
  /** operator id -> potential (only owned operators are present) */
  owned: Record<string, PotentialLevel>;
  /** operator id -> art key picked by the user (absent = follow artMode) */
  activeArt: Record<string, string>;
  artMode: ArtMode;
  /** show operators/outfits that are only on the CN server */
  showFutureSight: boolean;
}

export interface ArkStore extends ArkBox {
  userId: string;

  filterMode: FilterMode;
  search: string;
  rarityFilter: number[];
  classFilter: string[];
  /** "" = every faction */
  nationFilter: string;

  activate: (id: string) => void;
  decrease: (id: string) => void;
  resetAll: () => void;
  setArtMode: (mode: ArtMode) => void;
  setActiveArt: (id: string, artKey: string) => void;
  setShowFutureSight: (value: boolean) => void;
  setUserId: (id: string) => void;
  setFilterMode: (mode: FilterMode) => void;
  setSearch: (text: string) => void;
  setRarityFilter: (rarities: number[]) => void;
  setClassFilter: (classes: string[]) => void;
  setNationFilter: (nation: string) => void;
  importBox: (box: ArkBox) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPotential(value: unknown): value is PotentialLevel {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= POTENTIAL_MAX
  );
}

/** localStorage and share links are untrusted: keep only what we can use. */
export function sanitizeArkBox(raw: unknown): ArkBox {
  const data = isRecord(raw) ? raw : {};

  const owned: Record<string, PotentialLevel> = {};
  if (isRecord(data.owned)) {
    for (const [id, potential] of Object.entries(data.owned)) {
      if (getOperatorById(id) && isPotential(potential)) owned[id] = potential;
    }
  }

  const activeArt: Record<string, string> = {};
  if (isRecord(data.activeArt)) {
    for (const [id, key] of Object.entries(data.activeArt)) {
      const operator = getOperatorById(id);
      if (
        operator &&
        owned[id] !== undefined &&
        typeof key === "string" &&
        getArt(operator, key)
      ) {
        activeArt[id] = key;
      }
    }
  }

  return {
    owned,
    activeArt,
    artMode: data.artMode === "e2" ? "e2" : "base",
    showFutureSight: data.showFutureSight === true,
  };
}

function sanitizeUserId(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, AK_USER_ID_MAX) : "";
}

export const useArkStore = create<ArkStore>()(
  persist(
    (set, get) => ({
      owned: {},
      activeArt: {},
      artMode: "base",
      showFutureSight: false,
      userId: "",

      filterMode: "all",
      search: "",
      rarityFilter: [],
      classFilter: [],
      nationFilter: "",

      activate: (id) => {
        if (!getOperatorById(id)) return;
        const current = get().owned[id];
        if (current === undefined) {
          set((state) => ({ owned: { ...state.owned, [id]: 1 } }));
        } else if (current < POTENTIAL_MAX) {
          set((state) => ({
            owned: { ...state.owned, [id]: (current + 1) as PotentialLevel },
          }));
        }
      },

      decrease: (id) => {
        const current = get().owned[id];
        if (current === undefined) return;
        if (current > 1) {
          set((state) => ({
            owned: { ...state.owned, [id]: (current - 1) as PotentialLevel },
          }));
          return;
        }
        set((state) => {
          const owned = { ...state.owned };
          const activeArt = { ...state.activeArt };
          delete owned[id];
          delete activeArt[id];
          return { owned, activeArt };
        });
      },

      // Only the box is cleared; filters, language and ID are preferences.
      resetAll: () => set({ owned: {}, activeArt: {} }),

      setArtMode: (artMode) => set({ artMode }),
      setActiveArt: (id, artKey) => {
        const operator = getOperatorById(id);
        if (!operator || !getArt(operator, artKey)) return;
        set((state) => ({ activeArt: { ...state.activeArt, [id]: artKey } }));
      },
      setShowFutureSight: (showFutureSight) => set({ showFutureSight }),
      setUserId: (id) => set({ userId: id.slice(0, AK_USER_ID_MAX) }),
      setFilterMode: (filterMode) => set({ filterMode }),
      setSearch: (search) => set({ search }),
      setRarityFilter: (rarityFilter) => set({ rarityFilter }),
      setClassFilter: (classFilter) => set({ classFilter }),
      setNationFilter: (nationFilter) => set({ nationFilter }),
      importBox: (box) => set(sanitizeArkBox(box)),
    }),
    {
      name: "arknights-box-state",
      version: 1,
      partialize: (state) => ({
        owned: state.owned,
        activeArt: state.activeArt,
        artMode: state.artMode,
        showFutureSight: state.showFutureSight,
        userId: state.userId,
      }),
      merge: (persisted, current) => {
        if (!isRecord(persisted)) return current;
        return {
          ...current,
          ...sanitizeArkBox(persisted),
          userId: sanitizeUserId(persisted.userId),
        };
      },
      storage: createJSONStorage(() => createSafeStorage()),
    }
  )
);
