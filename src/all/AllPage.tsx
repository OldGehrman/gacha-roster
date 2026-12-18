import { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, ImageDown, Search, UserCheck, UserX, Users } from "lucide-react";

import { AkCard } from "../ak/AkCard";
import { getAllOperatorNames, operators, resolveModeArt } from "../ak/data";
import { useArkStore } from "../ak/store";
import { CharacterCard } from "../components/CharacterCard";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { LangSwitcher } from "../components/LangSwitcher";
import { characters } from "../data/characters";
import { useExportJob } from "../hooks/useExportJob";
import { GAMES } from "../games";
import type { GameId } from "../games";
import { getUiText } from "../i18n/ui";
import { useBoxStore } from "../store/boxStore";
import type { FilterMode } from "../store/boxStore";
import { getAllNames } from "../utils/i18n";
import { getAllResonatorNames, resonators } from "../ww/data";
import { useWwStore } from "../ww/store";
import { WwCard } from "../ww/WwCard";
import { resolveModeVariant } from "../utils/skins";
import { STORAGE_ERROR_EVENT, consumeStorageError } from "../utils/storage";
import type { CharacterState } from "../types/character";
import { useAllFilters } from "./allStore";
import { AllExportCanvas } from "./AllExportCanvas";
import { ExportGamesDialog } from "./ExportGamesDialog";
import { loadExportGames, saveExportGames } from "./exportSelection";
import type { AllExportSnapshot } from "./AllExportCanvas";
import { matchesAllFilters } from "./filter";
import "../styles/character-card.css";
import "../styles/app-header.css";
import "../styles/control-bar.css";
import "../styles/export-canvas.css";
import "../ak/ak.css";
import "../ww/ww.css";
import "./all.css";

const EMPTY_STATE: CharacterState = { owned: false, portray: 0 };
const RARITIES = [6, 5, 4, 3, 2, 1];

interface SectionProps {
  title: string;
  owned: number;
  total: number;
  children: React.ReactNode;
}

function Section({ title, owned, total, children }: SectionProps) {
  return (
    <section className="all-section" aria-label={title}>
      <div className="all-section__header">
        <h2>{title}</h2>
        <span className="all-section__count">
          {owned} / {total}
        </span>
      </div>
      {children}
    </section>
  );
}

export default function AllPage() {
  const lang = useBoxStore((s) => s.displayLang);
  const setDisplayLang = useBoxStore((s) => s.setDisplayLang);
  const t = getUiText(lang);

  // Reverse: 1999
  const rStates = useBoxStore((s) => s.characters);
  const rVariant = useBoxStore((s) => s.activeVariant);
  const rSkinMode = useBoxStore((s) => s.defaultSkinMode);
  const rFuture = useBoxStore((s) => s.showFutureSight);
  const rActivate = useBoxStore((s) => s.activateCharacter);
  const rDecrease = useBoxStore((s) => s.decreasePortray);
  const rSetVariant = useBoxStore((s) => s.setActiveVariant);
  const rSetFuture = useBoxStore((s) => s.setShowFutureSight);
  const rUserId = useBoxStore((s) => s.userId);

  // Arknights
  const aOwned = useArkStore((s) => s.owned);
  const aArt = useArkStore((s) => s.activeArt);
  const aArtMode = useArkStore((s) => s.artMode);
  const aFuture = useArkStore((s) => s.showFutureSight);
  const aActivate = useArkStore((s) => s.activate);
  const aDecrease = useArkStore((s) => s.decrease);
  const aSetArt = useArkStore((s) => s.setActiveArt);
  const aSetFuture = useArkStore((s) => s.setShowFutureSight);
  const aUserId = useArkStore((s) => s.userId);

  // Wuthering Waves
  const wOwned = useWwStore((s) => s.owned);
  const wArt = useWwStore((s) => s.activeArt);
  const wActivate = useWwStore((s) => s.activate);
  const wDecrease = useWwStore((s) => s.decrease);
  const wSetArt = useWwStore((s) => s.setActiveArt);
  const wUserId = useWwStore((s) => s.userId);

  const search = useAllFilters((s) => s.search);
  const filterMode = useAllFilters((s) => s.filterMode);
  const rarityFilter = useAllFilters((s) => s.rarityFilter);
  const setSearch = useAllFilters((s) => s.setSearch);
  const setFilterMode = useAllFilters((s) => s.setFilterMode);
  const setRarityFilter = useAllFilters((s) => s.setRarityFilter);

  const [showFutureSightConfirm, setShowFutureSightConfirm] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [showExportPicker, setShowExportPicker] = useState(false);
  const [exportGames, setExportGames] = useState<GameId[]>(loadExportGames);

  useEffect(() => {
    if (consumeStorageError()) setStorageError(true);
    const onStorageError = () => setStorageError(true);
    window.addEventListener(STORAGE_ERROR_EVENT, onStorageError);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onStorageError);
  }, []);

  useEffect(() => {
    document.title = `${t.appTitle} — ${GAMES.map((game) => game.name).join(" · ")}`;
  }, [t.appTitle]);

  // Future Sight is one switch for the page; it is on while either game has it on.
  const futureSight = rFuture || aFuture;

  const filters = useMemo(
    () => ({ search, filterMode, rarityFilter }),
    [search, filterMode, rarityFilter]
  );

  const visibleCharacters = useMemo(
    () =>
      characters.filter(
        (c) =>
          (rFuture || c.isReleased) &&
          matchesAllFilters(filters, {
            owned: Boolean(rStates[c.id]?.owned),
            names: getAllNames(c),
            rarity: c.rarity,
          })
      ),
    [rStates, rFuture, filters]
  );

  const visibleOperators = useMemo(
    () =>
      operators.filter(
        (operator) =>
          (aFuture || operator.released) &&
          matchesAllFilters(filters, {
            owned: aOwned[operator.id] !== undefined,
            names: getAllOperatorNames(operator),
            rarity: operator.rarity,
          })
      ),
    [aOwned, aFuture, filters]
  );

  const visibleResonators = useMemo(
    () =>
      resonators.filter((resonator) =>
        matchesAllFilters(filters, {
          owned: wOwned[resonator.id] !== undefined,
          names: getAllResonatorNames(resonator),
          rarity: resonator.rarity,
        })
      ),
    [wOwned, filters]
  );

  const rOwnedCount = visibleCharacters.filter((c) => rStates[c.id]?.owned).length;
  const aOwnedCount = visibleOperators.filter((o) => aOwned[o.id] !== undefined).length;
  const wOwnedCount = visibleResonators.filter((r) => wOwned[r.id] !== undefined).length;

  const exportOptions = GAMES.map((game) => ({
    id: game.id,
    name: game.name,
    count: { r1999: rOwnedCount, arknights: aOwnedCount, wuwa: wOwnedCount }[game.id],
  }));

  const {
    status: exportStatus,
    progress: exportProgress,
    snapshot: exportSnapshot,
    start: startExport,
    targetRef: exportLayerRef,
  } = useExportJob<AllExportSnapshot>("character-box");

  // The picture follows the filters on screen, like the exports of each game.
  const toggleExportGame = (id: GameId) =>
    setExportGames((current) =>
      current.includes(id) ? current.filter((game) => game !== id) : [...current, id]
    );

  const handleExport = () => {
    saveExportGames(exportGames);
    startExport({
      lang,
      games: exportGames,
      r1999: {
        characters: visibleCharacters,
        states: { ...rStates },
        activeVariant: { ...rVariant },
        skinMode: rSkinMode,
        userId: rUserId,
      },
      arknights: {
        operators: visibleOperators,
        owned: { ...aOwned },
        activeArt: { ...aArt },
        artMode: aArtMode,
        userId: aUserId,
      },
      wuwa: {
        resonators: visibleResonators,
        owned: { ...wOwned },
        activeArt: { ...wArt },
        userId: wUserId,
      },
    });
  };

  const sections: Record<GameId, React.ReactNode> = {
    wuwa: (
      <Section
        title="Wuthering Waves"
        owned={wOwnedCount}
        total={visibleResonators.length}
      >
        {visibleResonators.length === 0 ? (
          <EmptyState lang={lang} />
        ) : (
          <div className="character-grid ww-page">
            {visibleResonators.map((resonator) => (
              <WwCard
                key={resonator.id}
                resonator={resonator}
                sequence={wOwned[resonator.id]}
                artKey={wArt[resonator.id] ?? resonator.def}
                lang={lang}
                onActivate={wActivate}
                onDecrease={wDecrease}
                onArtSelect={wSetArt}
              />
            ))}
          </div>
        )}
      </Section>
    ),
    r1999: (
      <Section
        title="Reverse: 1999"
        owned={rOwnedCount}
        total={visibleCharacters.length}
      >
        {visibleCharacters.length === 0 ? (
          <EmptyState lang={lang} />
        ) : (
          <div className="character-grid">
            {visibleCharacters.map((character) => (
              <CharacterCard
                key={character.id}
                character={character}
                state={rStates[character.id] ?? EMPTY_STATE}
                lang={lang}
                activeVariant={
                  rVariant[character.id] ?? resolveModeVariant(character, rSkinMode)
                }
                showFutureSight={rFuture}
                onActivate={rActivate}
                onDecrease={rDecrease}
                onSkinSelect={rSetVariant}
              />
            ))}
          </div>
        )}
      </Section>
    ),
    arknights: (
      <Section title="Arknights" owned={aOwnedCount} total={visibleOperators.length}>
        {visibleOperators.length === 0 ? (
          <EmptyState lang={lang} />
        ) : (
          <div className="character-grid ak-page">
            {visibleOperators.map((operator) => (
              <AkCard
                key={operator.id}
                operator={operator}
                potential={aOwned[operator.id]}
                artKey={aArt[operator.id] ?? resolveModeArt(operator, aArtMode)}
                lang={lang}
                showFutureSight={aFuture}
                onActivate={aActivate}
                onDecrease={aDecrease}
                onArtSelect={aSetArt}
              />
            ))}
          </div>
        )}
      </Section>
    ),
  };

  const ownership = [
    { mode: "all" as FilterMode, label: t.filterAll, icon: Users },
    { mode: "owned" as FilterMode, label: t.filterOwned, icon: UserCheck },
    { mode: "unowned" as FilterMode, label: t.filterUnowned, icon: UserX },
  ];

  const totalOwned = rOwnedCount + aOwnedCount + wOwnedCount;
  const totalShown =
    visibleCharacters.length + visibleOperators.length + visibleResonators.length;

  return (
    <main className="box-page all-page">
      <div className="page-topbar">
        <LangSwitcher value={lang} onChange={setDisplayLang} />
        <button
          type="button"
          className="button-future-sight"
          aria-label={t.futureSightLabel}
          title={futureSight ? t.futureSightOn : t.futureSightOff}
          onClick={() => {
            if (futureSight) {
              rSetFuture(false);
              aSetFuture(false);
            } else {
              setShowFutureSightConfirm(true);
            }
          }}
        >
          {futureSight ? <Eye size={15} /> : <EyeOff size={15} />}
          <span>{t.futureSightLabel}</span>
        </button>
        <div className="page-topbar__right" />
      </div>

      {storageError && (
        <div className="page-storage-warning" role="alert">
          {t.storageError}
        </div>
      )}

      <header className="app-header">
        <div className="app-header__title">
          <span className="app-header__eyebrow">
            {GAMES.map((game) => game.name.toUpperCase()).join(" · ")}
          </span>
          <h1>{t.appTitle}</h1>
        </div>
        <div className="app-header__summary" aria-live="polite">
          <div className="app-header__summary-item">
            <span className="app-header__summary-label">{t.owned}</span>
            <span className="app-header__summary-value">
              {totalOwned} / {totalShown}
            </span>
          </div>
        </div>
      </header>

      <div className="control-bar">
        <div className="search-field">
          <Search size={15} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchLabel}
          />
        </div>

        <div className="segmented-control" role="group" aria-label={t.filterLabel}>
          {ownership.map(({ mode, label, icon: Icon }) => (
            <button
              key={mode}
              type="button"
              data-active={filterMode === mode}
              aria-pressed={filterMode === mode}
              onClick={() => setFilterMode(mode)}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        <div className="control-bar__spacer" />

        <div className="segmented-control" role="group" aria-label={t.rarityFilterLabel}>
          {RARITIES.map((rarity) => {
            const active = rarityFilter.includes(rarity);
            return (
              <button
                key={rarity}
                type="button"
                data-active={active}
                aria-pressed={active}
                onClick={() =>
                  setRarityFilter(
                    active
                      ? rarityFilter.filter((r) => r !== rarity)
                      : [...rarityFilter, rarity]
                  )
                }
              >
                ★{rarity}
              </button>
            );
          })}
        </div>

        <div className="control-bar__export">
          <div className="control-bar__export-buttons">
            <button
              type="button"
              className="button button--primary"
              onClick={() => setShowExportPicker(true)}
              disabled={exportStatus === "exporting"}
              title={t.exportHint}
            >
              <ImageDown size={15} />
              {exportStatus === "exporting" && exportProgress
                ? `${t.exporting} (${exportProgress.loaded}/${exportProgress.total})`
                : exportStatus === "exporting"
                  ? t.exporting
                  : t.export}
            </button>
          </div>
          {exportStatus === "error" && (
            <span className="control-bar__export-error" role="alert">
              {t.exportError}
            </span>
          )}
        </div>
      </div>

      {GAMES.map((game) => (
        <div key={game.id}>{sections[game.id]}</div>
      ))}

      <footer className="page-footer page-credits">
        <p>
          Fan-made tool, not affiliated with Bluepoch, Hypergryph or Kuro Games. Reverse: 1999
          characters and art © Bluepoch Co., Ltd. Arknights characters and art © Hypergryph.
          Wuthering Waves characters and art © Kuro Games. Share links are in each game&apos;s
          own tab.
        </p>
      </footer>

      {exportSnapshot && (
        <div className="export-layer" ref={exportLayerRef} aria-hidden="true">
          <AllExportCanvas snapshot={exportSnapshot} />
        </div>
      )}

      <ExportGamesDialog
        open={showExportPicker}
        lang={lang}
        games={exportOptions}
        picked={exportGames}
        onToggle={toggleExportGame}
        onConfirm={handleExport}
        onClose={() => setShowExportPicker(false)}
      />

      <ConfirmDialog
        open={showFutureSightConfirm}
        title={t.spoilerLabel}
        message={t.futureSightWarning}
        confirmLabel={t.futureSightConfirm}
        cancelLabel={t.futureSightCancel}
        onConfirm={() => {
          rSetFuture(true);
          aSetFuture(true);
          setShowFutureSightConfirm(false);
        }}
        onClose={() => setShowFutureSightConfirm(false)}
      />
    </main>
  );
}
