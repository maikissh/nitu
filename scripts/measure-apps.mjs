import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

if (process.platform !== 'linux') {
  console.error('Solo está hecho para Linux.');
  process.exit(1);
}

const seconds = Number(process.argv[2] ?? 30);
if (!Number.isFinite(seconds) || seconds < 2) {
  console.error('Uso: node scripts/measure-apps.mjs [segundos, 2 o más]');
  process.exit(1);
}

const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local/share');
const ticksPerSecond = Number(execFileSync('getconf', ['CLK_TCK']).toString());

const apps = [
  {
    name: 'Nitu',
    isRoot: (command) => command.startsWith(join(dataHome, 'nitu-app/nitu')),
    isPart: (command) => command.includes('/WebKit'),
  },
  {
    name: 'Orca',
    isRoot: (command) => command.startsWith('/opt/Orca/'),
    isPart: (command) => command.startsWith('/opt/Orca/'),
  },
];

function read(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
}

function listProcesses() {
  const processes = new Map();
  for (const entry of readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue;
    const stat = read(`/proc/${entry}/stat`);
    if (!stat) continue;
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    processes.set(Number(entry), {
      parent: Number(fields[1]),
      ticks: Number(fields[11]) + Number(fields[12]),
      command: read(`/proc/${entry}/cmdline`).replaceAll('\0', ' '),
    });
  }
  return processes;
}

function processesOf(app, processes) {
  const found = new Set();
  const visit = (pid) => {
    for (const [child, info] of processes) {
      if (info.parent !== pid) continue;
      if (app.isPart(info.command)) found.add(child);
      visit(child);
    }
  };
  for (const [pid, info] of processes) {
    if (!app.isRoot(info.command)) continue;
    found.add(pid);
    visit(pid);
  }
  return [...found];
}

function memoryOf(pids) {
  return pids.reduce((total, pid) => {
    const match = read(`/proc/${pid}/smaps_rollup`).match(/^Pss:\s+(\d+)/m);
    return total + (match ? Number(match[1]) / 1024 : 0);
  }, 0);
}

function gpuClientsOf(pids) {
  const clients = new Map();
  for (const pid of pids) {
    let descriptors = [];
    try {
      descriptors = readdirSync(`/proc/${pid}/fdinfo`);
    } catch {
      continue;
    }
    for (const descriptor of descriptors) {
      const fields = Object.fromEntries(
        read(`/proc/${pid}/fdinfo/${descriptor}`)
          .split('\n')
          .filter((line) => line.startsWith('drm-'))
          .map((line) => line.split(':').map((part) => part.trim())),
      );
      if (!fields['drm-client-id']) continue;
      const nanoseconds = Object.entries(fields)
        .filter(([key, value]) => key.startsWith('drm-engine-') && value.endsWith(' ns'))
        .reduce((total, [, value]) => total + parseInt(value, 10), 0);
      clients.set(`${fields['drm-pdev']}:${fields['drm-client-id']}`, nanoseconds);
    }
  }
  return clients;
}

function takeSample() {
  const processes = listProcesses();
  return {
    time: process.hrtime.bigint(),
    apps: apps.map((app) => {
      const pids = processesOf(app, processes);
      return {
        count: pids.length,
        memory: memoryOf(pids),
        ticks: new Map(pids.map((pid) => [pid, processes.get(pid).ticks])),
        gpu: gpuClientsOf(pids),
      };
    }),
  };
}

function growth(before, after) {
  let total = 0;
  for (const [key, value] of after) {
    if (before.has(key)) total += value - before.get(key);
  }
  return total;
}

const samples = [takeSample()];
const end = Date.now() + seconds * 1000;
while (Date.now() < end) {
  await new Promise((done) => setTimeout(done, Math.min(2000, end - Date.now())));
  samples.push(takeSample());
}

const elapsed = Number(samples.at(-1).time - samples[0].time) / 1e9;

console.log(`Medido durante ${Math.round(elapsed)} s, sin contar shells ni agentes.\n`);
console.log('| App | Procesos | Memoria media | Memoria máxima | CPU (un núcleo) | GPU |');
console.log('| --- | --- | --- | --- | --- | --- |');

apps.forEach((app, index) => {
  const measured = samples.map((sample) => sample.apps[index]);
  if (measured.every((sample) => sample.count === 0)) {
    console.log(`| ${app.name} | No está abierta | | | | |`);
    return;
  }
  let ticks = 0;
  let gpu = 0;
  for (let step = 1; step < measured.length; step++) {
    ticks += growth(measured[step - 1].ticks, measured[step].ticks);
    gpu += growth(measured[step - 1].gpu, measured[step].gpu);
  }
  const memory = measured.map((sample) => sample.memory);
  const average = memory.reduce((total, value) => total + value, 0) / memory.length;
  const cpuShare = (ticks / ticksPerSecond / elapsed) * 100;
  const gpuShare = measured.at(-1).gpu.size ? `${((gpu / 1e9 / elapsed) * 100).toFixed(1)} %` : 'Sin dato';
  console.log(
    `| ${app.name} | ${measured.at(-1).count} | ${average.toFixed(0)} MB | ${Math.max(...memory).toFixed(0)} MB | ${cpuShare.toFixed(1)} % | ${gpuShare} |`,
  );
});

console.log('\nLa memoria es PSS. La GPU solo se lee de las que la publican en fdinfo (Intel y AMD, no NVIDIA).');
