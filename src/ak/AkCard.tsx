import { memo, useState } from "react";
import { Minus } from "lucide-react";

import { ArtPickerPanel } from "../components/ArtPickerPanel";
import { SkinPickerTrigger } from "../components/SkinPicker";
import { getUiText } from "../i18n/ui";
import type { LangCode } from "../store/boxStore";
import { artSrc, getOperatorName } from "./data";
import { getArkText, getArtLabel } from "./i18n";
import type { ArkOperator } from "./types";

/** Five film-sprocket pips: potential 1 shows none, potential 6 shows all five. */
export function PotentialBadge({
  potential,
  lang,
  position = "default",
}: {
  potential: number;
  lang: LangCode;
  position?: "default" | "bottom";
}) {
  if (potential <= 1) return null;
  const filled = potential - 1;

  return (
    <span
      className={`portray-badge portray-badge--${position}`}
      role="img"
      aria-label={getArkText(lang).potentialLabel(potential)}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="portray-badge__segment" data-filled={i < filled} />
      ))}
    </span>
  );
}

function AkImage({
  operator,
  artKey,
  lang,
}: {
  operator: ArkOperator;
  artKey: string;
  lang: LangCode;
}) {
  const [hasError, setHasError] = useState(false);
  const t = getUiText(lang);
  const name = getOperatorName(operator, lang);

  if (hasError) {
    return (
      <div
        className="character-card__image character-card__image--error"
        role="img"
        aria-label={t.imageErrorLabel(name)}
      >
        {t.imageError}
      </div>
    );
  }

  return (
    <img
      className="character-card__image"
      src={artSrc(artKey)}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setHasError(true)}
    />
  );
}

interface AkCardProps {
  operator: ArkOperator;
  /** undefined = not owned */
  potential: number | undefined;
  artKey: string;
  lang: LangCode;
  showFutureSight: boolean;
  onActivate: (id: string) => void;
  onDecrease: (id: string) => void;
  onArtSelect: (id: string, artKey: string) => void;
}

export const AkCard = memo(function AkCard({
  operator,
  potential,
  artKey,
  lang,
  showFutureSight,
  onActivate,
  onDecrease,
  onArtSelect,
}: AkCardProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const name = getOperatorName(operator, lang);
  const owned = potential !== undefined;
  const text = getArkText(lang);

  const pickerItems = operator.arts
    .filter((art) => showFutureSight || art.r !== false)
    .map((art) => ({
      id: art.k,
      src: artSrc(art.k),
      label: `${name} — ${getArtLabel(art, lang)}`,
    }));

  return (
    <article
      className="character-card"
      data-owned={owned}
      data-portray={owned ? potential - 1 : 0}
    >
      <button
        type="button"
        className="character-card__main"
        onClick={() => onActivate(operator.id)}
      >
        <span className="character-card__image-area">
          <span className="character-card__image-frame" data-tier={`ak-${operator.rarity}`}>
            <AkImage key={artKey} operator={operator} artKey={artKey} lang={lang} />
          </span>
          {owned && <PotentialBadge potential={potential} lang={lang} />}
        </span>
        <span className="character-card__name">{name}</span>
      </button>

      {owned && (
        <>
          <button
            type="button"
            className="character-action character-action--decrease"
            aria-label={text.decreasePotential(name)}
            title={text.decreasePotential(name)}
            onClick={(event) => {
              event.stopPropagation();
              onDecrease(operator.id);
            }}
          >
            <Minus size={14} strokeWidth={2} />
          </button>
          {pickerItems.length > 1 && (
            <SkinPickerTrigger onClick={() => setPickerOpen(true)} lang={lang} />
          )}
          {pickerOpen && (
            <ArtPickerPanel
              items={pickerItems}
              activeId={artKey}
              repositionKey={operator.id}
              onSelect={(key) => onArtSelect(operator.id, key)}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </>
      )}
    </article>
  );
});
