import { GAMES } from "../games";
import type { GameId } from "../games";

export const EXPORT_GAMES_KEY = "roster-export-games";

const ALL_GAMES: GameId[] = GAMES.map((game) => game.id);

/**
 * Games ticked in the export dialog. Anything unreadable falls back to every game,
 * and games added after the choice was saved are ticked by default.
 */
export function parseExportGames(raw: string | null): GameId[] {
  if (!raw) return [...ALL_GAMES];
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return [...ALL_GAMES];
    const saved = value as { picked?: unknown; known?: unknown };
    if (!Array.isArray(saved.picked) || !Array.isArray(saved.known)) return [...ALL_GAMES];
    const picked = saved.picked as unknown[];
    const known = saved.known as unknown[];
    return ALL_GAMES.filter((id) => (known.includes(id) ? picked.includes(id) : true));
  } catch {
    return [...ALL_GAMES];
  }
}

export function serializeExportGames(picked: GameId[]): string {
  return JSON.stringify({ picked, known: ALL_GAMES });
}

export function loadExportGames(): GameId[] {
  try {
    return parseExportGames(localStorage.getItem(EXPORT_GAMES_KEY));
  } catch {
    return [...ALL_GAMES];
  }
}

export function saveExportGames(picked: GameId[]): void {
  try {
    localStorage.setItem(EXPORT_GAMES_KEY, serializeExportGames(picked));
  } catch {
    /* the choice just won't be remembered */
  }
}
