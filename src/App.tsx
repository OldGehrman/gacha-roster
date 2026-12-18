import { Suspense, lazy, useEffect, useState } from "react";

import R1999Page from "./R1999Page";
import { allLabel } from "./all/i18n";
import { AK_HASH_PREFIX } from "./ak/hash";
import { WW_HASH_PREFIX } from "./ww/hash";
import { GAMES } from "./games";
import type { GameId } from "./games";
import { useBoxStore } from "./store/boxStore";
import type { LangCode } from "./store/boxStore";
import "./styles/shell.css";

// The Arknights data and art picker are only needed when its tab is opened.
const ArknightsPage = lazy(() => import("./ak/ArknightsPage"));
const WuwaPage = lazy(() => import("./ww/WuwaPage"));
// The "All" page needs both games' data, so it is its own chunk too.
const AllPage = lazy(() => import("./all/AllPage"));

type Game = GameId | "all";

const GAME_STORAGE_KEY = "roster-active-game";

function isGame(value: string | null): value is Game {
  return value === "all" || GAMES.some((game) => game.id === value);
}

function gameFromHash(): Game | null {
  const { hash } = window.location;
  if (hash.startsWith(AK_HASH_PREFIX)) return "arknights";
  if (hash.startsWith(WW_HASH_PREFIX)) return "wuwa";
  if (hash.startsWith("#b=")) return "r1999";
  return null;
}

function initialGame(): Game {
  const fromHash = gameFromHash();
  if (fromHash) return fromHash;
  try {
    const saved = localStorage.getItem(GAME_STORAGE_KEY);
    return isGame(saved) ? saved : "r1999";
  } catch {
    return "r1999";
  }
}

/** Both pages share the display language, so the first-visit detection lives here. */
function useLanguageAutoDetect(): void {
  useEffect(() => {
    let done = false;
    const detect = () => {
      if (done) return;
      done = true;
      const store = useBoxStore.getState();
      // Only when the user has never picked a language manually
      if (store.langChosen) return;
      const locale = navigator.language;
      const langMap: Record<string, LangCode> = {
        "zh-CN": "zh-CN", "zh-SG": "zh-CN", "zh": "zh-CN",
        "zh-TW": "zh-TW", "zh-HK": "zh-TW",
        "ja": "ja-JP", "ko": "ko-KR",
      };
      const autoLang = langMap[locale] ?? langMap[locale.split("-")[0]] ?? "en-US";
      useBoxStore.setState({ displayLang: autoLang, langChosen: true });
    };

    if (useBoxStore.persist.hasHydrated()) {
      detect();
      return;
    }
    return useBoxStore.persist.onFinishHydration(detect);
  }, []);
}

export default function App() {
  const [game, setGame] = useState<Game>(initialGame);
  const lang = useBoxStore((s) => s.displayLang);
  useLanguageAutoDetect();

  // "All" first, then the games in alphabetical order
  const tabs: { game: Game; label: string }[] = [
    { game: "all", label: allLabel[lang] },
    ...GAMES.map((entry) => ({ game: entry.id, label: entry.name })),
  ];

  // Opening a share link (#ak=… / #ww=… / #b=…) in this tab switches to the right game.
  useEffect(() => {
    const onHashChange = () => {
      const next = gameFromHash();
      if (next) setGame(next);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(GAME_STORAGE_KEY, game);
    } catch {
      /* the tab just won't be remembered */
    }
  }, [game]);

  return (
    <>
      <nav className="game-tabs" aria-label="Game">
        {tabs.map(({ game: tabGame, label }) => (
          <button
            key={tabGame}
            type="button"
            data-active={game === tabGame}
            aria-pressed={game === tabGame}
            onClick={() => setGame(tabGame)}
          >
            {label}
          </button>
        ))}
      </nav>

      {game === "r1999" ? (
        <R1999Page />
      ) : (
        <Suspense fallback={<div className="game-loading" aria-busy="true" />}>
          {game === "arknights" ? (
            <ArknightsPage />
          ) : game === "wuwa" ? (
            <WuwaPage />
          ) : (
            <AllPage />
          )}
        </Suspense>
      )}
    </>
  );
}
