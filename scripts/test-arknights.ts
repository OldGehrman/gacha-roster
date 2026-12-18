import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// localStorage must exist before the store module is imported (zustand persist).
class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}
(globalThis as { localStorage?: Storage }).localStorage = new MemoryStorage();

const [data, storeModule, shareModule] = await Promise.all([
  import("../src/ak/data"),
  import("../src/ak/store"),
  import("../src/ak/share"),
]);
const { operators, CLASS_ORDER, getOperatorById, getOperatorByNumber, operatorNumber } = data;
const { useArkStore, sanitizeArkBox } = storeModule;
const { encodeArkShare, decodeArkShare } = shareModule;

import type { ArkBox } from "../src/ak/store";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const store = useArkStore;
const s = () => store.getState();

function testDataIntegrity(): void {
  assert.ok(operators.length > 300, "operator list is populated");
  assert.equal(new Set(operators.map((o) => o.id)).size, operators.length, "unique ids");
  assert.equal(
    new Set(operators.map((o) => operatorNumber(o.id))).size,
    operators.length,
    "id numbers are unique (share links rely on it)"
  );
  assert.deepEqual(
    operators.map((o) => o.order),
    operators.map((_, index) => index + 1),
    "order is 1..N, newest first"
  );

  for (const operator of operators) {
    assert.ok(operator.rarity >= 1 && operator.rarity <= 6, `${operator.id} rarity`);
    assert.ok(CLASS_ORDER.includes(operator.cls as never), `${operator.id} class ${operator.cls}`);
    assert.ok(operator.names["zh-CN"], `${operator.id} has a CN name`);
    if (operator.released) {
      assert.ok(operator.names["en-US"], `${operator.id} is global but has no EN name`);
    }
    assert.ok(operator.arts.length > 0, `${operator.id} has art`);
    assert.ok(
      operator.arts.some((art) => art.k === operator.def),
      `${operator.id} default art is one of its arts`
    );
    assert.equal(operator.arts.find((a) => a.k === operator.def)?.t, "base");
    assert.equal(
      new Set(operator.arts.map((a) => a.k)).size,
      operator.arts.length,
      `${operator.id} art keys are unique`
    );
    for (const art of operator.arts) {
      assert.match(art.k, /^[A-Za-z0-9_-]+$/, `${art.k} is URL/file safe`);
      assert.ok(
        existsSync(path.join(root, "public/assets/arknights", `${art.k}.webp`)),
        `image for ${art.k} exists`
      );
    }
  }
  assert.ok(operators.some((o) => o.released) && operators.some((o) => !o.released));
}

function testNamesAndArtMode(): void {
  const amiya = getOperatorById("char_002_amiya");
  assert.ok(amiya, "Amiya exists");
  assert.equal(data.getOperatorName(amiya, "en-US"), "Amiya");
  assert.equal(data.getOperatorName(amiya, "ja-JP"), "アーミヤ");
  assert.ok(data.getAllOperatorNames(amiya).includes("阿米娅"), "searchable across languages");

  // CN-only operators only have a Chinese name: every language falls back to it
  const cnOnly = operators.find((o) => !o.released && !o.names["en-US"]);
  assert.ok(cnOnly, "there are CN-only operators without an English name");
  for (const lang of ["zh-CN", "zh-TW", "en-US", "ja-JP", "ko-KR"] as const) {
    assert.equal(data.getOperatorName(cnOnly, lang), cnOnly.names["zh-CN"]);
  }
  // Traditional Chinese falls back to Simplified rather than English
  const noTw = operators.find((o) => o.names["en-US"] && !o.names["zh-TW"]);
  assert.ok(noTw);
  assert.equal(data.getOperatorName(noTw, "zh-TW"), noTw.names["zh-CN"]);

  assert.equal(data.resolveModeArt(amiya, "base"), "char_002_amiya_1");
  assert.equal(data.resolveModeArt(amiya, "e2"), "char_002_amiya_2");
  const noE2 = operators.find((o) => !o.arts.some((a) => a.t === "e2"));
  assert.ok(noE2, "some operators have no Elite 2 art");
  assert.equal(data.resolveModeArt(noE2, "e2"), noE2.def, "falls back to the base art");
}

function testSanitize(): void {
  const amiya = getOperatorById("char_002_amiya")!;
  const clean = sanitizeArkBox({
    owned: {
      char_002_amiya: 3,
      char_does_not_exist: 2, // unknown operator
      char_003_kalts: 9, // potential out of range
      char_017_huang: 2.5, // not an integer
      char_4000_jnight: "4", // wrong type
    },
    activeArt: {
      char_002_amiya: amiya.arts[1].k,
      char_003_kalts: "char_003_kalts_1", // not owned (dropped above)
    },
    artMode: "e2",
    showFutureSight: true,
  });
  assert.deepEqual(clean.owned, { char_002_amiya: 3 });
  assert.deepEqual(clean.activeArt, { char_002_amiya: amiya.arts[1].k });
  assert.equal(clean.artMode, "e2");
  assert.equal(clean.showFutureSight, true);

  const wrongArt = sanitizeArkBox({
    owned: { char_002_amiya: 1 },
    activeArt: { char_002_amiya: "char_017_huang_1" }, // belongs to another operator
  });
  assert.deepEqual(wrongArt.activeArt, {}, "art of another operator is rejected");

  for (const junk of [null, undefined, 42, "x", [], { owned: [] }, { owned: null }]) {
    const result = sanitizeArkBox(junk);
    assert.deepEqual(result.owned, {});
    assert.equal(result.artMode, "base");
    assert.equal(result.showFutureSight, false);
  }
}

function testStoreLifecycle(): void {
  s().resetAll();
  assert.deepEqual(s().owned, {});

  s().activate("char_002_amiya");
  assert.equal(s().owned.char_002_amiya, 1, "first click owns at potential 1");
  for (let i = 0; i < 10; i++) s().activate("char_002_amiya");
  assert.equal(s().owned.char_002_amiya, 6, "potential is capped at 6");

  s().activate("char_nope");
  assert.equal(s().owned.char_nope, undefined, "unknown ids are ignored");

  s().setActiveArt("char_002_amiya", "char_002_amiya_2");
  s().setActiveArt("char_002_amiya", "char_017_huang_1"); // not Amiya's
  assert.equal(s().activeArt.char_002_amiya, "char_002_amiya_2");

  for (let i = 0; i < 5; i++) s().decrease("char_002_amiya");
  assert.equal(s().owned.char_002_amiya, 1);
  s().decrease("char_002_amiya");
  assert.equal(s().owned.char_002_amiya, undefined, "decreasing from 1 un-owns");
  assert.equal(s().activeArt.char_002_amiya, undefined, "and drops the chosen art");
  s().decrease("char_002_amiya"); // no-op

  // resetAll clears the box but keeps preferences
  s().activate("char_003_kalts");
  s().setUserId("x".repeat(50));
  s().setArtMode("e2");
  s().setShowFutureSight(true);
  assert.equal(s().userId.length, 20, "user id is capped");
  s().resetAll();
  assert.deepEqual(s().owned, {});
  assert.equal(s().artMode, "e2");
  assert.equal(s().showFutureSight, true);
  assert.equal(s().userId.length, 20);

  s().importBox({
    owned: { char_002_amiya: 4, char_bad: 1 } as never,
    activeArt: {},
    artMode: "base",
    showFutureSight: false,
  });
  assert.deepEqual(s().owned, { char_002_amiya: 4 }, "import is sanitized");
  assert.equal(s().artMode, "base");
  s().resetAll();
  s().setShowFutureSight(false);
  s().setArtMode("base");
}

function sampleBox(): ArkBox {
  const amiya = getOperatorById("char_002_amiya")!;
  return {
    owned: { char_002_amiya: 6, char_003_kalts: 1, char_4000_jnight: 3 },
    activeArt: { char_002_amiya: amiya.arts[amiya.arts.length - 1].k },
    artMode: "e2",
    showFutureSight: true,
  };
}

function testShareRoundTrip(): void {
  const box = sampleBox();
  const token = encodeArkShare(box);
  assert.match(token, /^[A-Za-z0-9_-]+$/, "token is URL safe");
  assert.deepEqual(decodeArkShare(token), box);

  const empty: ArkBox = { owned: {}, activeArt: {}, artMode: "base", showFutureSight: false };
  assert.deepEqual(decodeArkShare(encodeArkShare(empty)), empty);

  // a full box (every operator at every potential) stays small enough for a URL
  const owned: ArkBox["owned"] = {};
  operators.forEach((operator, index) => {
    owned[operator.id] = ((index % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
  });
  const full: ArkBox = { owned, activeArt: {}, artMode: "base", showFutureSight: true };
  const fullToken = encodeArkShare(full);
  assert.deepEqual(decodeArkShare(fullToken), full);
  assert.ok(fullToken.length < 2000, `full box token is compact (${fullToken.length})`);

  // art choices survive; they are keyed by name, not position
  const withArt = encodeArkShare({
    ...box,
    activeArt: { char_002_amiya: "char_002_amiya_epoque-4" },
  });
  assert.equal(decodeArkShare(withArt)?.activeArt.char_002_amiya, "char_002_amiya_epoque-4");
}

function testShareRejectsGarbage(): void {
  const token = encodeArkShare(sampleBox());

  for (const bad of ["", "!!!", "AAAA", "not a token", token + "AA", token.slice(0, -3), "_".repeat(30000)]) {
    assert.equal(decodeArkShare(bad), null, `rejects ${JSON.stringify(bad.slice(0, 20))}`);
  }

  // wrong version byte
  const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
  bytes[0] = 99;
  const wrongVersion = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  assert.equal(decodeArkShare(wrongVersion), null);

  // operators that no longer exist are dropped instead of failing the whole link
  assert.equal(getOperatorByNumber(99999), undefined);
}

testDataIntegrity();
testNamesAndArtMode();
testSanitize();
testStoreLifecycle();
testShareRoundTrip();
testShareRejectsGarbage();

console.log("Arknights checks passed.");
