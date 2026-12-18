import type { LangCode } from "../store/boxStore";
import raw from "./data/arknights.json";
import type {
  ArkArt,
  ArkClass,
  ArkData,
  ArkNames,
  ArkOperator,
  ArtMode,
} from "./types";

const data = raw as unknown as ArkData;

/** Every operator, newest first. */
export const operators: ArkOperator[] = [...data.operators].sort(
  (a, b) => a.order - b.order
);

export const nations: Record<string, ArkNames> = data.nations;

const byId = new Map(operators.map((operator) => [operator.id, operator]));

/** `char_4019_ncdeer` -> 4019 (unique, stable across data updates) */
export function operatorNumber(id: string): number {
  const match = /^char_(\d+)_/.exec(id);
  return match ? Number(match[1]) : 0;
}

const byNumber = new Map(
  operators.map((operator) => [operatorNumber(operator.id), operator])
);

export function getOperatorById(id: string): ArkOperator | undefined {
  return byId.get(id);
}

export function getOperatorByNumber(num: number): ArkOperator | undefined {
  return byNumber.get(num);
}

export const CLASS_ORDER: ArkClass[] = [
  "PIONEER",
  "WARRIOR",
  "TANK",
  "SNIPER",
  "CASTER",
  "MEDIC",
  "SUPPORT",
  "SPECIAL",
];

export const RARITIES = [6, 5, 4, 3, 2, 1];

export const POTENTIAL_MAX = 6;

/** Name fallback: current language -> (zh-TW falls back to zh-CN) -> English -> Chinese. */
function pickName(names: ArkNames, lang: LangCode): string | undefined {
  if (names[lang]) return names[lang];
  if (lang === "zh-TW" && names["zh-CN"]) return names["zh-CN"];
  return names["en-US"] ?? names["zh-CN"];
}

export function getOperatorName(operator: ArkOperator, lang: LangCode): string {
  return pickName(operator.names, lang) ?? operator.id;
}

/** All names, for searching across languages. */
export function getAllOperatorNames(operator: ArkOperator): string[] {
  return [...new Set(Object.values(operator.names).filter(Boolean))] as string[];
}

export function getNationName(id: string, lang: LangCode): string {
  return pickName(nations[id] ?? {}, lang) ?? id;
}

/** Nations that have at least one operator, sorted by their localized name. */
export function getNationOptions(lang: LangCode): { id: string; name: string }[] {
  const used = new Set(
    operators.map((operator) => operator.nation).filter(Boolean) as string[]
  );
  return [...used]
    .map((id) => ({ id, name: getNationName(id, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

export function getArt(operator: ArkOperator, key: string): ArkArt | undefined {
  return operator.arts.find((art) => art.k === key);
}

/** Art for the "default art" mode; operators without Elite 2 art keep the base one. */
export function resolveModeArt(operator: ArkOperator, mode: ArtMode): string {
  if (mode === "e2") {
    return operator.arts.find((art) => art.t === "e2")?.k ?? operator.def;
  }
  return operator.def;
}

export function artSrc(key: string): string {
  return `${import.meta.env.BASE_URL}assets/arknights/${key}.webp`;
}
