import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  closeSync,
  copyFileSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, process.env.CARGO_TARGET_DIR || join('src-tauri', 'target'));

const build = (command, args) => {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error('\nLa compilación ha fallado. La Nitu instalada se queda como estaba.');
    process.exit(1);
  }
};

const installOnLinux = () => {
  const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share');
  const appFolder = join(dataHome, 'nitu-app');
  const executable = join(appFolder, 'nitu');
  const desktopFile = join(dataHome, 'applications', 'nitu.desktop');

  build('npm', ['run', 'tauri', 'build', '--', '--no-bundle', '--config', 'src-tauri/tauri.daily.conf.json']);

  const replace = (destination, write) => {
    mkdirSync(dirname(destination), { recursive: true });
    write(`${destination}.new`);
    renameSync(`${destination}.new`, destination);
  };

  const install = (source, destination, mode) =>
    replace(destination, (path) => {
      copyFileSync(resolve(root, source), path);
      chmodSync(path, mode);
    });

  const quoted = (path) => `"${path.replace(/["`$\\]/g, '\\$&').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`;

  install(join(target, 'release', 'nitu'), executable, 0o755);
  install(join('raw', 'svg', 'logo.svg'), join(dataHome, 'icons', 'hicolor', 'scalable', 'apps', 'nitu.svg'), 0o644);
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
};

const installedFolder = () => {
  const key = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Nitu';
  const { stdout } = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `[Console]::OutputEncoding = [Text.Encoding]::UTF8; (Get-ItemProperty -ErrorAction SilentlyContinue '${key}').InstallLocation`,
    ],
    { encoding: 'utf8' },
  );
  return stdout?.trim().replace(/^"|"$/g, '') || join(process.env.LOCALAPPDATA, 'Nitu');
};

const stateOf = (executable) => {
  try {
    closeSync(openSync(executable, 'r+'));
    return 'closed';
  } catch (error) {
    if (error.code === 'ENOENT') {
      return 'missing';
    }
    if (['EBUSY', 'EPERM', 'EACCES'].includes(error.code)) {
      return 'open';
    }
    throw error;
  }
};

const markedAsInstalled = (program) => {
  const unknown = '__TAURI_BUNDLE_TYPE_VAR_UNK';
  const position = program.indexOf(unknown);
  if (position >= 0) {
    program.write('__TAURI_BUNDLE_TYPE_VAR_NSS', position, 'latin1');
  } else if (!program.includes('__TAURI_BUNDLE_TYPE_VAR_NSS')) {
    throw new Error('No se ha encontrado la marca del tipo de instalación en nitu.exe. No se ha cambiado nada.');
  }
  return program;
};

const removeLeftovers = (folder) => {
  for (const name of readdirSync(folder).filter((file) => /^nitu\.exe\.(\d+\.old|new)$/.test(file))) {
    try {
      rmSync(join(folder, name), { force: true });
    } catch {
    }
  }
};

const replaceOpenProgram = (executable) => {
  const next = `${executable}.new`;
  const previous = `${executable}.${Date.now()}.old`;
  writeFileSync(next, markedAsInstalled(readFileSync(join(target, 'release', 'nitu.exe'))));
  renameSync(executable, previous);
  try {
    renameSync(next, executable);
  } catch (error) {
    renameSync(previous, executable);
    throw error;
  }
};

const installOnWindows = () => {
  build(process.execPath, [
    join(root, 'node_modules', '@tauri-apps', 'cli', 'tauri.js'),
    'build',
    '--config',
    'src-tauri/tauri.daily.conf.json',
    '--config',
    'src-tauri/tauri.release.conf.json',
    '--config',
    JSON.stringify({ bundle: { createUpdaterArtifacts: false } }),
    '--bundles',
    'nsis',
  ]);

  const folder = installedFolder();
  const executable = join(folder, 'nitu.exe');
  const state = stateOf(executable);
  if (state !== 'missing') {
    removeLeftovers(folder);
  }

  if (state === 'open') {
    replaceOpenProgram(executable);
    console.log(`\nNitu actualizada en ${folder}`);
    console.log('Estaba abierta y no se ha cerrado: el cambio se ve al volver a abrirla.');
    return;
  }

  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const architecture = process.arch === 'arm64' ? 'arm64' : 'x64';
  const installer = join(target, 'release', 'bundle', 'nsis', `Nitu_${version}_${architecture}-setup.exe`);
  const installed = spawnSync(installer, ['/S'], { stdio: 'inherit' });
  if (installed.status !== 0) {
    console.error(`\nEl instalador ha fallado (${installed.error?.message ?? `código ${installed.status}`}): ${installer}`);
    process.exit(1);
  }
  console.log(`\nNitu instalada en ${installedFolder()}`);
  console.log('Es la que abre el menú Inicio.');
};

const systems = { linux: installOnLinux, win32: installOnWindows };

if (!systems[process.platform]) {
  console.error('Instalar la Nitu de diario solo está hecho para Linux y Windows. No se ha tocado nada.');
  process.exit(1);
}

systems[process.platform]();
