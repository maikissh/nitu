import { invoke } from '@tauri-apps/api/core';

import { LanguageId, PackageState } from '../../models';

export type InstallResult = 'installed' | 'cancelled';

export function readLanguagePackages(): Promise<PackageState[]> {
  return invoke<PackageState[]>('language_packages');
}

export function installLanguage(language: LanguageId): Promise<InstallResult> {
  return invoke<InstallResult>('install_language', { language });
}

export function cancelLanguageInstall(language: LanguageId): Promise<void> {
  return invoke('cancel_language_install', { language });
}

export function removeLanguage(language: LanguageId): Promise<void> {
  return invoke('remove_language', { language });
}
