/** @file device.ts — Real notifications, biometrics, printing/sharing/mail, files, network, crypto, database key, backup key and AI key storage. */
import * as Notifications from 'expo-notifications';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import * as MailComposer from 'expo-mail-composer';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import NetInfo from '@react-native-community/netinfo';
import { paperPoints } from '../../domain/paper';
import { Directory, File, Paths } from 'expo-file-system';
import type {
  NotificationPort, BiometricsPort, DocumentOutputPort, FilePort, NetworkPort, CryptoPort, Clock, IdGenerator, BackupKeyPort, AiKeyPort, AccountStorePort, StoredAccount, BackupCredentialPort, KeyStorePort, MirrorPort,
} from '../ports';

const DB_KEY_NAME = 'fuxpost-db-key';

/**
 * Converts bytes to lowercase hex.
 * @param bytes Random bytes.
 */
const toHex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** Purely local notifications (work offline and after reboot). */
export const expoNotifications: NotificationPort = {
  /** Asks for permission only when the first reminder is saved. */
  async requestPermission() {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  },
  /** Schedules a notification at a date; data.letterId opens the letter on tap. */
  async schedule(at, title, body, letterId) {
    return Notifications.scheduleNotificationAsync({
      content: { title, body, data: { letterId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
  },
  /** Cancels a scheduled notification. */
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
};

/** Face ID / fingerprint with device credential fallback. */
export const expoBiometrics: BiometricsPort = {
  /** True when a biometric or a device lock (PIN, pattern, password) is set up on the phone. */
  async isAvailable() {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  },
  /** Shows the system prompt with the given text (the device lock is the fallback). */
  async authenticate(prompt: string) {
    return (await LocalAuthentication.authenticateAsync({ promptMessage: prompt })).success;
  },
};

/** System print dialog, PDF creation, share sheet and mail app. */
export const expoDocumentOutput: DocumentOutputPort = {
  /** Opens the system print dialog (AirPrint / Wi-Fi printer). */
  async printHtml(html, paper) {
    await Print.printAsync({ html, ...paperPoints(paper), orientation: paper.orientation === 'landscape' ? Print.Orientation.landscape : Print.Orientation.portrait });
  },
  /** Renders HTML to a PDF file and returns its URI. */
  async htmlToPdf(html, paper) {
    return (await Print.printToFileAsync({ html, ...paperPoints(paper) })).uri;
  },
  /** Opens the share sheet for a PDF. */
  async share(path, mime = 'application/pdf') {
    await Sharing.shareAsync(path, mime === 'application/pdf' ? { mimeType: mime, UTI: 'com.adobe.pdf' } : { mimeType: mime, UTI: 'public.data' });
  },
  /** Names of the files in the folder. */
  async listFolder(dirUri) {
    return new Directory(dirUri).list().filter((e): e is File => e instanceof File).map((f) => f.name);
  },
  /** Copies a file into the folder the user picked. */
  async saveFile(dirUri, name, path, mime) {
    const target = new Directory(dirUri).createFile(name, mime);
    await target.write(await new File(path).bytes());
  },
  /** Writes the PDF as a new file into the folder the user picked. */
  async savePdf(dirUri, name, pdfPath) {
    const target = new Directory(dirUri).createFile(name, 'application/pdf');
    await target.write(await new File(pdfPath).bytes());
  },
  /** Copies text to the clipboard. */
  async copyText(text) {
    await Clipboard.setStringAsync(text);
  },
  /** Writes the SVG to the cache and opens the share sheet ("Save to Files" etc.). */
  async saveSvg(name, svg) {
    const file = new File(Paths.cache, `${name}.svg`);
    if (file.exists) file.delete();
    file.create();
    file.write(svg);
    await Sharing.shareAsync(file.uri, { mimeType: 'image/svg+xml', UTI: 'public.svg-image', dialogTitle: `${name}.svg` });
  },
  /** Opens the mail app with subject and PDF attachment. */
  async email(to, subject, attachmentPath) {
    await MailComposer.composeAsync({ recipients: to ? [to] : [], subject, attachments: [attachmentPath] });
  },
};

/** Folder for page images in permanent app storage (the cache may be cleared by the system). */
const pagesDirectory = (): Directory => {
  const dir = new Directory(Paths.document, 'pages');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
};

/** Local files. */
export const expoFiles: FilePort = {
  /** Deletes a file if it exists. */
  async delete(path) {
    const f = new File(path);
    if (f.exists) f.delete();
  },
  /** Copies a scanned/imported image from the cache into app storage. */
  async persist(path) {
    const source = new File(path);
    const target = new File(pagesDirectory(), `${Crypto.randomUUID()}.${source.extension.replace('.', '') || 'jpg'}`);
    await source.copy(target);
    return target.uri;
  },
  /** Reads a file as bytes. */
  async read(path) {
    return new File(path).bytes();
  },
  /** Writes bytes as a new page image. */
  async write(name, data) {
    const target = new File(pagesDirectory(), name);
    if (target.exists) target.delete();
    target.create();
    await target.write(data);
    return target.uri;
  },
  /** Writes the bytes unchanged into the export folder of the app storage. */
  async writeRaw(name, data) {
    const dir = new Directory(Paths.document, 'exports');
    dir.create({ intermediates: true, idempotent: true });
    const target = new File(dir, name);
    if (target.exists) target.delete();
    target.create();
    await target.write(data);
    return target.uri;
  },
  /** Plain files are viewed as they are. */
  async view(path) {
    return path;
  },
  /** Nothing to clear for plain files. */
  async clearViews() {},
};

/** The phone's Wi-Fi IPv4 address, or null when not on Wi-Fi. */
export const wifiIpAddress = async (): Promise<string | null> => {
  const s = await NetInfo.fetch();
  return s.type === 'wifi' ? s.details?.ipAddress ?? null : null;
};

/** Connectivity via NetInfo. */
export const expoNetwork: NetworkPort = {
  /** True when the device has a usable connection. */
  async isOnline() {
    const s = await NetInfo.fetch();
    return Boolean(s.isConnected && s.isInternetReachable !== false);
  },
  /** Calls cb whenever the device comes back online. */
  onOnline(cb) {
    let wasOnline = true;
    return NetInfo.addEventListener((s) => {
      const online = Boolean(s.isConnected);
      if (online && !wasOnline) cb();
      wasOnline = online;
    });
  },
};

/** SHA-256 and random salts via expo-crypto. */
export const expoCrypto: CryptoPort = {
  /** Hex SHA-256 of a string. */
  sha256(s) {
    return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, s);
  },
  /** 16 random bytes as hex. */
  randomSalt() {
    return toHex(Crypto.getRandomBytes(16));
  },
  /** Cryptographically secure random bytes. */
  randomBytes(length) {
    return Crypto.getRandomBytes(length);
  },
};

const BACKUP_KEY_NAME = 'fuxpost-backup-key';

/**
 * Converts lowercase hex back to bytes.
 * @param hex Hex string.
 */
const fromHex = (hex: string): Uint8Array => new Uint8Array((hex.match(/../g) ?? []).map((b) => parseInt(b, 16)));

/** Backup key in the Keychain / Keystore (never synced to other devices). */
export const expoBackupKey: BackupKeyPort = {
  /** Returns the stored key or null. */
  async get() {
    const hex = await SecureStore.getItemAsync(BACKUP_KEY_NAME);
    return hex ? fromHex(hex) : null;
  },
  /** Stores the key. */
  async set(key) {
    await SecureStore.setItemAsync(BACKUP_KEY_NAME, toHex(key), { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  },
  /** Removes the key. */
  async clear() {
    await SecureStore.deleteItemAsync(BACKUP_KEY_NAME);
  },
};

const ACCOUNT_NAME = 'fuxpost-account';
const WEBDAV_PASSWORD_NAME = 'fuxpost-webdav-password';
const SECURE_OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** Local account (e-mail, password hash) in the Keychain / Keystore (never synced). */
export const expoAccountStore: AccountStorePort = {
  /** Returns the stored account or null. */
  async get() {
    const raw = await SecureStore.getItemAsync(ACCOUNT_NAME);
    return raw ? (JSON.parse(raw) as StoredAccount) : null;
  },
  /** Stores the account. */
  async set(account) {
    await SecureStore.setItemAsync(ACCOUNT_NAME, JSON.stringify(account), SECURE_OPTIONS);
  },
  /** Removes the account. */
  async clear() {
    await SecureStore.deleteItemAsync(ACCOUNT_NAME);
  },
};

/** WebDAV password of the backup in the Keychain / Keystore. */
export const expoBackupCredentials: BackupCredentialPort = {
  /** Returns the password or null. */
  async getWebDavPassword() {
    return SecureStore.getItemAsync(WEBDAV_PASSWORD_NAME);
  },
  /** Stores the password. */
  async setWebDavPassword(password) {
    await SecureStore.setItemAsync(WEBDAV_PASSWORD_NAME, password, SECURE_OPTIONS);
  },
  /** Removes the password. */
  async clear() {
    await SecureStore.deleteItemAsync(WEBDAV_PASSWORD_NAME);
  },
};

const AI_KEY_NAME = 'fuxpost-ai-key';

/** API key of the user's AI connection in the Keychain / Keystore (never synced; it goes into the backup only inside the encrypted snapshot). */
export const expoAiKey: AiKeyPort = {
  /** Returns the stored key or null. */
  async get() {
    return SecureStore.getItemAsync(AI_KEY_NAME);
  },
  /** Stores the key. */
  async set(key) {
    await SecureStore.setItemAsync(AI_KEY_NAME, key, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  },
  /** Removes the key. */
  async clear() {
    await SecureStore.deleteItemAsync(AI_KEY_NAME);
  },
};

/** Folder for the local copy of the encrypted backup files (the system backup brings it back after a reinstall; a second copy may live in the public folder, see composeMirror). */
const mirrorDirectory = (): Directory => {
  const dir = new Directory(Paths.document, 'fuxpost-mirror');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
};

/** Local mirror of the encrypted backup files. */
export const expoMirror: MirrorPort = {
  /** Writes (or replaces) one file. */
  async write(name, data) {
    const target = new File(mirrorDirectory(), name);
    if (target.exists) target.delete();
    target.create();
    await target.write(data);
  },
  /** Returns the bytes of a file or null. */
  async read(name) {
    const f = new File(mirrorDirectory(), name);
    return f.exists ? f.bytes() : null;
  },
  /** Lists the file names. */
  async list() {
    return mirrorDirectory().list().filter((e): e is File => e instanceof File).map((f) => f.name);
  },
  /** Deletes one file. */
  async remove(name) {
    const f = new File(mirrorDirectory(), name);
    if (f.exists) f.delete();
  },
  /** Deletes all files. */
  async clear() {
    for (const e of mirrorDirectory().list()) e.delete();
  },
  /** Returns the last change of a file in ms, or null. */
  async modifiedAt(name) {
    const f = new File(mirrorDirectory(), name);
    return f.exists ? f.modificationTime ?? null : null;
  },
};

/** Folder for temporary readable copies of encrypted page images. */
const viewsDirectory = (): Directory => {
  const dir = new Directory(Paths.cache, 'fuxpost-views');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
};

/** Temporary readable copies of encrypted page images; removed when the app locks. */
export const expoViewCache = {
  /** Writes a readable copy and returns its path. */
  async writeView(name: string, data: Uint8Array): Promise<string> {
    const target = new File(viewsDirectory(), name);
    if (target.exists) target.delete();
    target.create();
    await target.write(data);
    return target.uri;
  },
  /** Deletes all readable copies. */
  async clearViews(): Promise<void> {
    for (const e of viewsDirectory().list()) e.delete();
  },
};

/** Database key in the hardware-backed Keychain / Keystore (created once, 256 bits). */
export const expoKeyStore: KeyStorePort = {
  /** Returns the stored key or creates a new one. */
  async getOrCreateDbKey() {
    const existing = await SecureStore.getItemAsync(DB_KEY_NAME);
    if (existing) return existing;
    const key = toHex(Crypto.getRandomBytes(32));
    await SecureStore.setItemAsync(DB_KEY_NAME, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    return key;
  },
};

/** Real wall clock. */
export const systemClock: Clock = {
  /** Current time. */
  now: () => new Date(),
};

/** Random UUIDs. */
export const uuidIds: IdGenerator = {
  /** New UUID v4. */
  next: () => Crypto.randomUUID(),
};
