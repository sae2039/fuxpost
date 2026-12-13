/** @file backupBundle.ts — All backup files in one export file: "FXBUNDLE1", then per file [name length u16][name utf8][data length u32][data]. */
import { utf8ToBytes, bytesToUtf8 } from '@noble/ciphers/utils.js';
import { UserError } from './userError';

export type BundleFile = { name: string; data: Uint8Array };

const MAGIC = utf8ToBytes('FXBUNDLE1');

/**
 * Packs files into one byte array.
 * @param files Files with name and (already encrypted) content.
 */
export const packBundle = (files: BundleFile[]): Uint8Array => {
  const parts = files.map((f) => ({ name: utf8ToBytes(f.name), data: f.data }));
  const size = MAGIC.length + parts.reduce((n, p) => n + 2 + p.name.length + 4 + p.data.length, 0);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  out.set(MAGIC, 0);
  let at = MAGIC.length;
  for (const p of parts) {
    view.setUint16(at, p.name.length);
    out.set(p.name, at + 2);
    view.setUint32(at + 2 + p.name.length, p.data.length);
    out.set(p.data, at + 6 + p.name.length);
    at += 6 + p.name.length + p.data.length;
  }
  return out;
};

/**
 * Unpacks a bundle; throws a UserError for anything that is no complete bundle.
 * @param bytes File content.
 */
export const unpackBundle = (bytes: Uint8Array): BundleFile[] => {
  const invalid = () => new UserError('backup.bundleInvalid');
  if (bytes.length < MAGIC.length || MAGIC.some((b, i) => bytes[i] !== b)) throw invalid();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files: BundleFile[] = [];
  let at = MAGIC.length;
  while (at < bytes.length) {
    if (at + 2 > bytes.length) throw invalid();
    const nameLength = view.getUint16(at);
    if (at + 6 + nameLength > bytes.length) throw invalid();
    const dataLength = view.getUint32(at + 2 + nameLength);
    const start = at + 6 + nameLength;
    if (start + dataLength > bytes.length) throw invalid();
    files.push({ name: bytesToUtf8(bytes.slice(at + 2, at + 2 + nameLength)), data: bytes.slice(start, start + dataLength) });
    at = start + dataLength;
  }
  return files;
};
