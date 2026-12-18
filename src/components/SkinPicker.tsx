import { Shirt } from "lucide-react";

import type { Character } from "../types/character";
import { getUiText } from "../i18n/ui";
import { getDisplayName } from "../utils/i18n";
import { prefixedAvatarPath } from "../utils/assets";
import type { LangCode } from "../store/boxStore";
import { ArtPickerPanel } from "./ArtPickerPanel";

interface SkinPickerProps {
  character: Character;
  activeVariant: string;
  showFutureSight: boolean;
  lang: LangCode;
  onSelect: (variantId: string) => void;
  onClose: () => void;
}

export function SkinPicker({
  character,
  activeVariant,
  showFutureSight,
  lang,
  onSelect,
  onClose,
}: SkinPickerProps) {
  const t = getUiText(lang);
  const charName = getDisplayName(character, lang);

  const items = character.skins
    .filter(
      (skin) =>
        showFutureSight || skin.isReleased !== false // 未實裝 skin 只在未來視模式顯示
    )
    .map((skin) => ({
      id: skin.variantId,
      src: prefixedAvatarPath(skin.variantId),
      label: t.skinPickerItem(
        charName,
        skin.skinName ??
          (skin.type === "insight" ? t.skinModeInsight : t.skinModeInitial)
      ),
    }));

  return (
    <ArtPickerPanel
      items={items}
      activeId={activeVariant}
      repositionKey={character.id}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}

/** The trigger button that opens the skin picker */
export function SkinPickerTrigger({
  onClick,
  lang,
}: {
  onClick: () => void;
  lang: LangCode;
}) {
  const t = getUiText(lang);
  return (
    <button
      type="button"
      className="character-action character-action--skin"
      aria-label={t.skinPickerTrigger}
      title={t.skinPickerTrigger}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <Shirt size={14} strokeWidth={2} />
    </button>
  );
}
