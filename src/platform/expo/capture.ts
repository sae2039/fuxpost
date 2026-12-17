/** @file capture.ts — Real document camera, PDF/gallery import and on-device OCR (VisionKit / ML Kit, all local). */
import DocumentScanner from 'react-native-document-scanner-plugin';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import PdfThumbnail from 'react-native-pdf-thumbnail';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { ScannerPort, DocumentPickerPort, OcrPort } from '../ports';
import { estimateOcrConfidence } from '../../domain/ocrQuality';
import { File } from 'expo-file-system';
import { pickSaveFolder, pickSyncFolder } from './safAccess';
import { grantPublicMirror, hasPublicMirror, publicMirrorSupported } from './publicMirror';

const MAX_PAGES = 20;
/** Types the file picker offers when the user chooses a backup file. */
const BACKUP_FILE_TYPES = ['application/octet-stream', 'application/x-fuxpost-backup'];
const JPEG_QUALITY = 85;

/** Document camera with edge detection, perspective correction and auto shutter. */
export const expoScanner: ScannerPort = {
  /** Opens the native scanner and returns the page images (empty when cancelled). */
  async scan() {
    const res = await DocumentScanner.scanDocument({ maxNumDocuments: MAX_PAGES, croppedImageQuality: JPEG_QUALITY });
    return res.scannedImages ?? [];
  },
};

/** File and gallery import. */
export const expoDocumentPicker: DocumentPickerPort = {
  /** Picks a PDF and renders all its pages to images for OCR. */
  async pickPdf() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return null;
    const pages = await PdfThumbnail.generateAllPages(res.assets[0].uri, { quality: JPEG_QUALITY, maxWidth: 2000 });
    return pages.map((p) => p.uri);
  },
  /** Picks an exported backup file and returns its bytes. */
  async pickBackupFile() {
    // Backup files have no system type of their own: they are saved as binary files, so only those (and zip) are offered; the app then checks the name and the content.
    const res = await DocumentPicker.getDocumentAsync({ type: BACKUP_FILE_TYPES, copyToCacheDirectory: true });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return null;
    return { name: asset.name, bytes: await new File(asset.uri).bytes() };
  },
  /** Lets the user pick a folder for one save; keeps no permission. */
  pickSaveFolder: () => pickSaveFolder(),
  /** Lets the user pick the sync folder (Android). */
  pickBackupFolder: () => pickSyncFolder(),
  /** True on Android, where the public backup folder works. */
  publicFolderSupported: publicMirrorSupported,
  /** Asks once for the public backup folder. */
  grantPublicBackupFolder: grantPublicMirror,
  /** True when the public backup folder was granted. */
  hasPublicBackupFolder: hasPublicMirror,
  /** Picks one or more photos from the gallery. */
  async pickImage() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.85 });
    if (res.canceled) return null;
    return res.assets.map((a) => a.uri);
  },
};

/** On-device text recognition; the confidence is estimated from the text. */
export const expoOcr: OcrPort = {
  /** Recognises the text of one page image. */
  async recognize(imagePath: string) {
    const res = await TextRecognition.recognize(imagePath);
    return { text: res.text, confidence: estimateOcrConfidence(res.text) };
  },
};
