/** @file cloudRouter.ts — One BackupCloudPort that forwards every call to the provider chosen at that moment (Google Drive, folder, WebDAV). */
import type { BackupCloudPort, ProviderConfig, SwitchableCloud } from './ports';

/**
 * Creates the router.
 * @param select Returns the current provider; asked on every call.
 */
export const createCloudRouter = (select: () => BackupCloudPort): BackupCloudPort => ({
  signIn: () => select().signIn(),
  signOut: () => select().signOut(),
  signedInName: () => select().signedInName(),
  list: () => select().list(),
  upload: (name, data) => select().upload(name, data),
  download: (name) => select().download(name),
  remove: (name) => select().remove(name),
});

/** Providers the app can back up to: Google Drive, a SAF folder, a WebDAV server. */
type CloudProviders = {
  google: BackupCloudPort;
  folder: (uri: string) => BackupCloudPort;
  webdav: (cfg: { url: string; user: string; password: string }) => BackupCloudPort;
};

/**
 * The cloud port of the app: starts on Google Drive and switches with use().
 * @param providers The real providers.
 */
export const createSwitchableCloud = (providers: CloudProviders): SwitchableCloud => {
  let current: BackupCloudPort = providers.google;
  return {
    ...createCloudRouter(() => current),
    use(config: ProviderConfig) {
      if (config.provider === 'folder' && config.folderUri) current = providers.folder(config.folderUri);
      else if (config.provider === 'webdav' && config.webdavUrl) current = providers.webdav({ url: config.webdavUrl, user: config.webdavUser ?? '', password: config.webdavPassword ?? '' });
      else current = providers.google;
    },
  };
};
