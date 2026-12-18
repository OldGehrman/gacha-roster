import type { LangCode } from "../store/boxStore";
import raw from "./data/wuwa.json";
import type { WwArt, WwData, WwNames, WwResonator } from "./types";

const data = raw as unknown as WwData;

/** Every resonator, newest first. */
export const resonators: WwResonator[] = [...data.resonators].sort(
  (a, b) => a.order - b.order
);

const byId = new Map(resonators.map((resonator) => [resonator.id, resonator]));

/** Role ids are unique numbers; share links address resonators by them. */
export function resonatorNumber(id: string): number {
  const value = Number(id);
  return Number.isInteger(value) && value > 0 ? value : 0;
}

export function getResonatorById(id: string): WwResonator | undefined {
  return byId.get(id);
}

export function getResonatorByNumber(num: number): WwResonator | undefined {
  return byId.get(String(num));
}

export const RARITIES = [5, 4];

export const SEQUENCE_MAX = 6;

/** Element ids (Glacio, Fusion, Electro, Aero, Spectro, Havoc) and weapon type ids. */
export const ELEMENT_IDS = [1, 2, 3, 4, 5, 6];
export const WEAPON_IDS = [1, 2, 3, 4, 5];

/** Name fallback: current language -> (zh-TW falls back to zh-CN) -> English -> Chinese. */
export function pickName(names: WwNames, lang: LangCode): string | undefined {
  if (names[lang]) return names[lang];
  if (lang === "zh-TW" && names["zh-CN"]) return names["zh-CN"];
  return names["en-US"] ?? names["zh-CN"];
}

export function getResonatorName(resonator: WwResonator, lang: LangCode): string {
  return pickName(resonator.names, lang) ?? resonator.id;
}

/** All names, for searching across languages. */
export function getAllResonatorNames(resonator: WwResonator): string[] {
  return [...new Set(Object.values(resonator.names).filter(Boolean))] as string[];
}

export function getElementName(id: number, lang: LangCode): string {
  return pickName(data.elements[id] ?? {}, lang) ?? String(id);
}

export function getWeaponName(id: number, lang: LangCode): string {
  return pickName(data.weapons[id] ?? {}, lang) ?? String(id);
}

export function getArt(resonator: WwResonator, key: string): WwArt | undefined {
  return resonator.arts.find((art) => art.k === key);
}

export function artSrc(key: string): string {
  return `${import.meta.env.BASE_URL}assets/wuwa/${key}.webp`;
}
