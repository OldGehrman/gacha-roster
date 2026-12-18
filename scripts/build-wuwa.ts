/**
 * Wuthering Waves data + portrait builder.
 *
 * Reads the game's role table and text maps, writes `src/ww/data/wuwa.json`
 * and converts the resonator icons to `public/assets/wuwa/<key>.webp`.
 *
 *   npm run build:wuwa
 *   npm run build:wuwa -- --images /path/to/wuthering-waves-assets/images
 *   npm run build:wuwa -- --tables /path/with/the/json/tables
 *
 * Without --tables the files are downloaded into .cache/wuwa (the text maps are
 * about 55 MB per language). Without --images the icons are downloaded one by one.
 *
 * A resonator is only listed when it has an icon: the icon repository is updated
 * when a resonator is released, which keeps unreleased data-mined characters out.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_JSON = path.join(ROOT, "src/ww/data/wuwa.json");
const OUT_IMG_DIR = path.join(ROOT, "public/assets/wuwa");
const DEFAULT_CACHE = path.join(ROOT, ".cache/wuwa");

const DATA_BASE = "https://raw.githubusercontent.com/Arikatsu/WutheringWaves_Data/HEAD";
const IMAGE_BASE =
  "https://raw.githubusercontent.com/ryanbenson/wuthering-waves-assets/master/images";

/** text map folder -> app language */
const LANGS = {
  "zh-Hans": "zh-CN",
  "zh-Hant": "zh-TW",
  en: "en-US",
  ja: "ja-JP",
  ko: "ko-KR",
} as const;
type TextLang = keyof typeof LANGS;
const TEXT_LANGS = Object.keys(LANGS) as TextLang[];

type Names = Record<string, string>;

interface RawRole {
  Id: number;
  QualityId: number;
  RoleType: number;
  IsTrial: boolean;
  ElementId: number;
  WeaponType: number;
  Name: string;
}

interface TextEntry {
  Id: string;
  Content: string;
}

interface OutArt {
  /** file key (public/assets/wuwa/<k>.webp) */
  k: string;
  n?: Names;
}

interface OutResonator {
  id: string;
  /** 1 = newest */
  order: number;
  rarity: number;
  el: number;
  wp: number;
  names: Names;
  arts: OutArt[];
  def: string;
}

const GENDER_NAMES: Record<"female" | "male", Names> = {
  female: { "zh-CN": "女", "zh-TW": "女", "en-US": "Female", "ja-JP": "女性", "ko-KR": "여성" },
  male: { "zh-CN": "男", "zh-TW": "男", "en-US": "Male", "ja-JP": "男性", "ko-KR": "남성" },
};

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

async function ensureTables(dir: string): Promise<void> {
  const files: [string, string][] = [
    [path.join(dir, "roleinfo.json"), `${DATA_BASE}/BinData/role/roleinfo.json`],
    ...TEXT_LANGS.map((lang): [string, string] => [
      path.join(dir, `MultiText.${lang}.json`),
      `${DATA_BASE}/Textmaps/${lang}/multi_text/MultiText.json`,
    ]),
  ];
  for (const [file, url] of files) {
    if (existsSync(file)) continue;
    console.log(`downloading ${path.basename(file)}`);
    await downloadFile(url, file);
  }
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

/* ------------------------------ helpers ------------------------------ */

/** "Weapon Type: Sword" / "武器类型：迅刀" -> "Sword" / "迅刀" */
function afterColon(text: string): string {
  const match = /[:：]\s*(.+)$/.exec(text);
  return (match ? match[1] : text).trim();
}

/** URL/file-safe key from an English name: "Xiangli Yao" -> "xiangli-yao". */
function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "Xiangli Yao" -> "XiangliYao" (how the icon repository names its files). */
function stem(name: string): string {
  return name.replace(/[^A-Za-z0-9]/g, "");
}

async function readableImage(
  stems: string[],
  imagesDir: string | null,
  localFiles: Map<string, string> | null
): Promise<{ stem: string; input: string | Buffer } | null> {
  for (const candidate of stems) {
    if (localFiles) {
      const file = localFiles.get(candidate.toLowerCase());
      if (file) return { stem: candidate, input: path.join(imagesDir as string, file) };
      continue;
    }
    // some files in the icon repository are lower case after "Rover"
    for (const variant of new Set([candidate, candidate.replace(/^Rover(\w+?)(Female|Male)$/, (_, el: string, g: string) => `Rover${el.toLowerCase()}${g.toLowerCase()}`)])) {
      const response = await fetch(`${IMAGE_BASE}/${encodeURIComponent(variant)}.png`);
      if (response.ok) return { stem: candidate, input: Buffer.from(await response.arrayBuffer()) };
    }
  }
  return null;
}

/* -------------------------------- main -------------------------------- */

async function main(): Promise<void> {
  const tablesDir = path.resolve(argValue("--tables") ?? DEFAULT_CACHE);
  const imagesDir = argValue("--images") ? path.resolve(argValue("--images") as string) : null;

  await ensureTables(tablesDir);

  const roles = await readJson<RawRole[]>(path.join(tablesDir, "roleinfo.json"));
  const text = {} as Record<TextLang, Map<string, string>>;
  for (const lang of TEXT_LANGS) {
    const entries = await readJson<TextEntry[]>(path.join(tablesDir, `MultiText.${lang}.json`));
    text[lang] = new Map(entries.map((entry) => [entry.Id, entry.Content]));
  }

  const namesFor = (key: string): Names => {
    const names: Names = {};
    for (const lang of TEXT_LANGS) {
      const value = text[lang].get(key)?.trim();
      if (value) names[LANGS[lang]] = value;
    }
    return names;
  };

  const localFiles = imagesDir
    ? new Map((await readdir(imagesDir)).map((file) => [path.parse(file).name.toLowerCase(), file]))
    : null;

  // playable resonators, grouped by English name (the Rover has one id per gender)
  const playable = roles
    .map((role, index) => ({ role, index }))
    .filter(({ role }) => role.RoleType === 1 && !role.IsTrial);
  const groups = new Map<string, typeof playable>();
  for (const entry of playable) {
    const en = text["en"].get(entry.role.Name)?.trim() ?? entry.role.Name;
    groups.set(en, [...(groups.get(en) ?? []), entry]);
  }

  const resonators: OutResonator[] = [];
  const sources = new Map<string, string | Buffer>();
  const skipped: string[] = [];

  for (const [enName, members] of groups) {
    const first = members.reduce((a, b) => (a.role.Id <= b.role.Id ? a : b));
    const key = slug(enName);
    const rover = /^Rover/i.test(enName);

    const arts: OutArt[] = [];
    if (rover) {
      const element = afterColon(enName);
      for (const gender of ["female", "male"] as const) {
        const stemName = `Rover${element}${gender === "female" ? "Female" : "Male"}`;
        const image = await readableImage([stemName], imagesDir, localFiles);
        if (!image) continue;
        const artKey = `${key}-${gender}`;
        sources.set(artKey, image.input);
        arts.push({ k: artKey, n: GENDER_NAMES[gender] });
      }
    } else {
      const image = await readableImage([stem(enName)], imagesDir, localFiles);
      if (image) {
        sources.set(key, image.input);
        arts.push({ k: key });
      }
    }

    if (arts.length === 0) {
      skipped.push(`${first.role.Id} ${enName}`);
      continue;
    }

    resonators.push({
      id: String(first.role.Id),
      // the role table is appended in release order, so the last row is the newest
      order: Math.max(...members.map((m) => m.index)),
      rarity: first.role.QualityId,
      el: first.role.ElementId,
      wp: first.role.WeaponType,
      names: namesFor(first.role.Name),
      arts,
      def: arts[0].k,
    });
  }

  resonators.sort((a, b) => b.order - a.order);
  resonators.forEach((resonator, index) => (resonator.order = index + 1));

  const elements: Record<string, Names> = {};
  for (const id of new Set(resonators.map((r) => r.el))) {
    elements[id] = namesFor(`ElementInfo_${id}_Name`);
  }
  const weapons: Record<string, Names> = {};
  for (const id of new Set(resonators.map((r) => r.wp))) {
    const names = namesFor(`RoleProject_WeaponType0${id}`);
    weapons[id] = Object.fromEntries(Object.entries(names).map(([lang, name]) => [lang, afterColon(name)]));
  }

  /* ----------------------------- images ----------------------------- */

  await mkdir(OUT_IMG_DIR, { recursive: true });
  let converted = 0;
  let totalBytes = 0;
  for (const [key, input] of sources) {
    const dest = path.join(OUT_IMG_DIR, `${key}.webp`);
    await sharp(input).webp({ quality: 82, effort: 5 }).toFile(dest);
    totalBytes += (await stat(dest)).size;
    converted++;
  }

  await mkdir(path.dirname(OUT_JSON), { recursive: true });
  await writeFile(OUT_JSON, JSON.stringify({ elements, weapons, resonators }) + "\n");

  console.log(`resonators: ${resonators.length}  images: ${converted} (${(totalBytes / 1024).toFixed(0)} KB)`);
  if (skipped.length > 0) console.warn(`skipped (no icon yet): ${skipped.join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
