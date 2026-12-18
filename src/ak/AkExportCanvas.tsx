import { getUiText } from "../i18n/ui";
import type { LangCode } from "../store/boxStore";
import { artSrc, getOperatorName, resolveModeArt } from "./data";
import { PotentialBadge } from "./AkCard";
import { getArkText } from "./i18n";
import { AK_USER_ID_MAX } from "./store";
import type { ArkOperator, ArtMode } from "./types";

interface AkExportCanvasProps {
  /** operators currently shown (after filters) */
  operators: ArkOperator[];
  owned: Record<string, number>;
  activeArt: Record<string, string>;
  artMode: ArtMode;
  lang: LangCode;
  userId: string;
}

/** Off-screen layer that is rendered to the exported JPG. */
export function AkExportCanvas({
  operators,
  owned,
  activeArt,
  artMode,
  lang,
  userId,
}: AkExportCanvasProps) {
  const t = getUiText(lang);
  const text = getArkText(lang);
  const ownedOperators = operators.filter((operator) => owned[operator.id] !== undefined);
  const maxPotential = ownedOperators.filter((operator) => owned[operator.id] === 6).length;
  const count = ownedOperators.length;
  const columns = count > 60 ? 15 : count > 30 ? 10 : Math.min(count, 5) || 1;
  const gridWidth = columns * 114 + (columns - 1) * 10;

  return (
    <div className="export-canvas ak-export" style={{ width: gridWidth + 100 }}>
      {userId && (
        <div className="export-canvas__user-id">
          {userId.length > AK_USER_ID_MAX ? userId.slice(0, AK_USER_ID_MAX) + "..." : userId}
        </div>
      )}
      <div className="export-canvas__header">
        <div>
          <span className="export-canvas__eyebrow">{text.eyebrow}</span>
          <h2 className="export-canvas__title">{text.title}</h2>
        </div>
        <div className="export-canvas__stats">
          <span>
            {t.owned} {count} / {operators.length}
          </span>
          <span>
            {text.fullPotential} {maxPotential}
          </span>
        </div>
      </div>

      <div className="export-grid" style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {count === 0 ? (
          <div className="export-canvas__empty">
            <p className="export-canvas__empty-text">{t.exportEmptyTitle}</p>
          </div>
        ) : (
          ownedOperators.map((operator) => {
            const artKey = activeArt[operator.id] ?? resolveModeArt(operator, artMode);
            const name = getOperatorName(operator, lang);
            return (
              <div key={operator.id} className="export-card">
                <div className="export-card__image-frame" data-tier={`ak-${operator.rarity}`}>
                  <img className="export-card__image" src={artSrc(artKey)} alt={name} />
                  <PotentialBadge
                    potential={owned[operator.id] ?? 1}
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
