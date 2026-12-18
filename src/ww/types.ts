import type { LangCode } from "../store/boxStore";

export type WwNames = Partial<Record<LangCode, string>>;

export interface WwArt {
  /** file key: public/assets/wuwa/<k>.webp */
  k: string;
  /** label per language (Rover: female / male) */
  n?: WwNames;
}

export interface WwResonator {
  /** the game's role id as text; the Rover uses the lower id of its two genders */
  id: string;
  /** 1 = newest */
  order: number;
  rarity: number;
  /** element id (1 Glacio ... 6 Havoc) */
  el: number;
  /** weapon type id (1 Broadblade ... 5 Rectifier) */
  wp: number;
  names: WwNames;
  arts: WwArt[];
  /** default art key */
  def: string;
}

export interface WwData {
  elements: Record<string, WwNames>;
  weapons: Record<string, WwNames>;
  resonators: WwResonator[];
}

/** Resonance chain nodes unlocked: 0 (just obtained) ... 6 */
export type SequenceLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6;
