#!/bin/bash
# Rehace las capturas de raw/caps/ con la Nitu instalada (npm run install:local) y una demo inventada.
#
#   scripts/caps/capture.sh [CARPETA]     por defecto, raw/caps
#
# Tarda unos 3 minutos. Todo va en pantallas virtuales y aislado: no toca la Nitu abierta, ni sus datos, ni la cuenta
# de Claude. Claude Code es el de verdad, pero le contesta claude-server.py. Solo sale a internet npm, por los lenguajes.
# Hace falta: Xvfb, xdotool, bwrap, ffmpeg, fish, git, node, python3 con Pillow y claude.
# Los clics van por posición: si cambia la pantalla de la app, se ajustan aquí. Son píxeles de una ventana de 2000×1250.
set -u
here=$(dirname "$(readlink -f "$0")")
repo=$(readlink -f "$here/../..")
out=$(readlink -m "${1:-$repo/raw/caps}")
nitu=${NITU:-$HOME/.local/share/nitu-app/nitu}
claude=${CLAUDE:-/opt/claude-code/bin/claude}
[ -x "$claude" ] || claude=$(readlink -f "$(command -v claude)")

for program in Xvfb xdotool bwrap ffmpeg fish git node npm python3; do
  command -v $program >/dev/null || { echo "Falta $program."; exit 1; }
done
python3 -c 'import PIL' || exit 1
[ -x "$nitu" ] || { echo "No está Nitu en $nitu: npm run install:local"; exit 1; }
[ -x "$claude" ] || { echo 'No está Claude Code.'; exit 1; }

work=$(mktemp -d)
# Cierra solo lo que ha abierto este script, por su número de proceso.
finish() { cat "$work"/*.pid 2>/dev/null | xargs -r kill 2>/dev/null; sleep 1; rm -rf "$work"; }
trap finish EXIT

packages() {
  local name
  for name in typescript angular html css scss; do
    (
      mkdir -p "$work/packages/$name" && cd "$work/packages/$name" || exit 1
      cp "$repo/src-tauri/packages/$name"/package*.json . && npm ci --ignore-scripts --silent --no-audit --no-fund || exit 1
      # La versión con la que Nitu lo da por instalado.
      python3 - "$repo/src-tauri/src/language_packages.rs" "$name" >nitu-version <<'P'
import re, sys
text = open(sys.argv[1]).read()
print(re.search(r'id: "%s",.*?version: "([^"]+)"' % sys.argv[2], text, re.S)[1], end='')
P
    ) &
  done
  wait
}

open_app() { # IDIOMA TEMA
  local name=$1-$2 demo=$work/demo-$1-$2 data=/home/demo/.local/share/io.github.maikissh.nitu folder modules=()
  python3 "$here/build-demo.py" "$demo" $1 $2 || return 1
  Xvfb $DISPLAY -screen 0 2880x1800x24 -dpi 192 -ac -crtcs 1@2880x1800 >/dev/null 2>&1 &
  echo $! >"$work/$name-screen.pid"
  sleep 1
  for folder in faro faro-crew-limits faro-night-readings; do
    modules+=(--ro-bind "$repo/node_modules" /home/demo/projects/$folder/node_modules)
  done
  echo "demo:x:$(id -u):$(id -g)::/home/demo:/usr/bin/fish" >"$work/passwd"
  bwrap --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/bin /sbin --symlink usr/lib /lib --symlink usr/lib /lib64 \
    --ro-bind /etc/fonts /etc/fonts --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind-try /etc/ssl /etc/ssl \
    --ro-bind-try /etc/ca-certificates /etc/ca-certificates --ro-bind "$work/passwd" /etc/passwd \
    --proc /proc --dev /dev --tmpfs /tmp --ro-bind /tmp/.X11-unix /tmp/.X11-unix --dir /run/user/1000 \
    --bind "$demo" /home/demo --ro-bind "$here" /caps --ro-bind "$work/packages" $data/packages "${modules[@]}" \
    --ro-bind "$nitu" /opt/nitu/nitu --ro-bind "$claude" /opt/claude/claude \
    --unshare-all --die-with-parent --clearenv \
    --setenv HOME /home/demo --setenv USER demo --setenv LOGNAME demo --setenv SHELL /usr/bin/fish \
    --setenv PATH /caps/bin:/opt/claude:/usr/bin --setenv LANG C.UTF-8 --setenv TERM xterm-256color \
    --setenv COLORTERM truecolor --setenv fish_features no-query-term --setenv XDG_RUNTIME_DIR /run/user/1000 \
    --setenv DISPLAY $DISPLAY --setenv GDK_BACKEND x11 --setenv GDK_SCALE 2 --setenv NO_AT_BRIDGE 1 \
    --setenv ANTHROPIC_BASE_URL http://127.0.0.1:8399 --setenv ANTHROPIC_API_KEY sk-ant-demo-0000000000000000000000000000 \
    --setenv CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC 1 --setenv DISABLE_UPDATES 1 --setenv DISABLE_INSTALLATION_CHECKS 1 \
    --chdir /home/demo dbus-run-session -- sh -c 'python3 /caps/claude-server.py & exec /opt/nitu/nitu' \
    >"$work/$name.log" 2>&1 &
  echo $! >"$work/$name-app.pid"
  sleep 7
}

at() { xdotool mousemove $(($1 * 144 / 100)) $(($2 * 144 / 100)); sleep 0.15; }

act() { # acciones seguidas: click X Y, rclick X Y, type TEXTO, key TECLA, wait SEGUNDOS, shot NOMBRE
  while [ $# -gt 0 ]; do
    case $1 in
      click) at $2 $3; xdotool click 1; shift 3 ;;
      rclick) at $2 $3; xdotool click 3; shift 3 ;;
      type) xdotool type --delay 15 -- "$2"; shift 2 ;;
      key) xdotool key --clearmodifiers "$2"; shift 2 ;;
      wait) sleep $2; shift 2 ;;
      shot) ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -video_size 2880x1800 -i $DISPLAY -frames:v 1 "$shots/$2.png"; shift 2 ;;
      *) echo "Acción desconocida: $1"; return 1 ;;
    esac
    sleep 0.25
  done
}

ask() { act wait 3.5 click 1000 700 wait 0.4 type "$1" wait 0.5 key Return wait 0.8; }

agents() { # Un agente pregunta, otro trabaja, otro termina sin que se le mire y el último hace el cambio.
  local night limits health tide
  if [ $1 = es ]; then
    night='Las noches se saltan la medianoche, arréglalo' limits='Que cada tripulación elija su límite'
    health='Añade una ruta health' tide='Avisa a la tripulación si la marea está baja'
  else
    night='The night readings skip midnight, fix it' limits='Let each crew choose its own limit'
    health='Add a health route' tide='Warn the crew when the tide is too low'
  fi
  act click 150 327; ask "$night"
  act click 150 272; ask "$limits"
  act click 100 452; ask "$health"
  act click 100 218 wait 1 click 1290 600 wait 0.3 type "$tide" wait 0.5 key Return wait 1
  act click 1300 1080 wait 1.2 type 'npm test -s' key Return wait 6
}

break_code() { # Un error de TypeScript, otro de Angular y un aviso de SCSS, los tres de verdad.
  cd "$work/demo-$1/projects/faro/src/app/harbour-card" || return 1
  sed -i 's/sailingWindows }/sailingWindows, tideAlert }/; s/^}$/  readonly alert = computed<number>(() => tideAlert(this.harbour()));\n}/' harbour-card.ts
  sed -i 's|<h2>.*|&\n  <p class="card__alert">{{ harbour().title }}: {{ alert() }}:00</p>|' harbour-card.html
  sed -i 's|    color: tokens.$beacon;|    colr: tokens.$beacon;|' harbour-card.scss
}

record() { # IDIOMA TEMA PANTALLA
  export DISPLAY=:$3
  shots=$work/shots/$1
  mkdir -p "$shots"
  open_app $1 $2 && agents $1 || return 1
  if [ $2 = light ]; then
    act shot ventana-clara
  else
    act shot ventana-oscura click 1205 45 wait 0.8 shot menu-agentes key Escape
    act click 641 45 wait 1.2 shot markdown click 420 45 wait 0.5
    act key ctrl+shift+f wait 0.8 type tide wait 1.2 shot busqueda key Escape
    break_code $1-$2
    act click 660 500 click 1822 102 wait 3 click 1800 151 wait 1.5 shot cambios
    act click 1916 102 wait 1.5 click 1780 345 wait 0.8 shot issues
    act click 1869 102 wait 4 click 1800 346 wait 1.5 shot errores
    # Se envía dos veces: a la segunda, Claude enseña el texto entero.
    act rclick 1800 346 wait 0.5 click 1500 382 wait 1.5 rclick 1800 346 wait 0.5 click 1500 382 wait 1.5 shot enviar
    act click 313 102 wait 1 type feat/wind-map wait 0.4 shot worktree key Escape wait 0.3
    act click 240 102 wait 1 click 420 430 wait 1.2 shot lenguajes
  fi
  kill $(cat "$work/$1-$2-app.pid" "$work/$1-$2-screen.pid") 2>/dev/null
  rm -f "$work/$1-$2-app.pid" "$work/$1-$2-screen.pid"
}

packages
for theme in dark light; do
  record en $theme 77 &
  record es $theme 78 &
  wait
done
for locale in en es; do python3 "$here/compose.py" "$work/shots/$locale" "$out/$locale" & done
wait
echo "Capturas en $out"
