import type { LangCode } from "../store/boxStore";
import type { WwArt } from "./types";
import { pickName } from "./data";

interface WwText {
  title: string;
  eyebrow: string;
  fullSequence: string;
  sequenceLabel: (level: number) => string;
  decreaseSequence: (name: string) => string;
  elementFilterLabel: string;
  weaponFilterLabel: string;
  artFallback: string;
}

export const wwText: Record<LangCode, WwText> = {
  "zh-CN": {
    title: "共鸣者 BOX 一览",
    eyebrow: "WUTHERING WAVES",
    fullSequence: "满链",
    sequenceLabel: (level) => `共鸣链 ${level}`,
    decreaseSequence: (name) => `降低 ${name} 的共鸣链`,
    elementFilterLabel: "属性筛选",
    weaponFilterLabel: "武器筛选",
    artFallback: "立绘",
  },
  "zh-TW": {
    title: "共鳴者 BOX 一覽",
    eyebrow: "WUTHERING WAVES",
    fullSequence: "滿鏈",
    sequenceLabel: (level) => `共鳴鏈 ${level}`,
    decreaseSequence: (name) => `降低 ${name} 的共鳴鏈`,
    elementFilterLabel: "屬性篩選",
    weaponFilterLabel: "武器篩選",
    artFallback: "立繪",
  },
  "en-US": {
    title: "Resonator Box List",
    eyebrow: "WUTHERING WAVES",
    fullSequence: "Max Sequence",
    sequenceLabel: (level) => `Sequence ${level}`,
    decreaseSequence: (name) => `Decrease ${name}'s sequence`,
    elementFilterLabel: "Element filter",
    weaponFilterLabel: "Weapon filter",
    artFallback: "Art",
  },
  "ja-JP": {
    title: "共鳴者 BOX 一覧",
    eyebrow: "WUTHERING WAVES",
    fullSequence: "共鳴チェーンMAX",
    sequenceLabel: (level) => `共鳴チェーン ${level}`,
    decreaseSequence: (name) => `${name} の共鳴チェーンを下げる`,
    elementFilterLabel: "属性フィルター",
    weaponFilterLabel: "武器フィルター",
    artFallback: "イラスト",
  },
  "ko-KR": {
    title: "공명자 BOX 목록",
    eyebrow: "WUTHERING WAVES",
    fullSequence: "공명 체인 최대",
    sequenceLabel: (level) => `공명 체인 ${level}`,
    decreaseSequence: (name) => `${name}의 공명 체인 낮추기`,
    elementFilterLabel: "속성 필터",
    weaponFilterLabel: "무기 필터",
    artFallback: "일러스트",
  },
};

export function getWwText(lang: LangCode): WwText {
  return wwText[lang];
}

/** Label of an art in the picker (Rover: female / male). */
export function getArtLabel(art: WwArt, lang: LangCode): string {
  return (art.n && pickName(art.n, lang)) ?? wwText[lang].artFallback;
}
