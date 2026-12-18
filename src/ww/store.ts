import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { FilterMode } from "../store/boxStore";
import { createSafeStorage } from "../utils/storage";
import { getArt, getResonatorById, SEQUENCE_MAX } from "./data";
import type { SequenceLevel } from "./types";

/** Same limit as the other games. */
export const WW_USER_ID_MAX = 20;

/** The part of the state that is saved and shared. */
export interface WwBox {
  /** resonator id -> resonance chain level (only owned resonators are present) */
  owned: Record<string, SequenceLevel>;
  /** resonator id -> art key picked by the user (Rover: female / male) */
  activeArt: Record<string, string>;
}

export interface WwStore extends WwBox {
  userId: string;

  filterMode: FilterMode;
  search: string;
  rarityFilter: number[];
  elementFilter: number[];
  weaponFilter: number[];

  activate: (id: string) => void;
  decrease: (id: string) => void;
  resetAll: () => void;
  setActiveArt: (id: string, artKey: string) => void;
  setUserId: (id: string) => void;
  setFilterMode: (mode: FilterMode) => void;
  setSearch: (text: string) => void;
  setRarityFilter: (rarities: number[]) => void;
  setElementFilter: (elements: number[]) => void;
  setWeaponFilter: (weapons: number[]) => void;
  importBox: (box: WwBox) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSequence(value: unknown): value is SequenceLevel {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= SEQUENCE_MAX
  );
}

/** localStorage and share links are untrusted: keep only what we can use. */
export function sanitizeWwBox(raw: unknown): WwBox {
  const data = isRecord(raw) ? raw : {};

  const owned: Record<string, SequenceLevel> = {};
  if (isRecord(data.owned)) {
    for (const [id, level] of Object.entries(data.owned)) {
      if (getResonatorById(id) && isSequence(level)) owned[id] = level;
    }
  }

  const activeArt: Record<string, string> = {};
  if (isRecord(data.activeArt)) {
    for (const [id, key] of Object.entries(data.activeArt)) {
      const resonator = getResonatorById(id);
      if (
        resonator &&
        owned[id] !== undefined &&
        typeof key === "string" &&
        getArt(resonator, key)
      ) {
        activeArt[id] = key;
      }
    }
  }

  return { owned, activeArt };
}

function sanitizeUserId(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, WW_USER_ID_MAX) : "";
}

export const useWwStore = create<WwStore>()(
  persist(
    (set, get) => ({
      owned: {},
      activeArt: {},
      userId: "",

      filterMode: "all",
      search: "",
      rarityFilter: [],
      elementFilter: [],
      weaponFilter: [],

      activate: (id) => {
        if (!getResonatorById(id)) return;
        const current = get().owned[id];
        if (current === undefined) {
          set((state) => ({ owned: { ...state.owned, [id]: 0 } }));
        } else if (current < SEQUENCE_MAX) {
          set((state) => ({
            owned: { ...state.owned, [id]: (current + 1) as SequenceLevel },
          }));
        }
      },

      decrease: (id) => {
        const current = get().owned[id];
        if (current === undefined) return;
        if (current > 0) {
          set((state) => ({
            owned: { ...state.owned, [id]: (current - 1) as SequenceLevel },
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

      setActiveArt: (id, artKey) => {
        const resonator = getResonatorById(id);
        if (!resonator || !getArt(resonator, artKey)) return;
        set((state) => ({ activeArt: { ...state.activeArt, [id]: artKey } }));
      },
      setUserId: (id) => set({ userId: id.slice(0, WW_USER_ID_MAX) }),
      setFilterMode: (filterMode) => set({ filterMode }),
      setSearch: (search) => set({ search }),
      setRarityFilter: (rarityFilter) => set({ rarityFilter }),
      setElementFilter: (elementFilter) => set({ elementFilter }),
      setWeaponFilter: (weaponFilter) => set({ weaponFilter }),
      importBox: (box) => set(sanitizeWwBox(box)),
    }),
    {
      name: "wuwa-box-state",
      version: 1,
      partialize: (state) => ({
        owned: state.owned,
        activeArt: state.activeArt,
        userId: state.userId,
      }),
      merge: (persisted, current) => {
        if (!isRecord(persisted)) return current;
        return {
          ...current,
          ...sanitizeWwBox(persisted),
          userId: sanitizeUserId(persisted.userId),
        };
      },
      storage: createJSONStorage(() => createSafeStorage()),
    }
  )
);
