import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, RotateCcw } from "lucide-react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { LangSwitcher } from "../components/LangSwitcher";
import { ShareUrlDialog } from "../components/ShareUrlDialog";
import { useExportJob } from "../hooks/useExportJob";
import { getUiText } from "../i18n/ui";
import { useBoxStore } from "../store/boxStore";
import { STORAGE_ERROR_EVENT, consumeStorageError } from "../utils/storage";
import { AkCard } from "./AkCard";
import { AkControlBar } from "./AkControlBar";
import { AkExportCanvas } from "./AkExportCanvas";
import { getAllOperatorNames, operators, resolveModeArt } from "./data";
import { getArkText } from "./i18n";
import { AK_HASH_PREFIX } from "./hash";
import { decodeArkShare, encodeArkShare } from "./share";
import { useArkStore } from "./store";
import type { ArkBox } from "./store";
import "../styles/character-card.css";
import "../styles/app-header.css";
import "../styles/control-bar.css";
import "../styles/export-canvas.css";
import "./ak.css";

/** Works for sync storage now and async hydration later. */
function onHydrated(callback: () => void): () => void {
  if (useArkStore.persist.hasHydrated()) {
    callback();
    return () => {};
  }
  return useArkStore.persist.onFinishHydration(callback);
}

function clearShareHash(): void {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}

export default function ArknightsPage() {
  const lang = useBoxStore((s) => s.displayLang);
  const setDisplayLang = useBoxStore((s) => s.setDisplayLang);

  const owned = useArkStore((s) => s.owned);
  const activeArt = useArkStore((s) => s.activeArt);
  const artMode = useArkStore((s) => s.artMode);
  const showFutureSight = useArkStore((s) => s.showFutureSight);
  const userId = useArkStore((s) => s.userId);
  const filterMode = useArkStore((s) => s.filterMode);
  const search = useArkStore((s) => s.search);
  const rarityFilter = useArkStore((s) => s.rarityFilter);
  const classFilter = useArkStore((s) => s.classFilter);
  const nationFilter = useArkStore((s) => s.nationFilter);
  const activate = useArkStore((s) => s.activate);
  const decrease = useArkStore((s) => s.decrease);
  const resetAll = useArkStore((s) => s.resetAll);
  const setArtMode = useArkStore((s) => s.setArtMode);
  const setActiveArt = useArkStore((s) => s.setActiveArt);
  const setShowFutureSight = useArkStore((s) => s.setShowFutureSight);
  const setUserId = useArkStore((s) => s.setUserId);
  const setFilterMode = useArkStore((s) => s.setFilterMode);
  const setSearch = useArkStore((s) => s.setSearch);
  const setRarityFilter = useArkStore((s) => s.setRarityFilter);
  const setClassFilter = useArkStore((s) => s.setClassFilter);
  const setNationFilter = useArkStore((s) => s.setNationFilter);
  const importBox = useArkStore((s) => s.importBox);

  const t = getUiText(lang);
  const text = getArkText(lang);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showFutureSightConfirm, setShowFutureSightConfirm] = useState(false);
  const [pendingImport, setPendingImport] = useState<ArkBox | null>(null);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [shareDialogUrl, setShareDialogUrl] = useState<string | null>(null);
  const shareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    if (consumeStorageError()) setStorageError(true);
    const onStorageError = () => setStorageError(true);
    window.addEventListener(STORAGE_ERROR_EVENT, onStorageError);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onStorageError);
  }, []);

  useEffect(() => {
    document.title = `${text.title} — Arknights`;
  }, [text.title]);

  useEffect(() => () => {
    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
  }, []);

  // Share link (#ak=<token>): on first load and when the hash changes.
  useEffect(() => {
    let hydrated = false;
    const handleHash = () => {
      if (!hydrated || !window.location.hash.startsWith(AK_HASH_PREFIX)) return;
      const box = decodeArkShare(window.location.hash.slice(AK_HASH_PREFIX.length));
      if (!box) {
        clearShareHash(); // broken token: drop it silently
        return;
      }
      setPendingImport(box);
    };

    const unsubscribe = onHydrated(() => {
      hydrated = true;
      handleHash();
    });
    window.addEventListener("hashchange", handleHash);
    return () => {
      unsubscribe();
      window.removeEventListener("hashchange", handleHash);
    };
  }, []);

  const visibleOperators = useMemo(() => {
    const query = search.trim().toLowerCase();
    return operators.filter((operator) => {
      if (!showFutureSight && !operator.released) return false;
      const isOwned = owned[operator.id] !== undefined;
      if (filterMode === "owned" && !isOwned) return false;
      if (filterMode === "unowned" && isOwned) return false;
      if (
        query &&
        !getAllOperatorNames(operator).some((name) => name.toLowerCase().includes(query))
      ) {
        return false;
      }
      if (rarityFilter.length > 0 && !rarityFilter.includes(operator.rarity)) return false;
      if (classFilter.length > 0 && !classFilter.includes(operator.cls)) return false;
      if (nationFilter && operator.nation !== nationFilter) return false;
      return true;
    });
  }, [owned, filterMode, search, rarityFilter, classFilter, nationFilter, showFutureSight]);

  const { status, progress, snapshot, start, targetRef } = useExportJob<{
    operators: typeof visibleOperators;
    owned: typeof owned;
    activeArt: typeof activeArt;
    artMode: typeof artMode;
    lang: typeof lang;
    userId: string;
  }>("arknights-box");

  const handleExport = () =>
    start({
      operators: visibleOperators,
      owned: { ...owned },
      activeArt: { ...activeArt },
      artMode,
      lang,
      userId,
    });

  const handleShareUrl = async () => {
    const token = encodeArkShare({ owned, activeArt, artMode, showFutureSight });
    const url = `${window.location.origin}${window.location.pathname}${AK_HASH_PREFIX}${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("copied");
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
      shareTimerRef.current = setTimeout(() => setShareStatus("idle"), 1600);
    } catch {
      setShareDialogUrl(url); // clipboard unavailable: show the link instead
    }
  };

  const closeImport = () => {
    setPendingImport(null);
    clearShareHash();
  };

  const ownedVisible = visibleOperators.filter((o) => owned[o.id] !== undefined);
  const maxPotential = ownedVisible.filter((o) => owned[o.id] === 6).length;
  const importCount = Object.keys(pendingImport?.owned ?? {}).length;

  return (
    <main className="box-page ak-page">
      <div className="page-topbar">
        <LangSwitcher value={lang} onChange={setDisplayLang} />
        <button
          type="button"
          className="button-future-sight"
          aria-label={t.futureSightLabel}
          title={showFutureSight ? t.futureSightOn : t.futureSightOff}
          onClick={() =>
            showFutureSight ? setShowFutureSight(false) : setShowFutureSightConfirm(true)
          }
        >
          {showFutureSight ? <Eye size={15} /> : <EyeOff size={15} />}
          <span>{t.futureSightLabel}</span>
        </button>
        <div className="page-topbar__right">
          <button
            type="button"
            className="button-reset-all"
            aria-label={t.resetAll}
            title={t.resetAll}
            onClick={() => setShowResetConfirm(true)}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {storageError && (
        <div className="page-storage-warning" role="alert">
          {t.storageError}
        </div>
      )}

      <header className="app-header">
        <div className="app-header__title">
          <span className="app-header__eyebrow">{text.eyebrow}</span>
          <h1>{text.title}</h1>
        </div>
        <div className="app-header__summary" aria-live="polite">
          <div className="app-header__summary-item">
            <span className="app-header__summary-label">{t.owned}</span>
            <span className="app-header__summary-value">
              {ownedVisible.length} / {visibleOperators.length}
            </span>
          </div>
          <div className="app-header__summary-item">
            <span className="app-header__summary-label">{text.fullPotential}</span>
            <span className="app-header__summary-value">{maxPotential}</span>
          </div>
        </div>
      </header>

      <AkControlBar
        lang={lang}
        search={search}
        filterMode={filterMode}
        rarityFilter={rarityFilter}
        classFilter={classFilter}
        nationFilter={nationFilter}
        artMode={artMode}
        userId={userId}
        ownedCount={Object.keys(owned).length}
        shareStatus={shareStatus}
        exportStatus={status}
        exportProgress={progress}
        onSearchChange={setSearch}
        onFilterChange={setFilterMode}
        onRarityFilterChange={setRarityFilter}
        onClassFilterChange={setClassFilter}
        onNationFilterChange={setNationFilter}
        onArtModeChange={setArtMode}
        onUserIdChange={setUserId}
        onExport={handleExport}
        onShareUrl={handleShareUrl}
      />

      {visibleOperators.length === 0 ? (
        <EmptyState lang={lang} />
      ) : (
        <div className="character-grid ak-grid">
          {visibleOperators.map((operator) => (
            <AkCard
              key={operator.id}
              operator={operator}
              potential={owned[operator.id]}
              artKey={activeArt[operator.id] ?? resolveModeArt(operator, artMode)}
              lang={lang}
              showFutureSight={showFutureSight}
              onActivate={activate}
              onDecrease={decrease}
              onArtSelect={setActiveArt}
            />
          ))}
        </div>
      )}

      <footer className="page-footer page-credits">
        <p>
          Fan-made tool, not affiliated with Hypergryph or Yostar. Arknights characters and art ©
          Hypergryph. Data from{" "}
          <a href="https://github.com/ArknightsAssets/ArknightsGamedata" target="_blank" rel="noopener noreferrer">
            ArknightsGamedata
          </a>
          ; art from{" "}
          <a href="https://github.com/yuanyan3060/ArknightsGameResource" target="_blank" rel="noopener noreferrer">
            ArknightsGameResource
          </a>
          .
        </p>
      </footer>

      <ConfirmDialog
        open={showResetConfirm}
        title={t.resetTitle}
        message={t.resetMessage}
        confirmLabel={t.resetConfirm}
        cancelLabel={t.resetCancel}
        onConfirm={() => resetAll()}
        onClose={() => setShowResetConfirm(false)}
      />

      <ConfirmDialog
        open={showFutureSightConfirm}
        title={t.spoilerLabel}
        message={t.futureSightWarning}
        confirmLabel={t.futureSightConfirm}
        cancelLabel={t.futureSightCancel}
        onConfirm={() => {
          setShowFutureSight(true);
          setShowFutureSightConfirm(false);
        }}
        onClose={() => setShowFutureSightConfirm(false)}
      />

      <ConfirmDialog
        open={pendingImport !== null}
        title={t.importBoxTitle}
        message={
          pendingImport?.showFutureSight ? (
            <>
              {t.importBoxFuturePrefix(importCount)}
              <strong>{t.futureSightLabel}</strong>
              {t.importBoxFutureSuffix}
            </>
          ) : (
            t.importBoxMessage(importCount)
          )
        }
        confirmLabel={t.importBoxConfirm}
        cancelLabel={t.importBoxCancel}
        onConfirm={() => pendingImport && importBox(pendingImport)}
        onClose={closeImport}
      />

      <ShareUrlDialog
        open={shareDialogUrl !== null}
        url={shareDialogUrl ?? ""}
        lang={lang}
        onClose={() => setShareDialogUrl(null)}
      />

      {snapshot && (
        <div className="export-layer" ref={targetRef} aria-hidden="true">
          <AkExportCanvas
            operators={snapshot.operators}
            owned={snapshot.owned}
            activeArt={snapshot.activeArt}
            artMode={snapshot.artMode}
            lang={snapshot.lang}
            userId={snapshot.userId}
          />
        </div>
      )}
    </main>
  );
}
