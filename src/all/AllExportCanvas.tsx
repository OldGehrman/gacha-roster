import { PotentialBadge } from "../ak/AkCard";
import { artSrc, getOperatorName, resolveModeArt } from "../ak/data";
import { AK_USER_ID_MAX } from "../ak/store";
import type { ArkOperator, ArtMode } from "../ak/types";
import { PortrayBadge } from "../components/PortrayBadge";
import { WW_USER_ID_MAX } from "../ww/store";
import { artSrc as wwArtSrc, getResonatorName } from "../ww/data";
import type { WwResonator } from "../ww/types";
import { SequenceBadge } from "../ww/WwCard";
import { GAMES } from "../games";
import type { GameId } from "../games";
import { getUiText } from "../i18n/ui";
import type { LangCode, SkinMode } from "../store/boxStore";
import { USER_ID_MAX } from "../store/boxStore";
import type { Character, CharacterState } from "../types/character";
import { prefixedAvatarPath } from "../utils/assets";
import { getDisplayName } from "../utils/i18n";
import { resolveModeVariant } from "../utils/skins";

export interface AllExportSnapshot {
  lang: LangCode;
  /** games that go into the picture, chosen in the export dialog */
  games: GameId[];
  r1999: {
    /** characters currently shown (after filters) */
    characters: Character[];
    states: Record<string, CharacterState>;
    activeVariant: Record<string, string>;
    skinMode: SkinMode;
    userId: string;
  };
  arknights: {
    /** operators currently shown (after filters) */
    operators: ArkOperator[];
    owned: Record<string, number>;
    activeArt: Record<string, string>;
    artMode: ArtMode;
    userId: string;
  };
  wuwa: {
    /** resonators currently shown (after filters) */
    resonators: WwResonator[];
    owned: Record<string, number>;
    activeArt: Record<string, string>;
    userId: string;
  };
}

interface ExportItem {
  key: string;
  name: string;
  src: string;
  /** backdrop for transparent art, see styles/tiers.css */
  tier?: string;
  badge: React.ReactNode;
}

interface ExportSection {
  id: GameId;
  title: string;
  userId: string;
  total: number;
  /** square icons instead of tall standing art */
  square?: boolean;
  items: ExportItem[];
}

const clipId = (id: string, max: number) => (id.length > max ? id.slice(0, max) + "..." : id);

function buildSections(snapshot: AllExportSnapshot): Record<GameId, ExportSection> {
  const { lang, r1999, arknights, wuwa } = snapshot;

  const r1999Items = r1999.characters
    .filter((character) => r1999.states[character.id]?.owned)
    .map((character) => {
      const variantId =
        r1999.activeVariant[character.id] ?? resolveModeVariant(character, r1999.skinMode);
      return {
        key: character.id,
        name: getDisplayName(character, lang),
        src: prefixedAvatarPath(variantId),
        badge: (
          <PortrayBadge
            level={r1999.states[character.id]?.portray ?? 0}
            lang={lang}
            position="bottom"
          />
        ),
      };
    });

  const arknightsItems = arknights.operators
    .filter((operator) => arknights.owned[operator.id] !== undefined)
    .map((operator) => {
      const artKey =
        arknights.activeArt[operator.id] ?? resolveModeArt(operator, arknights.artMode);
      return {
        key: operator.id,
        name: getOperatorName(operator, lang),
        src: artSrc(artKey),
        tier: `ak-${operator.rarity}`,
        badge: (
          <PotentialBadge
            potential={arknights.owned[operator.id] ?? 1}
            lang={lang}
            position="bottom"
          />
        ),
      };
    });

  const wuwaItems = wuwa.resonators
    .filter((resonator) => wuwa.owned[resonator.id] !== undefined)
    .map((resonator) => ({
      key: resonator.id,
      name: getResonatorName(resonator, lang),
      src: wwArtSrc(wuwa.activeArt[resonator.id] ?? resonator.def),
      tier: `ww-${resonator.rarity}`,
      badge: (
        <SequenceBadge
          sequence={wuwa.owned[resonator.id] ?? 0}
          lang={lang}
          position="bottom"
        />
      ),
    }));

  return {
    r1999: {
      id: "r1999",
      title: "Reverse: 1999",
      userId: clipId(r1999.userId, USER_ID_MAX),
      total: r1999.characters.length,
      items: r1999Items,
    },
    arknights: {
      id: "arknights",
      title: "Arknights",
      userId: clipId(arknights.userId, AK_USER_ID_MAX),
      total: arknights.operators.length,
      items: arknightsItems,
    },
    wuwa: {
      id: "wuwa",
      title: "Wuthering Waves",
      userId: clipId(wuwa.userId, WW_USER_ID_MAX),
      total: wuwa.resonators.length,
      square: true,
      items: wuwaItems,
    },
  };
}

/** Same column rule as the single-game exports, driven by the biggest section. */
export function exportColumns(largestSection: number): number {
  return largestSection > 60 ? 15 : largestSection > 30 ? 10 : Math.min(largestSection, 5) || 1;
}

/** Off-screen layer rendered to the combined JPG: one section per game, in GAMES order. */
export function AllExportCanvas({ snapshot }: { snapshot: AllExportSnapshot }) {
  const t = getUiText(snapshot.lang);
  const bySection = buildSections(snapshot);
  // only the games picked in the dialog; those with nothing owned (after filters) are left out
  const picked = GAMES.filter((game) => snapshot.games.includes(game.id)).map(
    (game) => bySection[game.id]
  );
  const sections = picked.filter((section) => section.items.length > 0);

  const ownedCount = sections.reduce((sum, section) => sum + section.items.length, 0);
  const shownCount = picked.reduce((sum, section) => sum + section.total, 0);
  const columns = exportColumns(Math.max(0, ...sections.map((section) => section.items.length)));
  const gridWidth = columns * 114 + (columns - 1) * 10;

  return (
    <div className="export-canvas all-export" style={{ width: gridWidth + 100 }}>
      <div className="export-canvas__header">
        <div>
          <span className="export-canvas__eyebrow">
            {picked.map((section) => section.title.toUpperCase()).join(" · ")}
          </span>
          <h2 className="export-canvas__title">{t.appTitle}</h2>
        </div>
        <div className="export-canvas__stats">
          <span>
            {t.owned} {ownedCount} / {shownCount}
          </span>
        </div>
      </div>

      {sections.length === 0 ? (
        <div className="export-canvas__empty">
          <p className="export-canvas__empty-text">{t.exportEmptyTitle}</p>
        </div>
      ) : (
        sections.map((section) => (
          <section key={section.id} className="all-export__section">
            <div className="all-export__header">
              <h3 className="all-export__title">{section.title}</h3>
              {section.userId && <span className="all-export__user-id">{section.userId}</span>}
              <span className="all-export__count">
                {section.items.length} / {section.total}
              </span>
            </div>
            <div
              className={`export-grid all-export__grid${section.square ? " all-export__grid--square" : ""}`}
              style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}
            >
              {section.items.map((item) => (
                <div key={item.key} className="export-card">
                  <div className="export-card__image-frame" data-tier={item.tier}>
                    <img className="export-card__image" src={item.src} alt={item.name} />
                    {item.badge}
                  </div>
                  <div className="export-card__name">{item.name}</div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
