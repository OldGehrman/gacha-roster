import { ImageDown, Link, Search, UserCheck, UserX, Users } from "lucide-react";

import { getUiText } from "../i18n/ui";
import type { FilterMode, LangCode } from "../store/boxStore";
import { ELEMENT_IDS, getElementName, getWeaponName, RARITIES, WEAPON_IDS } from "./data";
import { getWwText } from "./i18n";
import { WW_USER_ID_MAX } from "./store";

interface WwControlBarProps {
  lang: LangCode;
  search: string;
  filterMode: FilterMode;
  rarityFilter: number[];
  elementFilter: number[];
  weaponFilter: number[];
  userId: string;
  ownedCount: number;
  shareStatus: "idle" | "copied";
  exportStatus: "idle" | "exporting" | "error";
  exportProgress: { loaded: number; total: number } | null;
  onSearchChange: (text: string) => void;
  onFilterChange: (mode: FilterMode) => void;
  onRarityFilterChange: (rarities: number[]) => void;
  onElementFilterChange: (elements: number[]) => void;
  onWeaponFilterChange: (weapons: number[]) => void;
  onUserIdChange: (id: string) => void;
  onExport: () => void;
  onShareUrl: () => void;
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function WwControlBar({
  lang,
  search,
  filterMode,
  rarityFilter,
  elementFilter,
  weaponFilter,
  userId,
  ownedCount,
  shareStatus,
  exportStatus,
  exportProgress,
  onSearchChange,
  onFilterChange,
  onRarityFilterChange,
  onElementFilterChange,
  onWeaponFilterChange,
  onUserIdChange,
  onExport,
  onShareUrl,
}: WwControlBarProps) {
  const t = getUiText(lang);
  const text = getWwText(lang);

  const filters = [
    { mode: "all" as FilterMode, label: t.filterAll, icon: Users },
    { mode: "owned" as FilterMode, label: t.filterOwned, icon: UserCheck },
    { mode: "unowned" as FilterMode, label: t.filterUnowned, icon: UserX },
  ];

  return (
    <div className="control-bar ww-control-bar">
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
        maxLength={WW_USER_ID_MAX}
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

      <div className="ww-control-bar__break" />

      <div className="segmented-control" role="group" aria-label={text.elementFilterLabel}>
        {ELEMENT_IDS.map((element) => {
          const active = elementFilter.includes(element);
          return (
            <button
              key={element}
              type="button"
              data-active={active}
              aria-pressed={active}
              onClick={() => onElementFilterChange(toggle(elementFilter, element))}
            >
              {getElementName(element, lang)}
            </button>
          );
        })}
      </div>

      <div className="segmented-control" role="group" aria-label={text.weaponFilterLabel}>
        {WEAPON_IDS.map((weapon) => {
          const active = weaponFilter.includes(weapon);
          return (
            <button
              key={weapon}
              type="button"
              data-active={active}
              aria-pressed={active}
              onClick={() => onWeaponFilterChange(toggle(weaponFilter, weapon))}
            >
              {getWeaponName(weapon, lang)}
            </button>
          );
        })}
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
