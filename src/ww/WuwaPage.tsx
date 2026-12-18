import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { LangSwitcher } from "../components/LangSwitcher";
import { ShareUrlDialog } from "../components/ShareUrlDialog";
import { useExportJob } from "../hooks/useExportJob";
import { getUiText } from "../i18n/ui";
import { useBoxStore } from "../store/boxStore";
import { STORAGE_ERROR_EVENT, consumeStorageError } from "../utils/storage";
import { getAllResonatorNames, resonators } from "./data";
import { getWwText } from "./i18n";
import { WW_HASH_PREFIX } from "./hash";
import { decodeWwShare, encodeWwShare } from "./share";
import { useWwStore } from "./store";
import type { WwBox } from "./store";
import { WwCard } from "./WwCard";
import { WwControlBar } from "./WwControlBar";
import { WwExportCanvas } from "./WwExportCanvas";
import "../styles/character-card.css";
import "../styles/app-header.css";
import "../styles/control-bar.css";
import "../styles/export-canvas.css";
import "./ww.css";

/** Works for sync storage now and async hydration later. */
function onHydrated(callback: () => void): () => void {
  if (useWwStore.persist.hasHydrated()) {
    callback();
    return () => {};
  }
  return useWwStore.persist.onFinishHydration(callback);
}

function clearShareHash(): void {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}

export default function WuwaPage() {
  const lang = useBoxStore((s) => s.displayLang);
  const setDisplayLang = useBoxStore((s) => s.setDisplayLang);

  const owned = useWwStore((s) => s.owned);
  const activeArt = useWwStore((s) => s.activeArt);
  const userId = useWwStore((s) => s.userId);
  const filterMode = useWwStore((s) => s.filterMode);
  const search = useWwStore((s) => s.search);
  const rarityFilter = useWwStore((s) => s.rarityFilter);
  const elementFilter = useWwStore((s) => s.elementFilter);
  const weaponFilter = useWwStore((s) => s.weaponFilter);
  const activate = useWwStore((s) => s.activate);
  const decrease = useWwStore((s) => s.decrease);
  const resetAll = useWwStore((s) => s.resetAll);
  const setActiveArt = useWwStore((s) => s.setActiveArt);
  const setUserId = useWwStore((s) => s.setUserId);
  const setFilterMode = useWwStore((s) => s.setFilterMode);
  const setSearch = useWwStore((s) => s.setSearch);
  const setRarityFilter = useWwStore((s) => s.setRarityFilter);
  const setElementFilter = useWwStore((s) => s.setElementFilter);
  const setWeaponFilter = useWwStore((s) => s.setWeaponFilter);
  const importBox = useWwStore((s) => s.importBox);

  const t = getUiText(lang);
  const text = getWwText(lang);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [pendingImport, setPendingImport] = useState<WwBox | null>(null);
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
    document.title = `${text.title} — Wuthering Waves`;
  }, [text.title]);

  useEffect(() => () => {
    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
  }, []);

  // Share link (#ww=<token>): on first load and when the hash changes.
  useEffect(() => {
    let hydrated = false;
    const handleHash = () => {
      if (!hydrated || !window.location.hash.startsWith(WW_HASH_PREFIX)) return;
      const box = decodeWwShare(window.location.hash.slice(WW_HASH_PREFIX.length));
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

  const visibleResonators = useMemo(() => {
    const query = search.trim().toLowerCase();
    return resonators.filter((resonator) => {
      const isOwned = owned[resonator.id] !== undefined;
      if (filterMode === "owned" && !isOwned) return false;
      if (filterMode === "unowned" && isOwned) return false;
      if (
        query &&
        !getAllResonatorNames(resonator).some((name) => name.toLowerCase().includes(query))
      ) {
        return false;
      }
      if (rarityFilter.length > 0 && !rarityFilter.includes(resonator.rarity)) return false;
      if (elementFilter.length > 0 && !elementFilter.includes(resonator.el)) return false;
      if (weaponFilter.length > 0 && !weaponFilter.includes(resonator.wp)) return false;
      return true;
    });
  }, [owned, filterMode, search, rarityFilter, elementFilter, weaponFilter]);

  const { status, progress, snapshot, start, targetRef } = useExportJob<{
    resonators: typeof visibleResonators;
    owned: typeof owned;
    activeArt: typeof activeArt;
    lang: typeof lang;
    userId: string;
  }>("wuthering-waves-box");

  const handleExport = () =>
    start({
      resonators: visibleResonators,
      owned: { ...owned },
      activeArt: { ...activeArt },
      lang,
      userId,
    });

  const handleShareUrl = async () => {
    const token = encodeWwShare({ owned, activeArt });
    const url = `${window.location.origin}${window.location.pathname}${WW_HASH_PREFIX}${token}`;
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

  const ownedVisible = visibleResonators.filter((r) => owned[r.id] !== undefined);
  const maxSequence = ownedVisible.filter((r) => owned[r.id] === 6).length;
  const importCount = Object.keys(pendingImport?.owned ?? {}).length;

  return (
    <main className="box-page ww-page">
      <div className="page-topbar">
        <LangSwitcher value={lang} onChange={setDisplayLang} />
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
              {ownedVisible.length} / {visibleResonators.length}
            </span>
          </div>
          <div className="app-header__summary-item">
            <span className="app-header__summary-label">{text.fullSequence}</span>
            <span className="app-header__summary-value">{maxSequence}</span>
          </div>
        </div>
      </header>

      <WwControlBar
        lang={lang}
        search={search}
        filterMode={filterMode}
        rarityFilter={rarityFilter}
        elementFilter={elementFilter}
        weaponFilter={weaponFilter}
        userId={userId}
        ownedCount={Object.keys(owned).length}
        shareStatus={shareStatus}
        exportStatus={status}
        exportProgress={progress}
        onSearchChange={setSearch}
        onFilterChange={setFilterMode}
        onRarityFilterChange={setRarityFilter}
        onElementFilterChange={setElementFilter}
        onWeaponFilterChange={setWeaponFilter}
        onUserIdChange={setUserId}
        onExport={handleExport}
        onShareUrl={handleShareUrl}
      />

      {visibleResonators.length === 0 ? (
        <EmptyState lang={lang} />
      ) : (
        <div className="character-grid ww-grid">
          {visibleResonators.map((resonator) => (
            <WwCard
              key={resonator.id}
              resonator={resonator}
              sequence={owned[resonator.id]}
              artKey={activeArt[resonator.id] ?? resonator.def}
              lang={lang}
              onActivate={activate}
              onDecrease={decrease}
              onArtSelect={setActiveArt}
            />
          ))}
        </div>
      )}

      <footer className="page-footer page-credits">
        <p>
          Fan-made tool, not affiliated with Kuro Games. Wuthering Waves characters and art © Kuro
          Games. Data from{" "}
          <a href="https://github.com/Arikatsu/WutheringWaves_Data" target="_blank" rel="noopener noreferrer">
            WutheringWaves_Data
          </a>
          ; icons from{" "}
          <a href="https://github.com/ryanbenson/wuthering-waves-assets" target="_blank" rel="noopener noreferrer">
            wuthering-waves-assets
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
        open={pendingImport !== null}
        title={t.importBoxTitle}
        message={
t.importBoxMessage(importCount)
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
          <WwExportCanvas
            resonators={snapshot.resonators}
            owned={snapshot.owned}
            activeArt={snapshot.activeArt}
            lang={snapshot.lang}
            userId={snapshot.userId}
          />
        </div>
      )}
    </main>
  );
}
