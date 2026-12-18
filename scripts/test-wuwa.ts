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
  import("../src/ww/data"),
  import("../src/ww/store"),
  import("../src/ww/share"),
]);
const { resonators, getResonatorById, getResonatorByNumber, resonatorNumber } = data;
const { useWwStore, sanitizeWwBox } = storeModule;
const { encodeWwShare, decodeWwShare } = shareModule;

import type { WwBox } from "../src/ww/store";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const s = () => useWwStore.getState();

const LANGS = ["zh-CN", "zh-TW", "en-US", "ja-JP", "ko-KR"] as const;

function testDataIntegrity(): void {
  assert.ok(resonators.length >= 50, "resonator list is populated");
  assert.equal(new Set(resonators.map((r) => r.id)).size, resonators.length, "unique ids");
  assert.equal(
    new Set(resonators.map((r) => resonatorNumber(r.id))).size,
    resonators.length,
    "id numbers are unique (share links rely on it)"
  );
  assert.deepEqual(
    resonators.map((r) => r.order),
    resonators.map((_, index) => index + 1),
    "order is 1..N, newest first"
  );

  for (const resonator of resonators) {
    assert.ok([4, 5].includes(resonator.rarity), `${resonator.id} rarity`);
    assert.ok(data.ELEMENT_IDS.includes(resonator.el), `${resonator.id} element`);
    assert.ok(data.WEAPON_IDS.includes(resonator.wp), `${resonator.id} weapon`);
    for (const lang of LANGS) {
      assert.ok(data.getResonatorName(resonator, lang), `${resonator.id} has a name in ${lang}`);
    }
    assert.ok(resonator.arts.some((art) => art.k === resonator.def), `${resonator.id} default art`);
    assert.equal(new Set(resonator.arts.map((a) => a.k)).size, resonator.arts.length);
    for (const art of resonator.arts) {
      assert.match(art.k, /^[A-Za-z0-9_-]+$/, `${art.k} is URL/file safe`);
      assert.ok(
        existsSync(path.join(root, "public/assets/wuwa", `${art.k}.webp`)),
        `image for ${art.k} exists`
      );
    }
  }

  for (const id of data.ELEMENT_IDS) {
    for (const lang of LANGS) assert.ok(data.getElementName(id, lang), `element ${id} ${lang}`);
  }
  for (const id of data.WEAPON_IDS) {
    for (const lang of LANGS) assert.ok(data.getWeaponName(id, lang), `weapon ${id} ${lang}`);
  }
  // every element and weapon type is used by someone, so no filter chip is dead
  assert.deepEqual([...new Set(resonators.map((r) => r.el))].sort(), data.ELEMENT_IDS);
  assert.deepEqual([...new Set(resonators.map((r) => r.wp))].sort(), data.WEAPON_IDS);
}

function testRover(): void {
  // each element of the Rover is one entry with a female / male art choice
  const rovers = resonators.filter((r) => r.arts.length === 2);
  assert.ok(rovers.length >= 3, "Rover variants have an art picker");
  assert.equal(new Set(rovers.map((r) => r.el)).size, rovers.length, "one Rover per element");
  for (const rover of rovers) {
    assert.ok(rover.arts.every((art) => art.n?.["en-US"]), "arts are labelled");
  }
  // names searchable across languages
  const searchable = data.getAllResonatorNames(rovers[0]);
  assert.ok(searchable.length >= 2);
}

function testSanitize(): void {
  const rover = resonators.find((r) => r.arts.length === 2)!;
  const other = resonators.find((r) => r.arts.length === 1)!;
  const first = resonators[0];

  const clean = sanitizeWwBox({
    owned: {
      [first.id]: 0, // sequence 0 is a valid owned state
      [other.id]: 6,
      [rover.id]: 3,
      nope: 2, // unknown resonator
      [resonators[2].id]: 7, // out of range
      [resonators[3].id]: 1.5, // not an integer
      [resonators[4].id]: "2", // wrong type
    },
    activeArt: {
      [rover.id]: rover.arts[1].k,
      [other.id]: rover.arts[0].k, // belongs to another resonator
    },
  });
  assert.deepEqual(clean.owned, { [first.id]: 0, [other.id]: 6, [rover.id]: 3 });
  assert.deepEqual(clean.activeArt, { [rover.id]: rover.arts[1].k });

  for (const junk of [null, undefined, 42, "x", [], { owned: [] }, { owned: null }]) {
    const result = sanitizeWwBox(junk);
    assert.deepEqual(result.owned, {});
    assert.deepEqual(result.activeArt, {});
  }
}

function testStoreLifecycle(): void {
  const id = resonators[0].id;
  const rover = resonators.find((r) => r.arts.length === 2)!;
  s().resetAll();

  s().activate(id);
  assert.equal(s().owned[id], 0, "first click owns at sequence 0");
  for (let i = 0; i < 10; i++) s().activate(id);
  assert.equal(s().owned[id], 6, "sequence is capped at 6");

  s().activate("nope");
  assert.equal(s().owned.nope, undefined, "unknown ids are ignored");

  s().activate(rover.id);
  s().setActiveArt(rover.id, rover.arts[1].k);
  s().setActiveArt(rover.id, resonators[0].def); // not the Rover's
  assert.equal(s().activeArt[rover.id], rover.arts[1].k);

  for (let i = 0; i < 6; i++) s().decrease(id);
  assert.equal(s().owned[id], 0, "decreasing stops at 0 before un-owning");
  s().decrease(id);
  assert.equal(s().owned[id], undefined, "decreasing from 0 un-owns");
  s().decrease(id); // no-op

  s().decrease(rover.id);
  assert.equal(s().owned[rover.id], undefined);
  assert.equal(s().activeArt[rover.id], undefined, "un-owning drops the chosen art");

  // resetAll clears the box but keeps preferences
  s().activate(id);
  s().setUserId("x".repeat(50));
  assert.equal(s().userId.length, 20, "user id is capped");
  s().resetAll();
  assert.deepEqual(s().owned, {});
  assert.equal(s().userId.length, 20);

  s().importBox({ owned: { [id]: 4, bad: 1 } as never, activeArt: {} });
  assert.deepEqual(s().owned, { [id]: 4 }, "import is sanitized");
  s().resetAll();
}

function sampleBox(): WwBox {
  const rover = resonators.find((r) => r.arts.length === 2)!;
  return {
    owned: {
      [resonators[0].id]: 0,
      [resonators[5].id]: 6,
      [resonators[20].id]: 3,
      [rover.id]: 2,
    },
    activeArt: { [rover.id]: rover.arts[1].k },
  };
}

function testShareRoundTrip(): void {
  const box = sampleBox();
  const token = encodeWwShare(box);
  assert.match(token, /^[A-Za-z0-9_-]+$/, "token is URL safe");
  assert.deepEqual(decodeWwShare(token), box);

  const empty: WwBox = { owned: {}, activeArt: {} };
  assert.deepEqual(decodeWwShare(encodeWwShare(empty)), empty);

  // sequence 0 must survive (it is "owned", not "missing")
  const zero = decodeWwShare(encodeWwShare({ owned: { [resonators[1].id]: 0 }, activeArt: {} }));
  assert.equal(zero?.owned[resonators[1].id], 0);

  const owned: WwBox["owned"] = {};
  resonators.forEach((resonator, index) => {
    owned[resonator.id] = (index % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  });
  const full: WwBox = { owned, activeArt: {} };
  const fullToken = encodeWwShare(full);
  assert.deepEqual(decodeWwShare(fullToken), full);
  assert.ok(fullToken.length < 1000, `full box token is compact (${fullToken.length})`);
}

function testShareRejectsGarbage(): void {
  const token = encodeWwShare(sampleBox());

  for (const bad of ["", "!!!", "AAAA", "not a token", token + "AA", token.slice(0, -3), "_".repeat(30000)]) {
    assert.equal(decodeWwShare(bad), null, `rejects ${JSON.stringify(bad.slice(0, 20))}`);
  }

  const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
  bytes[0] = 99;
  const wrongVersion = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  assert.equal(decodeWwShare(wrongVersion), null);

  assert.equal(getResonatorByNumber(99999999), undefined);
  assert.ok(getResonatorById(resonators[0].id));
}

testDataIntegrity();
testRover();
testSanitize();
testStoreLifecycle();
testShareRoundTrip();
testShareRejectsGarbage();

console.log("Wuthering Waves checks passed.");
