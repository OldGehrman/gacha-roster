import { memo, useState } from "react";
import { Minus } from "lucide-react";

import { ArtPickerPanel } from "../components/ArtPickerPanel";
import { SkinPickerTrigger } from "../components/SkinPicker";
import { getUiText } from "../i18n/ui";
import type { LangCode } from "../store/boxStore";
import { artSrc, getResonatorName } from "./data";
import { getArtLabel, getWwText } from "./i18n";
import type { WwResonator } from "./types";

const SEGMENTS = 6;

/** Six film-sprocket pips, one per resonance chain node: sequence 0 shows none. */
export function SequenceBadge({
  sequence,
  lang,
  position = "default",
}: {
  sequence: number;
  lang: LangCode;
  position?: "default" | "bottom";
}) {
  if (sequence <= 0) return null;

  return (
    <span
      className={`portray-badge portray-badge--six portray-badge--${position}`}
      role="img"
      aria-label={getWwText(lang).sequenceLabel(sequence)}
    >
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <span key={i} className="portray-badge__segment" data-filled={i < sequence} />
      ))}
    </span>
  );
}

function WwImage({
  resonator,
  artKey,
  lang,
}: {
  resonator: WwResonator;
  artKey: string;
  lang: LangCode;
}) {
  const [hasError, setHasError] = useState(false);
  const t = getUiText(lang);
  const name = getResonatorName(resonator, lang);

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

interface WwCardProps {
  resonator: WwResonator;
  /** undefined = not owned */
  sequence: number | undefined;
  artKey: string;
  lang: LangCode;
  onActivate: (id: string) => void;
  onDecrease: (id: string) => void;
  onArtSelect: (id: string, artKey: string) => void;
}

export const WwCard = memo(function WwCard({
  resonator,
  sequence,
  artKey,
  lang,
  onActivate,
  onDecrease,
  onArtSelect,
}: WwCardProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const name = getResonatorName(resonator, lang);
  const owned = sequence !== undefined;
  const text = getWwText(lang);

  const pickerItems = resonator.arts.map((art) => ({
    id: art.k,
    src: artSrc(art.k),
    label: `${name} — ${getArtLabel(art, lang)}`,
  }));

  return (
    <article
      className="character-card"
      data-owned={owned}
      data-portray={owned ? sequence : 0}
    >
      <button
        type="button"
        className="character-card__main"
        onClick={() => onActivate(resonator.id)}
      >
        <span className="character-card__image-area">
          <span className="character-card__image-frame" data-tier={`ww-${resonator.rarity}`}>
            <WwImage key={artKey} resonator={resonator} artKey={artKey} lang={lang} />
          </span>
          {owned && <SequenceBadge sequence={sequence} lang={lang} />}
        </span>
        <span className="character-card__name">{name}</span>
      </button>

      {owned && (
        <>
          <button
            type="button"
            className="character-action character-action--decrease"
            aria-label={text.decreaseSequence(name)}
            title={text.decreaseSequence(name)}
            onClick={(event) => {
              event.stopPropagation();
              onDecrease(resonator.id);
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
              repositionKey={resonator.id}
              onSelect={(key) => onArtSelect(resonator.id, key)}
              onClose={() => setPickerOpen(false)}
            />
          )}
        </>
      )}
    </article>
  );
});
