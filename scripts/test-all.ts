import assert from "node:assert/strict";

import { matchesAllFilters } from "../src/all/filter";
import type { AllFilters } from "../src/all/filter";
import { GAMES } from "../src/games";

const none: AllFilters = { search: "", filterMode: "all", rarityFilter: [] };
const item = (owned: boolean, rarity?: number, names = ["Amiya", "阿米娅"]) => ({
  owned,
  rarity,
  names,
});

// games are listed alphabetically, so the "All" page and the tabs follow that order
assert.deepEqual(
  GAMES.map((game) => game.name),
  ["Arknights", "Reverse: 1999", "Wuthering Waves"]
);
assert.deepEqual(
  GAMES.map((game) => game.name),
  [...GAMES.map((game) => game.name)].sort((a, b) => a.localeCompare(b, "en"))
);

// ownership
assert.equal(matchesAllFilters(none, item(true)), true);
assert.equal(matchesAllFilters(none, item(false)), true);
assert.equal(matchesAllFilters({ ...none, filterMode: "owned" }, item(false)), false);
assert.equal(matchesAllFilters({ ...none, filterMode: "owned" }, item(true)), true);
assert.equal(matchesAllFilters({ ...none, filterMode: "unowned" }, item(true)), false);
assert.equal(matchesAllFilters({ ...none, filterMode: "unowned" }, item(false)), true);

// search: case-insensitive, trimmed, any language
assert.equal(matchesAllFilters({ ...none, search: "  AMI " }, item(false)), true);
assert.equal(matchesAllFilters({ ...none, search: "阿米" }, item(false)), true);
assert.equal(matchesAllFilters({ ...none, search: "kal" }, item(false)), false);
assert.equal(matchesAllFilters({ ...none, search: "   " }, item(false)), true);

// rarity: one set for both games; items without a rarity never match a rarity filter
assert.equal(matchesAllFilters({ ...none, rarityFilter: [6] }, item(false, 6)), true);
assert.equal(matchesAllFilters({ ...none, rarityFilter: [6] }, item(false, 5)), false);
assert.equal(matchesAllFilters({ ...none, rarityFilter: [5, 6] }, item(false, 5)), true);
assert.equal(matchesAllFilters({ ...none, rarityFilter: [6] }, item(false)), false);

// filters combine
const combined: AllFilters = { search: "ami", filterMode: "owned", rarityFilter: [5] };
assert.equal(matchesAllFilters(combined, item(true, 5)), true);
assert.equal(matchesAllFilters(combined, item(false, 5)), false);
assert.equal(matchesAllFilters(combined, item(true, 6)), false);

console.log("All-page checks passed.");

// export layout: one column rule shared by both sections
import { exportColumns } from "../src/all/AllExportCanvas";
assert.equal(exportColumns(0), 1);
assert.equal(exportColumns(3), 3);
assert.equal(exportColumns(30), 5);
assert.equal(exportColumns(31), 10);
assert.equal(exportColumns(61), 15);
console.log("All export layout checks passed.");

// export game picker: saved choice, unknown/garbage values, games added later
import { parseExportGames, serializeExportGames } from "../src/all/exportSelection";
const everyGame = GAMES.map((game) => game.id);
assert.deepEqual(parseExportGames(null), everyGame);
assert.deepEqual(parseExportGames("not json"), everyGame);
assert.deepEqual(parseExportGames("[1,2]"), everyGame);
assert.deepEqual(parseExportGames(serializeExportGames(["arknights"])), ["arknights"]);
assert.deepEqual(parseExportGames(serializeExportGames([])), []);
// a game released after the choice was saved is ticked by default
assert.deepEqual(
  parseExportGames(JSON.stringify({ picked: ["r1999"], known: ["r1999", "arknights"] })),
  ["r1999", "wuwa"]
);
console.log("Export picker checks passed.");
