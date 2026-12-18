import { useEffect, useRef } from "react";

import { getUiText } from "../i18n/ui";
import type { GameId } from "../games";
import type { LangCode } from "../store/boxStore";
import { exportPickText } from "./i18n";

export interface ExportGameOption {
  id: GameId;
  name: string;
  /** owned characters that would be in the picture */
  count: number;
}

interface ExportGamesDialogProps {
  open: boolean;
  lang: LangCode;
  games: ExportGameOption[];
  picked: GameId[];
  onToggle: (id: GameId) => void;
  onConfirm: () => void;
  onClose: () => void;
}

/** Lets the user choose which games appear in the combined JPG. */
export function ExportGamesDialog({
  open,
  lang,
  games,
  picked,
  onToggle,
  onConfirm,
  onClose,
}: ExportGamesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const t = getUiText(lang);
  const text = exportPickText[lang];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const selectable = games.filter((game) => game.count > 0 && picked.includes(game.id));

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog export-picker"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <strong className="confirm-dialog__title">{text.title}</strong>
      <p className="confirm-dialog__message">{text.message}</p>

      <ul className="export-picker__list">
        {games.map((game) => {
          const empty = game.count === 0;
          return (
            <li key={game.id}>
              <label className="export-picker__option" data-empty={empty}>
                <input
                  type="checkbox"
                  checked={picked.includes(game.id) && !empty}
                  disabled={empty}
                  onChange={() => onToggle(game.id)}
                />
                <span className="export-picker__name">{game.name}</span>
                <span className="export-picker__count">
                  {empty ? text.nothingOwned : text.ownedCount(game.count)}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="confirm-dialog__actions">
        <button type="button" className="button button--quiet" onClick={onClose}>
          {t.importBoxCancel}
        </button>
        <button
          type="button"
          className="button button--primary"
          disabled={selectable.length === 0}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {t.export}
        </button>
      </div>
    </dialog>
  );
}
