import type { LangCode } from "../store/boxStore";
import type { ArkClass, ArkArt } from "./types";

interface ArkText {
  title: string;
  eyebrow: string;
  fullPotential: string;
  potentialLabel: (level: number) => string;
  decreasePotential: (name: string) => string;
  classFilterLabel: string;
  factionFilterLabel: string;
  factionAll: string;
  artModeLabel: string;
  artBase: string;
  artE2: string;
  artE1: string;
  artForm: string;
  artSkinFallback: string;
  classes: Record<ArkClass, string>;
}

export const arkText: Record<LangCode, ArkText> = {
  "zh-CN": {
    title: "干员 BOX 一览",
    eyebrow: "ARKNIGHTS",
    fullPotential: "满潜",
    potentialLabel: (level) => `潜能 ${level}`,
    decreasePotential: (name) => `降低 ${name} 的潜能`,
    classFilterLabel: "职业筛选",
    factionFilterLabel: "阵营筛选",
    factionAll: "全部阵营",
    artModeLabel: "预设立绘",
    artBase: "初始",
    artE2: "精二",
    artE1: "精一",
    artForm: "形态",
    artSkinFallback: "服装",
    classes: {
      PIONEER: "先锋",
      WARRIOR: "近卫",
      TANK: "重装",
      SNIPER: "狙击",
      CASTER: "术师",
      MEDIC: "医疗",
      SUPPORT: "辅助",
      SPECIAL: "特种",
    },
  },
  "zh-TW": {
    title: "幹員 BOX 一覽",
    eyebrow: "ARKNIGHTS",
    fullPotential: "滿潛",
    potentialLabel: (level) => `潛能 ${level}`,
    decreasePotential: (name) => `降低 ${name} 的潛能`,
    classFilterLabel: "職業篩選",
    factionFilterLabel: "陣營篩選",
    factionAll: "全部陣營",
    artModeLabel: "預設立繪",
    artBase: "初始",
    artE2: "精二",
    artE1: "精一",
    artForm: "形態",
    artSkinFallback: "服裝",
    classes: {
      PIONEER: "先鋒",
      WARRIOR: "近衛",
      TANK: "重裝",
      SNIPER: "狙擊",
      CASTER: "術師",
      MEDIC: "醫療",
      SUPPORT: "輔助",
      SPECIAL: "特種",
    },
  },
  "en-US": {
    title: "Operator Box List",
    eyebrow: "ARKNIGHTS",
    fullPotential: "Max Potential",
    potentialLabel: (level) => `Potential ${level}`,
    decreasePotential: (name) => `Decrease ${name}'s potential`,
    classFilterLabel: "Class filter",
    factionFilterLabel: "Faction filter",
    factionAll: "All factions",
    artModeLabel: "Default Art",
    artBase: "Base",
    artE2: "Elite 2",
    artE1: "Elite 1",
    artForm: "Form",
    artSkinFallback: "Outfit",
    classes: {
      PIONEER: "Vanguard",
      WARRIOR: "Guard",
      TANK: "Defender",
      SNIPER: "Sniper",
      CASTER: "Caster",
      MEDIC: "Medic",
      SUPPORT: "Supporter",
      SPECIAL: "Specialist",
    },
  },
  "ja-JP": {
    title: "オペレーター BOX 一覧",
    eyebrow: "ARKNIGHTS",
    fullPotential: "潜在MAX",
    potentialLabel: (level) => `潜在 ${level}`,
    decreasePotential: (name) => `${name} の潜在を下げる`,
    classFilterLabel: "職業フィルター",
    factionFilterLabel: "勢力フィルター",
    factionAll: "すべての勢力",
    artModeLabel: "デフォルト立ち絵",
    artBase: "初期",
    artE2: "昇進2",
    artE1: "昇進1",
    artForm: "形態",
    artSkinFallback: "衣装",
    classes: {
      PIONEER: "先鋒",
      WARRIOR: "前衛",
      TANK: "重装",
      SNIPER: "狙撃",
      CASTER: "術師",
      MEDIC: "医療",
      SUPPORT: "補助",
      SPECIAL: "特殊",
    },
  },
  "ko-KR": {
    title: "오퍼레이터 BOX 목록",
    eyebrow: "ARKNIGHTS",
    fullPotential: "잠재 최대",
    potentialLabel: (level) => `잠재 ${level}`,
    decreasePotential: (name) => `${name}의 잠재 낮추기`,
    classFilterLabel: "직군 필터",
    factionFilterLabel: "세력 필터",
    factionAll: "모든 세력",
    artModeLabel: "기본 일러스트",
    artBase: "기본",
    artE2: "정예 2",
    artE1: "정예 1",
    artForm: "형태",
    artSkinFallback: "의상",
    classes: {
      PIONEER: "뱅가드",
      WARRIOR: "가드",
      TANK: "디펜더",
      SNIPER: "스나이퍼",
      CASTER: "캐스터",
      MEDIC: "메딕",
      SUPPORT: "서포터",
      SPECIAL: "스페셜리스트",
    },
  },
};

export function getArkText(lang: LangCode): ArkText {
  return arkText[lang];
}

/** Human label for an art in the picker (skin name, or the kind of art). */
export function getArtLabel(art: ArkArt, lang: LangCode): string {
  const t = arkText[lang];
  switch (art.t) {
    case "base":
      return t.artBase;
    case "e1":
      return t.artE1;
    case "e2":
      return t.artE2;
    case "form":
      return t.artForm;
    default: {
      const names = art.n;
      if (!names) return t.artSkinFallback;
      return (
        names[lang] ??
        (lang === "zh-TW" ? names["zh-CN"] : undefined) ??
        names["en-US"] ??
        names["zh-CN"] ??
        t.artSkinFallback
      );
    }
  }
}
