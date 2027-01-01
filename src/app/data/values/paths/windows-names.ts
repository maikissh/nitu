const FORBIDDEN = /[<>:"|?*\\/\p{Cc}]/gu;
const RESERVED = /^(con|prn|aux|nul|(com|lpt)[1-9¹²³]) *(?=\.|$)/i;

export function windowsFolderName(wanted: string): string {
  return wanted
    .replace(FORBIDDEN, '-')
    .replace(/[. ]+$/, (ending) => '-'.repeat(ending.length))
    .replace(RESERVED, (stem) => `${stem.trimEnd()}-`);
}
