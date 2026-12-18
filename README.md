# r1999-roster

A quick tool for sharing your owned character Box as an image or URL
for ***Reverse: 1999***, ***Arknights*** and ***Wuthering Waves***. Use the tabs at the
top to switch between the games.

Based on [UnderLotus/r1999-roster](https://github.com/UnderLotus/r1999-roster)
(MIT).

**[繁體中文](README_tw.md)**

---

Tap a character to mark it as owned (0 Portray), tap again to increase Portray
(1 → 2 → … → 5). Use the − button on the top-left to decrease Portray;
decreasing from 0 un-owns the character. Click the clothing icon on the
top-right to switch skins (Default, Insight, Costumes).

Search works across all supported languages. If a character's name is missing
in the current language, the English name is shown as fallback.
The ID field accepts up to 20 characters, shown at the top-center of the
exported image. Next to the rarity filter is the default-portrait toggle,
switching the default skin between Initial and Insight. Use **Share URL** to
copy the current Box state without uploading data or requiring an account;
opening a shared link asks for confirmation before it replaces your current
Box.

Different servers are on different progressions, so the list defaults to the
global progress. The Future Sight button, at the top of the page, is for
users who want the latest CN-first characters.

---

## All tab

Shows all games on one page, one section per game in alphabetical order
(Arknights, Reverse: 1999, Wuthering Waves). Search, ownership and rarity filters, the language
switcher and Future Sight apply to every box at once, and cards work exactly like
in each game's own tab (same saved box). **Export JPG** first asks which games to
include (one checkbox per game; the choice is remembered, games with nothing owned are
disabled) and then makes one picture with them (owned cards only, following the filters
on screen). Share links stay in the game tabs.

---

## Arknights tab

Same idea as the Reverse: 1999 box, adapted to Arknights operators.

Tap an operator to mark it as owned (Potential 1), tap again to raise Potential
(2 → … → 6). Use the − button to lower it; lowering from Potential 1 un-owns the
operator. The shirt icon switches art (Elite 1/2, outfits, Amiya's other forms).

- Filters: search (all languages), owned/unowned, rarity ★1–★6, class and faction.
- **Default Art** switches every card between the base and the Elite 2 art
  (operators without Elite 2 art keep the base one).
- **Share URL** (`#ak=…`) and **Export JPG** work like in the other tab. Share
  links address operators by the number inside their ID, so they keep working when
  new operators are added.
- Operators and outfits that are only on the CN server are hidden until you turn
  on **Future Sight**.

The Arknights box is saved separately from the Reverse: 1999 one. Cards show the game's
skin illustration with its own background; where the art is transparent a backdrop
coloured by rarity (★6 orange, ★5 gold, ★4 purple, ★3 blue, ★2 green, ★1 grey) shows
through. Not-owned cards are greyscale.

### Updating the Arknights data

```bash
npm run build:arknights
```

Downloads the operator, skin and faction tables (CN/EN/JP/KR clients) into
`.cache/arknights`, writes `src/ak/data/arknights.json` and converts the art to
`public/assets/arknights/*.webp` (180×360; images that already exist are skipped).

Each card is the operator's close-up portrait laid over the matching piece of the skin
illustration, so Elite 2 and outfit art come with the skin's own background. Where
that piece lives inside the illustration is stored in
`scripts/data/arknights-crops.json`. After new operators appear, find their crops with
`pip install opencv-python numpy` and
`python3 scripts/locate-ak-crops.py --resource <ArknightsGameResource checkout>`
(only missing entries are searched), then run the builder. Art without a known crop
(mostly the plain Elite 0/1 art, which has no background) stays a transparent portrait.

Builder options: `--tables <dir>` to use tables you already have, `--resource <dir>` to
read the PNGs from a local checkout of ArknightsGameResource (folders `skin` and
`portrait`) instead of downloading them one by one, `--force` to rebuild every image.

---

## Wuthering Waves tab

Same idea for Resonators. Tap a Resonator to mark it as owned (Sequence 0, i.e. just
obtained), tap again to raise the resonance chain (Sequence 1 → … → 6). The **−**
button lowers it; lowering from Sequence 0 un-owns the Resonator.

- Filters: search (all languages), owned/unowned, rarity ★5/★4, element and weapon type.
- The Rover is one card per element, with a Female / Male art picker.
- **Share URL** (`#ww=…`) and **Export JPG** work like in the other tabs.
- Cards use the 256×256 head icons (no standing art is available from the data sources
  below), on a gold/purple rarity backdrop.
- There is no Future Sight: only released Resonators with an icon are listed.

The Wuthering Waves box is saved separately from the other games.

### Updating the Wuthering Waves data

```bash
npm run build:wuwa
```

Downloads the role table and the text maps (about 275 MB, five languages) into
`.cache/wuwa`, writes `src/ww/data/wuwa.json` and converts the icons to
`public/assets/wuwa/*.webp`. Options: `--tables <dir>` and `--images <dir>` to use local
checkouts of the two repositories below. Run it again when a new Resonator is released.

---

## Dev

```bash
npm install
npm run dev       # Start dev server
npm test          # Run script test suite
npm run build     # Production build
```

React + TypeScript + Vite + Zustand. The Reverse: 1999 data is refreshed with
`npm run update`; the Arknights data with `npm run build:arknights`; the Wuthering Waves
data with `npm run build:wuwa`.

---

## Credits

Character data, names, and images are sourced from:

- [CN Client Assets (myssal/Reverse-1999-CN-Asset)](https://github.com/myssal/Reverse-1999-CN-Asset) — character IDs, skin variants, and source images
- [UTTU](https://uttu.merui.net/) — supplemental character and skin IDs, names, and images
- [Global Client Unpack Data (St-Pavlov-Foundation/re1999-data-global)](https://github.com/St-Pavlov-Foundation/re1999-data-global) — official names in all five languages and release status
- [灰機 Wiki (res1999.huijiwiki.com)](https://res1999.huijiwiki.com)
- [Kornblume (windbow27/kornblume)](https://github.com/windbow27/kornblume)
- [wikiru (reverse1999.wikiru.jp)](https://reverse1999.wikiru.jp)
- [Reverse: 1999 Fandom Wiki](https://reverse1999.fandom.com)

Arknights data and art:

- [ArknightsAssets/ArknightsGamedata](https://github.com/ArknightsAssets/ArknightsGamedata) — operator, skin and faction tables (CN/EN/JP/KR), names and global release status
- [yuanyan3060/ArknightsGameResource](https://github.com/yuanyan3060/ArknightsGameResource) — skin illustrations and portraits

Wuthering Waves data and art:

- [Arikatsu/WutheringWaves_Data](https://github.com/Arikatsu/WutheringWaves_Data) — role table and multilingual text maps
- [ryanbenson/wuthering-waves-assets](https://github.com/ryanbenson/wuthering-waves-assets) — Resonator icons

All Reverse: 1999 character assets © Bluepoch Co., Ltd. All Arknights character
assets © Hypergryph. All Wuthering Waves character assets © Kuro Games. This is a
fan-made tool and is not affiliated with any of these companies.

---

MIT License
