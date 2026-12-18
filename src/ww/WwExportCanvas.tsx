import { getUiText } from "../i18n/ui";
import type { LangCode } from "../store/boxStore";
import { artSrc, getResonatorName } from "./data";
import { SequenceBadge } from "./WwCard";
import { getWwText } from "./i18n";
import { WW_USER_ID_MAX } from "./store";
import type { WwResonator } from "./types";

interface WwExportCanvasProps {
  /** resonators currently shown (after filters) */
  resonators: WwResonator[];
  owned: Record<string, number>;
  activeArt: Record<string, string>;
  lang: LangCode;
  userId: string;
}

/** Off-screen layer that is rendered to the exported JPG. */
export function WwExportCanvas({
  resonators,
  owned,
  activeArt,
  lang,
  userId,
}: WwExportCanvasProps) {
  const t = getUiText(lang);
  const text = getWwText(lang);
  const ownedResonators = resonators.filter((resonator) => owned[resonator.id] !== undefined);
  const maxSequence = ownedResonators.filter((resonator) => owned[resonator.id] === 6).length;
  const count = ownedResonators.length;
  const columns = count > 60 ? 15 : count > 30 ? 10 : Math.min(count, 5) || 1;
  const gridWidth = columns * 114 + (columns - 1) * 10;

  return (
    <div className="export-canvas ww-export" style={{ width: gridWidth + 100 }}>
      {userId && (
        <div className="export-canvas__user-id">
          {userId.length > WW_USER_ID_MAX ? userId.slice(0, WW_USER_ID_MAX) + "..." : userId}
        </div>
      )}
      <div className="export-canvas__header">
        <div>
          <span className="export-canvas__eyebrow">{text.eyebrow}</span>
          <h2 className="export-canvas__title">{text.title}</h2>
        </div>
        <div className="export-canvas__stats">
          <span>
            {t.owned} {count} / {resonators.length}
          </span>
          <span>
            {text.fullSequence} {maxSequence}
          </span>
        </div>
      </div>

      <div className="export-grid" style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {count === 0 ? (
          <div className="export-canvas__empty">
            <p className="export-canvas__empty-text">{t.exportEmptyTitle}</p>
          </div>
        ) : (
          ownedResonators.map((resonator) => {
            const artKey = activeArt[resonator.id] ?? resonator.def;
            const name = getResonatorName(resonator, lang);
            return (
              <div key={resonator.id} className="export-card">
                <div className="export-card__image-frame" data-tier={`ww-${resonator.rarity}`}>
                  <img className="export-card__image" src={artSrc(artKey)} alt={name} />
                  <SequenceBadge
                    sequence={owned[resonator.id] ?? 0}
                    lang={lang}
                    position="bottom"
                  />
                </div>
                <div className="export-card__name">{name}</div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
