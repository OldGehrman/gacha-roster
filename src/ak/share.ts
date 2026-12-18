import { getOperatorByNumber, operatorNumber, POTENTIAL_MAX } from "./data";
import { sanitizeArkBox } from "./store";
import type { ArkBox } from "./store";
import type { PotentialLevel } from "./types";

/**
 * Share link payload, compact and without any server:
 *
 *   byte    version (1)
 *   byte    flags  (bit0 = Elite 2 default art, bit1 = Future Sight)
 *   varint  N owned operators, then N x varint((idDelta << 3) | (potential - 1))
 *   varint  M custom arts,     then M x [varint idDelta, varint keyLength, key bytes]
 *
 * Operators are addressed by the number inside their id (char_<number>_name),
 * so links keep working when new operators are added to the list.
 */

const VERSION = 1;
const MAX_TOKEN_LENGTH = 20_000;
const MAX_ENTRIES = 5_000;

export { AK_HASH_PREFIX } from "./hash";

function writeVarint(out: number[], value: number): void {
  let rest = value;
  while (rest >= 0x80) {
    out.push((rest & 0x7f) | 0x80);
    rest = Math.floor(rest / 128);
  }
  out.push(rest);
}

class Reader {
  private position = 0;
  constructor(private readonly bytes: Uint8Array) {}

  byte(): number {
    if (this.position >= this.bytes.length) throw new Error("eof");
    return this.bytes[this.position++];
  }

  varint(): number {
    let result = 0;
    let factor = 1;
    for (let i = 0; i < 5; i++) {
      const byte = this.byte();
      result += (byte & 0x7f) * factor;
      if ((byte & 0x80) === 0) return result;
      factor *= 128;
    }
    throw new Error("varint too long");
  }

  take(length: number): Uint8Array {
    if (this.position + length > this.bytes.length) throw new Error("eof");
    const slice = this.bytes.subarray(this.position, this.position + length);
    this.position += length;
    return slice;
  }

  get done(): boolean {
    return this.position === this.bytes.length;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function encodeArkShare(box: ArkBox): string {
  const owned = Object.entries(box.owned)
    .map(([id, potential]) => ({ num: operatorNumber(id), potential }))
    .filter((entry) => entry.num > 0)
    .sort((a, b) => a.num - b.num);

  const ownedNumbers = new Set(owned.map((entry) => entry.num));
  const customs = Object.entries(box.activeArt)
    .map(([id, key]) => ({ num: operatorNumber(id), key }))
    .filter((entry) => ownedNumbers.has(entry.num))
    .sort((a, b) => a.num - b.num);

  const out: number[] = [
    VERSION,
    (box.artMode === "e2" ? 1 : 0) | (box.showFutureSight ? 2 : 0),
  ];

  writeVarint(out, owned.length);
  let previous = 0;
  for (const { num, potential } of owned) {
    writeVarint(out, ((num - previous) << 3) | (potential - 1));
    previous = num;
  }

  writeVarint(out, customs.length);
  previous = 0;
  const encoder = new TextEncoder();
  for (const { num, key } of customs) {
    writeVarint(out, num - previous);
    previous = num;
    const bytes = encoder.encode(key);
    writeVarint(out, bytes.length);
    out.push(...bytes);
  }

  return toBase64Url(Uint8Array.from(out));
}

/** Returns null for anything that is not a valid share token. */
export function decodeArkShare(token: string): ArkBox | null {
  if (!token || token.length > MAX_TOKEN_LENGTH) return null;

  try {
    const reader = new Reader(fromBase64Url(token));
    if (reader.byte() !== VERSION) return null;
    const flags = reader.byte();

    const ownedCount = reader.varint();
    if (ownedCount > MAX_ENTRIES) return null;
    const owned: Record<string, PotentialLevel> = {};
    let num = 0;
    for (let i = 0; i < ownedCount; i++) {
      const packed = reader.varint();
      num += Math.floor(packed / 8);
      const potential = (packed % 8) + 1;
      if (potential > POTENTIAL_MAX) return null;
      const operator = getOperatorByNumber(num);
      if (operator) owned[operator.id] = potential as PotentialLevel;
    }

    const customCount = reader.varint();
    if (customCount > MAX_ENTRIES) return null;
    const activeArt: Record<string, string> = {};
    const decoder = new TextDecoder("utf-8", { fatal: true });
    num = 0;
    for (let i = 0; i < customCount; i++) {
      num += reader.varint();
      const key = decoder.decode(reader.take(reader.varint()));
      const operator = getOperatorByNumber(num);
      if (operator) activeArt[operator.id] = key;
    }

    if (!reader.done) return null;

    return sanitizeArkBox({
      owned,
      activeArt,
      artMode: flags & 1 ? "e2" : "base",
      showFutureSight: (flags & 2) !== 0,
    });
  } catch {
    return null;
  }
}
