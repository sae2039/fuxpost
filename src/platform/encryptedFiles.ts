/** @file encryptedFiles.ts — A FilePort that keeps page images encrypted on the phone (AES-256-GCM with the data key); readable copies exist only while a picture is shown. */
import { decryptFile, encryptFile } from '../domain/fileCrypto';
import type { FilePort } from './ports';

const NONCE_LENGTH = 12;
const SUFFIX = '.enc';

/** Where the temporary readable copies go (cache folder in the app, a map in tests). */
type ViewCache = { writeView(name: string, data: Uint8Array): Promise<string>; clearViews(): Promise<void> };

/**
 * Wraps a file port so everything it stores is encrypted.
 * @param inner Plain file port. @param key 32-byte data key. @param random Random bytes for the nonces. @param cache Temporary readable copies.
 */
export const createEncryptedFiles = (inner: FilePort, key: Uint8Array, random: (length: number) => Uint8Array, cache: ViewCache): FilePort => {
  /**
   * Encrypts and stores bytes under a name with the suffix.
   * @param name File name. @param plain Content.
   */
  const store = (name: string, plain: Uint8Array): Promise<string> => inner.write(name.endsWith(SUFFIX) ? name : `${name}${SUFFIX}`, encryptFile(key, random(NONCE_LENGTH), plain));
  return {
    delete: (path) => inner.delete(path),
    /** Copies a scan into app storage, encrypted. */
    async persist(path) {
      const name = `${path.split('/').pop() ?? 'page'}`.replace(/\.[^.]*$/, '') || 'page';
      return store(`${name}-${bytesId(random(6))}`, await inner.read(path));
    },
    /** Reads and decrypts. */
    async read(path) {
      return decryptFile(key, await inner.read(path));
    },
    write: (name, data) => store(name, data),
    /** Files that leave the phone are not wrapped in the device key. */
    writeRaw: (name, data) => inner.writeRaw(name, data),
    /** A readable temporary copy of an encrypted file. */
    async view(path) {
      return cache.writeView(`${path.split('/').pop() ?? 'page'}.jpg`, decryptFile(key, await inner.read(path)));
    },
    clearViews: () => cache.clearViews(),
  };
};

/**
 * Short hex id from random bytes.
 * @param bytes Random bytes.
 */
const bytesId = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
