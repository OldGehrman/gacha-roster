import { ImageDown, Link, Search, UserCheck, UserX, Users } from "lucide-react";

import { getUiText } from "../i18n/ui";
import type { FilterMode, LangCode } from "../store/boxStore";
import { CLASS_ORDER, getNationOptions, RARITIES } from "./data";
import { getArkText } from "./i18n";
import { AK_USER_ID_MAX } from "./store";
import type { ArtMode } from "./types";

interface AkControlBarProps {
  lang: LangCode;
  search: string;
  filterMode: FilterMode;
  rarityFilter: number[];
  classFilter: string[];
  nationFilter: string;
  artMode: ArtMode;
  userId: string;
  ownedCount: number;
  shareStatus: "idle" | "copied";
  exportStatus: "idle" | "exporting" | "error";
  exportProgress: { loaded: number; total: number } | null;
  onSearchChange: (text: string) => void;
  onFilterChange: (mode: FilterMode) => void;
  onRarityFilterChange: (rarities: number[]) => void;
  onClassFilterChange: (classes: string[]) => void;
  onNationFilterChange: (nation: string) => void;
  onArtModeChange: (mode: ArtMode) => void;
  onUserIdChange: (id: string) => void;
  onExport: () => void;
  onShareUrl: () => void;
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function AkControlBar({
  lang,
  search,
  filterMode,
  rarityFilter,
  classFilter,
  nationFilter,
  artMode,
  userId,
  ownedCount,
  shareStatus,
  exportStatus,
  exportProgress,
  onSearchChange,
  onFilterChange,
  onRarityFilterChange,
  onClassFilterChange,
  onNationFilterChange,
  onArtModeChange,
  onUserIdChange,
  onExport,
  onShareUrl,
}: AkControlBarProps) {
  const t = getUiText(lang);
  const text = getArkText(lang);

  const filters = [
    { mode: "all" as FilterMode, label: t.filterAll, icon: Users },
    { mode: "owned" as FilterMode, label: t.filterOwned, icon: UserCheck },
    { mode: "unowned" as FilterMode, label: t.filterUnowned, icon: UserX },
  ];

  return (
    <div className="control-bar ak-control-bar">
      <div className="search-field">
        <Search size={15} />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchLabel}
        />
      </div>

      <input
        type="text"
        className="search-field"
        value={userId}
        onChange={(event) => onUserIdChange(event.target.value)}
        placeholder={t.userIdPlaceholder}
        aria-label={t.userIdPlaceholder}
        maxLength={AK_USER_ID_MAX}
        style={{ maxWidth: 160 }}
      />

      <div className="segmented-control" role="group" aria-label={t.filterLabel}>
        {filters.map(({ mode, label, icon: Icon }) => (
          <button
            key={mode}
            type="button"
            data-active={filterMode === mode}
            aria-pressed={filterMode === mode}
            onClick={() => onFilterChange(mode)}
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
              onClick={() => onRarityFilterChange(toggle(rarityFilter, rarity))}
            >
              ★{rarity}
            </button>
          );
        })}
      </div>

      <div className="ak-control-bar__break" />

      <div className="segmented-control" role="group" aria-label={text.classFilterLabel}>
        {CLASS_ORDER.map((cls) => {
          const active = classFilter.includes(cls);
          return (
            <button
              key={cls}
              type="button"
              data-active={active}
              aria-pressed={active}
              onClick={() => onClassFilterChange(toggle(classFilter, cls))}
            >
              {text.classes[cls]}
            </button>
          );
        })}
      </div>

      <select
        className="ak-select"
        value={nationFilter}
        aria-label={text.factionFilterLabel}
        onChange={(event) => onNationFilterChange(event.target.value)}
      >
        <option value="">{text.factionAll}</option>
        {getNationOptions(lang).map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>

      <div className="segmented-control" role="group" aria-label={text.artModeLabel}>
        <span className="skin-mode-label">{text.artModeLabel}</span>
        {([
          { mode: "base" as ArtMode, label: text.artBase },
          { mode: "e2" as ArtMode, label: text.artE2 },
        ]).map(({ mode, label }) => (
          <button
            key={mode}
            type="button"
            data-active={artMode === mode}
            aria-pressed={artMode === mode}
            onClick={() => onArtModeChange(mode)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="control-bar__spacer" />

      <div className="control-bar__export">
        <div className="control-bar__export-buttons">
          <button
            type="button"
            className="button button--url"
            onClick={onShareUrl}
            disabled={ownedCount === 0}
            title={ownedCount === 0 ? t.shareEmptyHint : undefined}
          >
            <Link size={15} />
            {shareStatus === "copied" ? t.shareCopied : t.exportUrl}
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={onExport}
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
  );
}
