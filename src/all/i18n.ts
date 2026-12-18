import type { LangCode } from "../store/boxStore";

/** Label of the "All" tab and the heading of the combined page. */
export const allLabel: Record<LangCode, string> = {
  "zh-CN": "全部",
  "zh-TW": "全部",
  "en-US": "All",
  "ja-JP": "すべて",
  "ko-KR": "전체",
};

interface ExportPickText {
  title: string;
  message: string;
  ownedCount: (count: number) => string;
  nothingOwned: string;
}

/** Texts of the dialog that asks which games go into the exported image. */
export const exportPickText: Record<LangCode, ExportPickText> = {
  "zh-CN": {
    title: "选择要输出的游戏",
    message: "勾选要出现在图片中的游戏（依目前的筛选结果）。",
    ownedCount: (count) => `已持有 ${count}`,
    nothingOwned: "尚无持有",
  },
  "zh-TW": {
    title: "選擇要輸出的遊戲",
    message: "勾選要出現在圖片中的遊戲（依目前的篩選結果）。",
    ownedCount: (count) => `已持有 ${count}`,
    nothingOwned: "尚無持有",
  },
  "en-US": {
    title: "Choose games to export",
    message: "Tick the games that go into the image (following the current filters).",
    ownedCount: (count) => `${count} owned`,
    nothingOwned: "nothing owned",
  },
  "ja-JP": {
    title: "出力するゲームを選択",
    message: "画像に含めるゲームを選んでください（現在のフィルター結果）。",
    ownedCount: (count) => `所持 ${count}`,
    nothingOwned: "所持なし",
  },
  "ko-KR": {
    title: "출력할 게임 선택",
    message: "이미지에 포함할 게임을 선택하세요 (현재 필터 기준).",
    ownedCount: (count) => `보유 ${count}`,
    nothingOwned: "보유 없음",
  },
};
