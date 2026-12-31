"""Crea la carpeta de usuario de la demo: proyectos, git, worktrees y datos de Nitu. build-demo.py CARPETA IDIOMA TEMA"""
import json, os, subprocess, sys
from pathlib import Path
home,locale,theme=Path(sys.argv[1]),sys.argv[2],sys.argv[3]
if home.exists(): sys.exit(f'{home} ya existe')
P=home/'projects'; F=P/'faro'
def w(p,t): p.parent.mkdir(parents=True,exist_ok=True); p.write_text(t.lstrip('\n'))
ENV={**os.environ,'GIT_CONFIG_GLOBAL':'/dev/null','GIT_CONFIG_SYSTEM':'/dev/null','GIT_AUTHOR_NAME':'demo','GIT_AUTHOR_EMAIL':'demo@example.com','GIT_COMMITTER_NAME':'demo','GIT_COMMITTER_EMAIL':'demo@example.com'}
def git(d,*a): subprocess.run(['git','-C',str(d),*a],check=True,env=ENV,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
w(F/'package.json','''
{
  "name": "faro",
  "version": "0.4.0",
  "private": true,
  "scripts": {
    "start": "ng serve",
    "test": "node --test --test-reporter=./tools/reporter.mjs"
  },
  "dependencies": {
    "@angular/common": "22.3.4",
    "@angular/core": "22.3.4",
    "@angular/platform-browser": "22.3.4"
  },
  "devDependencies": {
    "@angular/compiler-cli": "22.3.4",
    "typescript": "6.0.3"
  }
}
''')
w(F/'tsconfig.json','''
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "preserve",
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "importHelpers": true,
    "types": []
  },
  "angularCompilerOptions": {
    "strictTemplates": true
  },
  "include": ["src/**/*.ts"]
}
''')
w(F/'.gitignore','node_modules\ndist\n')
w(F/'src/main.ts','''
import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app';

bootstrapApplication(App);
''')
w(F/'src/styles.scss','''
@use 'tokens';

body {
  margin: 0;
  color: tokens.$ink;
  background: tokens.$fog;
}
''')
w(F/'src/_tokens.scss','''
$ink: #0b1f2a;
$fog: #f3f7f8;
$beacon: #f5a524;
$gap: 16px;
''')
w(F/'src/app/app.ts','''
import { Component, signal } from '@angular/core';

import { HarbourCard } from './harbour-card/harbour-card';
import { Harbour } from './forecast/forecast';
import { HARBOURS } from './forecast/harbours';

@Component({
  selector: 'app-root',
  imports: [HarbourCard],
  template: `
    @for (harbour of harbours(); track harbour.name) {
      <app-harbour-card [harbour]="harbour" />
    }
  `,
})
export class App {
  readonly harbours = signal<Harbour[]>(HARBOURS);
}
''')
w(F/'src/app/forecast/harbours.ts','''
import { Harbour } from './forecast';

export const HARBOURS: Harbour[] = [
  {
    name: 'Porto Vello',
    readings: [
      { hour: 6, wind: 9, tide: 1.4 },
      { hour: 7, wind: 11, tide: 1.7 },
      { hour: 8, wind: 18, tide: 2.1 },
    ],
  },
  {
    name: 'Punta Lucero',
    readings: [
      { hour: 6, wind: 14, tide: 0.9 },
      { hour: 7, wind: 12, tide: 1.3 },
      { hour: 8, wind: 10, tide: 1.8 },
    ],
  },
];
''')
FORECAST='''
export interface Reading {
  hour: number;
  wind: number;
  tide: number;
}

export interface Harbour {
  name: string;
  readings: Reading[];
}

export interface Window {
  from: number;
  to: number;
}

const MAX_WIND = 16;
const MIN_TIDE = 1.2;

/** Hours in which a small boat can leave. */
export function sailingWindows(harbour: Harbour): Window[] {
  const windows: Window[] = [];
  for (const { hour, wind, tide } of harbour.readings) {
    if (wind > MAX_WIND || tide < MIN_TIDE) {
      continue;
    }
    const last = windows.at(-1);
    if (last?.to === hour) {
      last.to = hour + 1;
    } else {
      windows.push({ from: hour, to: hour + 1 });
    }
  }
  return windows;
}
'''
w(F/'src/app/forecast/forecast.ts',FORECAST)
w(F/'src/app/harbour-card/harbour-card.ts','''
import { Component, computed, input } from '@angular/core';

import { Harbour, sailingWindows } from '../forecast/forecast';

@Component({
  selector: 'app-harbour-card',
  templateUrl: './harbour-card.html',
  styleUrl: './harbour-card.scss',
})
export class HarbourCard {
  readonly harbour = input.required<Harbour>();
  readonly windows = computed(() => sailingWindows(this.harbour()));
}
''')
w(F/'src/app/harbour-card/harbour-card.html','''
<article class="card">
  <h2>{{ harbour().name }}</h2>
  @for (window of windows(); track window.from) {
    <p>{{ window.from }}:00 – {{ window.to }}:00</p>
  } @empty {
    <p class="card__rough">Stay ashore today</p>
  }
</article>
''')
w(F/'src/app/harbour-card/harbour-card.scss','''
@use '../../tokens';

.card {
  display: grid;
  gap: tokens.$gap;
  padding: tokens.$gap;
  border-radius: 12px;

  &__rough {
    color: tokens.$beacon;
  }
}
''')
w(F/'docs/plan.md','''
# Tide alerts

Warn the crew **before** the tide is too low to leave the harbour.

## How it works

1. Read the next readings of each harbour.
2. Find the first hour under the `MIN_TIDE` limit.
3. Show it on the card, with the time left.

> Small boats need at least 1.2 m of water at the pier.

## Tasks

- [x] Group consecutive hours into sailing windows
- [x] Show the windows on the harbour card
- [ ] Add the alert to the forecast
- [ ] Let each crew choose its own limit

| Harbour | Lowest tide | Safe from |
| --- | --- | --- |
| Porto Vello | 1.4 m | 06:00 |
| Punta Lucero | 0.9 m | 07:00 |
''')
if locale=='es': w(F/'docs/plan.md','''
# Avisos de marea

Avisar a la tripulación **antes** de que la marea baje demasiado para salir del puerto.

## Cómo funciona

1. Leer las próximas mediciones de cada puerto.
2. Buscar la primera hora por debajo de `MIN_TIDE`.
3. Enseñarla en la tarjeta, con el tiempo que queda.

> Un barco pequeño necesita al menos 1,2 m de agua en el muelle.

## Tareas

- [x] Juntar las horas seguidas en ventanas de salida
- [x] Enseñar las ventanas en la tarjeta del puerto
- [ ] Añadir el aviso a la previsión
- [ ] Que cada tripulación elija su límite

| Puerto | Marea más baja | Seguro desde |
| --- | --- | --- |
| Porto Vello | 1,4 m | 06:00 |
| Punta Lucero | 0,9 m | 07:00 |
''')
w(F/'README.md','# faro\n\nTide and wind forecasts for small harbours.\n')
w(F/'test/forecast.test.mjs','''
import test from 'node:test';
import assert from 'node:assert/strict';

import { sailingWindows } from '../src/app/forecast/forecast.ts';

const harbour = (...readings) => ({
  name: 'Porto Vello',
  readings: readings.map(([hour, wind, tide]) => ({ hour, wind, tide })),
});

test('joins consecutive calm hours', () => {
  assert.deepEqual(sailingWindows(harbour([6, 9, 1.4], [7, 11, 1.7])), [{ from: 6, to: 8 }]);
});
test('skips hours with too much wind', () => {
  assert.deepEqual(sailingWindows(harbour([8, 18, 2.1])), []);
});
test('skips hours with a low tide', () => {
  assert.deepEqual(sailingWindows(harbour([6, 14, 0.9])), []);
});
''')
w(F/'tools/reporter.mjs','''
export default async function* reporter(events) {
  let passed = 0;
  for await (const { type, data } of events) {
    if (type === 'test:pass') {
      passed++;
      yield `\\x1b[32m✔\\x1b[0m ${data.name}\\n`;
    } else if (type === 'test:fail') {
      yield `\\x1b[31m✖ ${data.name}\\x1b[0m\\n`;
    }
  }
  yield `\\n\\x1b[32m${passed} passed\\x1b[0m\\n`;
}
''')
git(P,'init','-q','-b','main','faro'); git(F,'add','-A'); git(F,'commit','-qm','feat: show sailing windows on each harbour')
git(F,'remote','add','origin','https://github.com/demo/faro.git')
git(F,'worktree','add','-q','-b','feat/crew-limits',str(P/'faro-crew-limits'))
git(F,'worktree','add','-q','-b','fix/night-readings',str(P/'faro-night-readings'))
for d in ('faro','faro-crew-limits','faro-night-readings'): (P/d/'node_modules').mkdir()
for g in [*F.glob('.git/worktrees/*/gitdir'),P/'faro-crew-limits/.git',P/'faro-night-readings/.git']: g.write_text(g.read_text().replace(str(home.resolve()),'/home/demo'))
for n,f,t in (('lighthouse-api','pom.txt','api\n'),('dotfiles','config.fish','set -g fish_greeting\n')):
    w(P/n/f,t); git(P,'init','-q','-b','main',n); git(P/n,'add','-A'); git(P/n,'commit','-qm','chore: first version')
w(home/'.gitconfig','[user]\n\tname = demo\n\temail = demo@example.com\n[safe]\n\tdirectory = *\n')
w(home/'.config/fish/config.fish','''
set -g fish_greeting
set -g fish_autosuggestion_enabled 0
function fish_prompt
  set_color blue; echo -n (basename $PWD); set_color green; echo -n ' ❯ '; set_color normal
end
''')
H='/home/demo'
KEY='sk-ant-demo-0000000000000000000000000000'
dirs=['lighthouse-api','faro','faro-crew-limits','faro-night-readings']
w(home/'.claude.json',json.dumps({'hasCompletedOnboarding':True,'theme':'dark' if theme=='dark' else 'light','lastOnboardingVersion':'2.1.358','numStartups':20,'hasSeenAutoDefaultNudge':True,'hasResetAutoModeOptInForDefaultOffer':True,'customApiKeyResponses':{'approved':[KEY[-20:]],'rejected':[]},'projects':{f'{H}/projects/{d}':{'hasTrustDialogAccepted':True,'hasCompletedProjectOnboarding':True} for d in dirs}}))
w(home/'.claude/settings.json',json.dumps({'permissions':{'defaultMode':'acceptEdits','allow':['Read','Edit','Write','Bash(npm test)']},'theme':'dark' if theme=='dark' else 'light','spinnerTipsEnabled':False}))
w(home/'locale',locale)
board={'id':'B1','title':'Faro','todo':'c1','doing':'c2','done':'c3'}
ff=f'{H}/projects/faro'
def ag(i,cwd,**k): return {'kind':'terminal','id':i,'cwd':cwd,**k}
data={'version':1,'theme':theme,'locale':locale,'agentsChosen':True,'languagesChosen':True,'languages':['typescript','javascript','html','css','scss','angular'],
 'panelWidths':{'projects':17,'files':18},'reduceMotion':True,'editor':{'spellCheck':False},
 'agents':{a:{'hidden':True} for a in ['cursor','gemini','pi','antigravity','grok','qwen-code','kimi','dsh','zcode','muse','opencode2']},
 'projects':[
  {'path':ff,'color':'green','icon':'rocket','checkErrors':True,'issueBoard':board,'expanded':[f'{ff}/src',f'{ff}/src/app',f'{ff}/src/app/forecast',f'{ff}/src/app/harbour-card'],
   'tabs':[f'{ff}/src/app/forecast/forecast.ts',f'{ff}/docs/plan.md',ag('t1',ff,agent='claude',conversation='3f0c2b9e-7a41-4a53-9a0e-5d1f3c7b8e21'),ag('t2',ff,label='fish')],'activeTab':'t1',
   'zones':{'direction':'right','size':50,'first':{'id':'z1','tabs':[f'{ff}/src/app/forecast/forecast.ts',f'{ff}/docs/plan.md'],'active':f'{ff}/src/app/forecast/forecast.ts'},
     'second':{'direction':'down','size':68,'first':{'id':'z2','tabs':['t1'],'active':'t1'},'second':{'id':'z3','tabs':['t2'],'active':'t2'}}}},
  *[{'path':f'{H}/projects/{d}','worktreeOf':ff,'expanded':[f'{H}/projects/{d}/src'],'tabs':[ag(i,f'{H}/projects/{d}',agent='claude',conversation=c)],'activeTab':i} for d,i,c in (('faro-crew-limits','t5','3f0c2b9e-7a41-4a53-9a0e-5d1f3c7b8e22'),('faro-night-readings','t6','3f0c2b9e-7a41-4a53-9a0e-5d1f3c7b8e23'))],
  {'path':f'{H}/projects/lighthouse-api','color':'amber','icon':'server','tabs':[ag('t7',f'{H}/projects/lighthouse-api',agent='claude',conversation='3f0c2b9e-7a41-4a53-9a0e-5d1f3c7b8e24')],'activeTab':'t7'},
  {'path':f'{H}/projects/dotfiles','color':'violet','icon':'terminal','tabs':[],'activeTab':None}],
 'activeProject':ff}
D=home/'.local/share/io.github.maikissh.nitu'
w(D/'data.json',json.dumps(data)); w(D/'window.json','{"width":1440.0,"height":900.0,"maximized":false}')
(D/'packages').mkdir()
