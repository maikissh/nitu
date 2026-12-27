import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'linux') {
  console.error('Instalar la Nitu de diario solo está hecho para Linux: en este sistema todavía no. No se ha tocado nada.');
  process.exit(1);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');
const appFolder = join(dataHome, 'nitu-app');
const executable = join(appFolder, 'nitu');
const desktopFile = join(dataHome, 'applications', 'nitu.desktop');

const build = spawnSync('npm', ['run', 'tauri', 'build', '--', '--no-bundle', '--config', 'src-tauri/tauri.daily.conf.json'], {
  cwd: root,
  stdio: 'inherit',
});

if (build.status !== 0) {
  console.error('\nLa compilación ha fallado. La Nitu instalada se queda como estaba.');
  process.exit(1);
}

const replace = (target, write) => {
  mkdirSync(dirname(target), { recursive: true });
  write(`${target}.new`);
  renameSync(`${target}.new`, target);
};

const install = (source, target, mode) =>
  replace(target, (path) => {
    copyFileSync(resolve(root, source), path);
    chmodSync(path, mode);
  });

const quoted = (path) => `"${path.replace(/["`$\\]/g, '\\$&').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`;

const target = resolve(root, process.env.CARGO_TARGET_DIR || join('src-tauri', 'target'));
install(join(target, 'release', 'nitu'), executable, 0o755);
for (const file of [join('lib', 'cli.mjs'), 'package.json', 'LICENSE']) {
  install(
    join('node_modules', 'typescript-language-server', file),
    join(appFolder, 'typescript-language-server', file),
    0o644,
  );
}
install(join('raw', 'marca', 'logo-n.svg'), join(dataHome, 'icons', 'hicolor', 'scalable', 'apps', 'nitu.svg'), 0o644);
install(join('src-tauri', 'icons', '128x128@2x.png'), join(dataHome, 'icons', 'hicolor', '256x256', 'apps', 'nitu.png'), 0o644);
replace(desktopFile, (path) =>
  writeFileSync(
    path,
    [
      '[Desktop Entry]',
      'Type=Application',
      'Name=Nitu',
      'Comment=Native IDE for Terminal Users',
      `Exec=${quoted(executable)}`,
      'Icon=nitu',
      'StartupWMClass=nitu',
      'Categories=Development;',
      '',
    ].join('\n'),
  ),
);

console.log(`\nNitu instalada en ${executable}`);
console.log('Es la que abre el menú de aplicaciones. Si Nitu estaba abierta, el cambio se ve al volver a abrirla.');
