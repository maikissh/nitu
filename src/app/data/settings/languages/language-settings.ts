import { AppData, LanguageId } from '../../models';
import { isLanguageId } from './languages';

export function addLanguages(data: AppData, languages: readonly LanguageId[]): AppData | null {
  const chosen = data.languages ?? [];
  const added = languages.filter((id) => isLanguageId(id) && !chosen.includes(id));
  return added.length ? { ...data, languages: [...chosen, ...new Set(added)] } : null;
}

export function removeLanguages(data: AppData, languages: readonly LanguageId[]): AppData | null {
  const chosen = data.languages ?? [];
  const kept = chosen.filter((id) => !languages.includes(id));
  return kept.length === chosen.length ? null : { ...data, languages: kept };
}

export function setLanguagesChosen(data: AppData): AppData {
  return { ...data, languagesChosen: true };
}

export function setAskErrorCheck(data: AppData, askErrorCheck: boolean): AppData | null {
  return typeof askErrorCheck === 'boolean' ? { ...data, askErrorCheck } : null;
}
