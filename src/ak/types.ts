import type { LangCode } from "../store/boxStore";

export type ArkNames = Partial<Record<LangCode, string>>;

/** base = initial art, e1 = elite 1 art, e2 = elite 2 art, form = Amiya's other forms */
export type ArtKind = "base" | "e1" | "e2" | "form" | "skin";

export interface ArkArt {
  /** file key: public/assets/arknights/<k>.webp */
  k: string;
  t: ArtKind;
  /** skin name per language */
  n?: ArkNames;
  /** false = only on the CN server */
  r?: false;
}

export type ArkClass =
  | "PIONEER"
  | "WARRIOR"
  | "TANK"
  | "SNIPER"
  | "CASTER"
  | "MEDIC"
  | "SUPPORT"
  | "SPECIAL";

export interface ArkOperator {
  id: string;
  /** 1 = newest */
  order: number;
  rarity: number;
  cls: ArkClass | string;
  nation: string | null;
  /** available on the global server */
  released: boolean;
  names: ArkNames;
  arts: ArkArt[];
  /** default art key (the base art) */
  def: string;
}

export interface ArkData {
  nations: Record<string, ArkNames>;
  operators: ArkOperator[];
}

export type PotentialLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** Which art a card shows when the user has not picked one explicitly. */
export type ArtMode = "base" | "e2";
