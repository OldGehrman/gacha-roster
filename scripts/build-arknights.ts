/**
 * Arknights data + portrait builder.
 *
 * Reads the game tables (CN/EN/JP/KR clients), writes
 * `src/ak/data/arknights.json` and converts the art that is referenced to
 * `public/assets/arknights/<key>.webp` (180x360, the card shape).
 *
 * Two kinds of source art exist in ArknightsGameResource:
 *   portrait/<id>.png  a transparent 180x360 close-up of the operator
 *   skin/<id>b.png     the full illustration *with* its decorative background
 *
 * The card shows the close-up with the background behind it: the close-up's
 * position inside the full illustration is looked up in
 * scripts/data/arknights-crops.json (made by scripts/locate-ak-crops.py), that area
 * is cut out of the illustration and the sharp close-up is laid over it. Portraits
 * without a known position are used as they are.
 *
 *   npm run build:arknights
 *   npm run build:arknights -- --resource /path/to/ArknightsGameResource
 *   npm run build:arknights -- --tables /path/with/the/json/tables
 *
 * Without --tables the tables are downloaded into .cache/arknights.
 * Without --resource the needed art is downloaded one file at a time.
 * Add --force to rebuild images that already exist.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_JSON = path.join(ROOT, "src/ak/data/arknights.json");
const OUT_IMG_DIR = path.join(ROOT, "public/assets/arknights");
const DEFAULT_CACHE = path.join(ROOT, ".cache/arknights");

/** Kept up to date with every server; the Kengxxiao YoStar mirror lags months behind. */
const GAMEDATA_BASE = "https://raw.githubusercontent.com/ArknightsAssets/ArknightsGamedata/master";
const RESOURCE_BASE = "https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main";
const IMG_WIDTH = 180;
const IMG_HEIGHT = 360;
const CROPS_JSON = path.join(ROOT, "scripts/data/arknights-crops.json");
/** Matches worse than this (mean squared grey difference) are not trusted. */
const MAX_CROP_SCORE = 900;

const GAME_LANGS = ["zh_CN", "en_US", "ja_JP", "ko_KR"] as const;
type GameLang = (typeof GAME_LANGS)[number];
const APP_LANG: Record<GameLang, string> = {
  zh_CN: "zh-CN",
  en_US: "en-US",
  ja_JP: "ja-JP",
  ko_KR: "ko-KR",
};
const REPO_DIR: Record<GameLang, string> = {
  zh_CN: "cn",
  en_US: "en",
  ja_JP: "jp",
  ko_KR: "kr",
};
const TABLES = ["character_table", "skin_table", "handbook_team_table"] as const;

type Names = Record<string, string>;

interface RawChar {
  name?: string;
  rarity?: string | number;
  profession?: string;
  nationId?: string | null;
  mainPower?: { nationId?: string | null } | null;
  isNotObtainable?: boolean;
}

interface RawSkin {
  skinId: string;
  charId: string;
  tmplId?: string | null;
  portraitId?: string | null;
  displaySkin?: { skinName?: string | null } | null;
}

interface RawTeam {
  powerName?: string | null;
}

type ArtKind = "base" | "e1" | "e2" | "form" | "skin";

interface OutArt {
  /** file key (public/assets/arknights/<k>.webp) */
  k: string;
  t: ArtKind;
  n?: Names;
  /** false = only on the CN server */
  r?: false;
}

interface OutOperator {
  id: string;
  /** 1 = newest */
  order: number;
  rarity: number;
  cls: string;
  nation: string | null;
  released: boolean;
  names: Names;
  arts: OutArt[];
  def: string;
}

/* ----------------------------- args & io ----------------------------- */

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function downloadFile(url: string, dest: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, Buffer.from(await response.arrayBuffer()));
}

function tableUrl(table: string, lang: GameLang): string {
  return `${GAMEDATA_BASE}/${REPO_DIR[lang]}/gamedata/excel/${table}.json`;
}

async function ensureTables(dir: string): Promise<void> {
  for (const lang of GAME_LANGS) {
    for (const table of TABLES) {
      const file = path.join(dir, `${table}.${lang}.json`);
      if (existsSync(file)) continue;
      console.log(`downloading ${table}.${lang}`);
      await downloadFile(tableUrl(table, lang), file);
    }
  }
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

/** Run async jobs with a small concurrency limit. */
async function pool<T>(items: T[], limit: number, job: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await job(item);
    }
  });
  await Promise.all(workers);
}

/* ------------------------------ helpers ------------------------------ */

function parseRarity(value: string | number | undefined): number {
  if (typeof value === "number") return value + 1;
  const match = /TIER_(\d)/.exec(value ?? "");
  return match ? Number(match[1]) : 0;
}

/** URL/file-safe key for a portrait id (`#` and `+` are awkward in URLs). */
function fileKey(portraitId: string): string {
  return portraitId.replace(/#/g, "-").replace(/\+/g, "p").replace(/@/g, "_");
}

function classifyArt(skin: RawSkin, operatorId: string): ArtKind {
  if (skin.tmplId && skin.tmplId !== operatorId) return "form";
  if (skin.skinId === `${operatorId}#1`) return "base";
  if (skin.skinId === `${operatorId}#1+`) return "e1";
  if (skin.skinId === `${operatorId}#2`) return "e2";
  return "skin";
}

const KIND_ORDER: Record<ArtKind, number> = { base: 0, e1: 1, e2: 2, form: 3, skin: 4 };

function idNumber(id: string): number {
  const match = /^char_(\d+)_/.exec(id);
  return match ? Number(match[1]) : 0;
}

/* -------------------------------- main -------------------------------- */

async function loadResource(rel: string, resourceDir: string | null): Promise<Buffer | null> {
  if (resourceDir) {
    const file = path.join(resourceDir, rel);
    return existsSync(file) ? readFile(file) : null;
  }
  const url = `${RESOURCE_BASE}/${rel.split("/").map(encodeURIComponent).join("/")}`;
  const response = await fetch(url);
  return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
}

type Crops = Record<string, [number, number, number, number, number]>;

/** The close-up laid over its own piece of the skin illustration. */
async function buildArt(
  src: string,
  resourceDir: string | null,
  crops: Crops
): Promise<Buffer> {
  const portrait = await loadResource(`portrait/${src}.png`, resourceDir);
  if (!portrait) throw new Error("portrait not found");

  const box = crops[src];
  if (box && box[4] <= MAX_CROP_SCORE) {
    const skin = await loadResource(`skin/${src}b.png`, resourceDir);
    if (skin) {
      const { width = 0, height = 0 } = await sharp(skin).metadata();
      const left = Math.round(box[0]);
      const top = Math.round(box[1]);
      const w = Math.round(box[2]);
      const h = Math.round(box[3]);
      if (left >= -2 && top >= -2 && left + w <= width + 2 && top + h <= height + 2) {
        const x = Math.max(0, left);
        const y = Math.max(0, top);
        const area = await sharp(skin)
          .extract({
            left: x,
            top: y,
            width: Math.min(w, width - x),
            height: Math.min(h, height - y),
          })
          .resize(IMG_WIDTH, IMG_HEIGHT, { fit: "fill" })
          .png()
          .toBuffer();
        return sharp(area).composite([{ input: portrait }]).png().toBuffer();
      }
    }
  }
  return portrait;
}

async function main(): Promise<void> {
  const tablesDir = path.resolve(argValue("--tables") ?? DEFAULT_CACHE);
  const resourceDir = argValue("--resource")
    ? path.resolve(argValue("--resource") as string)
    : null;
  const portraitsDir = resourceDir ? path.join(resourceDir, "portrait") : null;
  const force = process.argv.includes("--force");
  const crops: Crops = existsSync(CROPS_JSON)
    ? JSON.parse(await readFile(CROPS_JSON, "utf8"))
    : {};

  await ensureTables(tablesDir);

  const chars = {} as Record<GameLang, Record<string, RawChar>>;
  const skins = {} as Record<GameLang, Record<string, RawSkin>>;
  const teams = {} as Record<GameLang, Record<string, RawTeam>>;
  for (const lang of GAME_LANGS) {
    chars[lang] = await readJson(path.join(tablesDir, `character_table.${lang}.json`));
    skins[lang] = (
      await readJson<{ charSkins: Record<string, RawSkin> }>(
        path.join(tablesDir, `skin_table.${lang}.json`)
      )
    ).charSkins;
    teams[lang] = await readJson(path.join(tablesDir, `handbook_team_table.${lang}.json`));
  }

  const available = portraitsDir
    ? new Set(await readdir(portraitsDir))
    : null; // null = every portrait is assumed downloadable

  const operators: OutOperator[] = [];
  const usedNations = new Set<string>();
  const missingArt: string[] = [];
  /** art key -> portrait id (source file name without extension) */
  const sources = new Map<string, string>();

  for (const [id, raw] of Object.entries(chars.zh_CN)) {
    if (!id.startsWith("char_") || raw.isNotObtainable) continue;

    const names: Names = {};
    for (const lang of GAME_LANGS) {
      const name = chars[lang][id]?.name?.trim();
      if (name) names[APP_LANG[lang]] = name;
    }

    const arts: OutArt[] = [];
    const seen = new Set<string>();
    for (const skin of Object.values(skins.zh_CN)) {
      if (skin.charId !== id || !skin.portraitId || seen.has(skin.portraitId)) continue;
      if (available && !available.has(`${skin.portraitId}.png`)) continue;
      seen.add(skin.portraitId);

      const kind = classifyArt(skin, id);
      const art: OutArt = { k: fileKey(skin.portraitId), t: kind };

      if (kind === "skin") {
        const skinNames: Names = {};
        for (const lang of GAME_LANGS) {
          const name = skins[lang][skin.skinId]?.displaySkin?.skinName?.trim();
          if (name) skinNames[APP_LANG[lang]] = name;
        }
        if (Object.keys(skinNames).length > 0) art.n = skinNames;
        // skins that the global client does not have yet
        if (!skins.en_US[skin.skinId]) art.r = false;
      }
      sources.set(art.k, skin.portraitId);
      arts.push(art);
    }

    if (arts.length === 0) {
      missingArt.push(id);
      continue;
    }
    arts.sort((a, b) => KIND_ORDER[a.t] - KIND_ORDER[b.t]);

    const nation = raw.mainPower?.nationId ?? raw.nationId ?? null;
    if (nation) usedNations.add(nation);

    const globalChar = chars.en_US[id];
    operators.push({
      id,
      order: 0,
      rarity: parseRarity(raw.rarity),
      cls: raw.profession ?? "UNKNOWN",
      nation,
      released: Boolean(globalChar && !globalChar.isNotObtainable),
      names,
      arts,
      def: (arts.find((a) => a.t === "base") ?? arts[0]).k,
    });
  }

  // newest first (ids grow with release date)
  operators.sort((a, b) => idNumber(b.id) - idNumber(a.id));
  operators.forEach((operator, index) => (operator.order = index + 1));

  const nations: Record<string, Names> = {};
  for (const nation of [...usedNations].sort()) {
    const nationNames: Names = {};
    for (const lang of GAME_LANGS) {
      const name = teams[lang][nation]?.powerName?.trim();
      if (name) nationNames[APP_LANG[lang]] = name;
    }
    nations[nation] = nationNames;
  }

  /* ----------------------------- images ----------------------------- */

  await mkdir(OUT_IMG_DIR, { recursive: true });
  const jobs = [...sources].map(([key, src]) => ({ key, src }));

  let converted = 0;
  let skipped = 0;
  let totalBytes = 0;
  const failures: string[] = [];

  await pool(jobs, 8, async ({ src, key }) => {
    const dest = path.join(OUT_IMG_DIR, `${key}.webp`);
    if (!force && existsSync(dest)) {
      skipped++;
      const { size } = await stat(dest);
      totalBytes += size;
      return;
    }
    try {
      const input = await buildArt(src, resourceDir, crops);
      await sharp(input).webp({ quality: 74, effort: 4 }).toFile(dest);
      const { size } = await stat(dest);
      totalBytes += size;
      converted++;
    } catch (error) {
      failures.push(`${src}: ${(error as Error).message}`);
    }
  });

  if (failures.length > 0) {
    console.error(`FAILED images (${failures.length}):\n${failures.slice(0, 20).join("\n")}`);
    process.exitCode = 1;
    return;
  }

  await mkdir(path.dirname(OUT_JSON), { recursive: true });
  await writeFile(OUT_JSON, JSON.stringify({ nations, operators }) + "\n");

  const released = operators.filter((o) => o.released).length;
  console.log(
    `operators: ${operators.length} (global ${released}, CN-only ${operators.length - released})`
  );
  console.log(`arts: ${jobs.length}  converted: ${converted}  already there: ${skipped}`);
  console.log(`images total: ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
  if (missingArt.length > 0) console.warn(`operators without art: ${missingArt.join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
