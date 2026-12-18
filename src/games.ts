export type GameId = "r1999" | "arknights" | "wuwa";

export interface GameInfo {
  id: GameId;
  name: string;
}

/** Every game, in alphabetical order (tabs and the "All" page follow this order). */
export const GAMES: GameInfo[] = (
  [
    { id: "r1999", name: "Reverse: 1999" },
    { id: "arknights", name: "Arknights" },
    { id: "wuwa", name: "Wuthering Waves" },
  ] as GameInfo[]
).sort((a, b) => a.name.localeCompare(b.name, "en"));
