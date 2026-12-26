import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.cwd();
const src = join(root, 'src');

if (!existsSync(src)) {
  console.log('Todavía no hay carpeta src/: nada que revisar.');
  process.exit(0);
}

const files = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();

const problems = [];
const report = (file, line, message) => problems.push(`${file}${line ? ':' + line : ''}   ${message}`);

const HEX = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/;
const COLOR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/;
const REM = /(?<![\w-])\d*\.?\d+rem\b/;
const COPIED_TOKEN = /--(?!nt-sys-)[a-z-]+-(space|size|font-weight|line-height|radius|border-width|opacity|tint|scale|duration|layer|shadow)-([0-9]+|full|screen|regular|medium|semibold)(?=\s*:)/;
const PX = /(?<![\w-])(?!0px)\d*\.?\d+px\b/;

for (const file of files) {
  const inApp = file.startsWith('src/app/');
  const isStyle = /\.(scss|css)$/.test(file);

  if (inApp && isStyle) {
    report(file, 0, 'no puede haber estilos en src/app: va en src/styles');
    continue;
  }
  if (!/\.(scss|css|ts|html)$/.test(file) || file.endsWith('.spec.ts')) continue;
  if (file.endsWith('/_variables.scss')) continue;

  const needsTokens = /^src\/styles\/s0[456]_/.test(file);

  readFileSync(join(root, file), 'utf8').split(/\r?\n/).forEach((text, index) => {
    const line = index + 1;
    if (inApp && /\bstyleUrls?\s*:|\bstyles\s*:\s*[[`'"]|\sstyle="/.test(text)) {
      report(file, line, 'estilo dentro de un componente');
    }
    const code = text.replace(/\b(?:xlink:)?href="#[^"]*"/g, '');
    const color = code.match(HEX) ?? code.match(COLOR_FUNCTION);
    const isThemeColor = file === 'src/index.html' && code.includes('theme-color');
    if (color && !isThemeColor && !/^src\/styles\/.*_typography\.scss$/.test(file)) {
      report(file, line, `color escrito a mano: ${color[0]}`);
    }
    if (isStyle && COPIED_TOKEN.test(code)) {
      report(file, line, `token de bloque que copia uno de sistema: ${code.match(COPIED_TOKEN)[0]}`);
    }
    if (isStyle && REM.test(code)) {
      report(file, line, `no se usa rem: ${code.match(REM)[0]}`);
    }
    const isScreenReaderOnly = /_g-typography\.scss$/.test(file) && /(inline|block)-size:\s*1px\s*!important/.test(code);
    if (needsTokens && !isScreenReaderOnly && PX.test(code)) {
      report(file, line, `medida escrita a mano: ${code.match(PX)[0]}`);
    }
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problema(s) de estilos. Las reglas están en schema/arch/styles.md.`);
  process.exit(1);
}
console.log('OK: los estilos cumplen las reglas.');
