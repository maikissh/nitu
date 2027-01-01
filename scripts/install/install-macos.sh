#!/bin/sh
# Instala la última versión de Nitu en macOS:
#   curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-macos.sh | sh
#
# Para las pruebas, NITU_INSTALL_FROM=<carpeta> instala desde esa carpeta, con SHA256SUMS y el .app.tar.gz, sin bajar
# nada. Solo junto a ella, NITU_TEST_APPLICATIONS=<carpeta> ocupa el lugar de /Applications.
#
# Todo va dentro de main, que se llama en la última línea: una descarga cortada no ejecuta nada.

main() {
    set -eu

    url=https://github.com/maikissh/nitu/releases/latest/download
    from=${NITU_INSTALL_FROM:-}
    system_apps=/Applications
    if [ -n "$from" ]; then
        system_apps=${NITU_TEST_APPLICATIONS:-/Applications}
    fi
    tmp=
    staging=
    target=

    lang=$(defaults read -g AppleLanguages 2>/dev/null | tr -d '()", \t' | sed '/^$/d' | head -n 1) || lang=
    [ -n "$lang" ] || lang=${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}

    [ "$(uname -s)" = Darwin ] ||
        fail "Este instalador es solo para macOS." "This installer is for macOS only."
    version=$(sw_vers -productVersion)
    major=${version%%.*}
    [ "$major" -ge 14 ] 2>/dev/null ||
        fail "Nitu necesita macOS 14 o posterior (tienes $version)." "Nitu needs macOS 14 or later (you have $version)."

    case $(uname -m) in
        arm64) arch=aarch64 ;;
        x86_64)
            arch=x64
            # Con Rosetta, uname dice x86_64 en un Apple Silicon.
            [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || true)" != 1 ] || arch=aarch64
            ;;
        *) fail "Procesador no compatible: $(uname -m)." "Unsupported processor: $(uname -m)." ;;
    esac

    check_closed

    trap cleanup EXIT
    trap 'exit 129' HUP
    trap 'exit 130' INT
    trap 'exit 143' TERM
    tmp=$(mktemp -d "${TMPDIR:-/tmp}/nitu.XXXXXX")

    say "Descargando Nitu..." "Downloading Nitu..."
    fetch SHA256SUMS
    # El nombre lleva la versión: Nitu_1.2.3_aarch64.app.tar.gz.
    line=$(awk -v end="_$arch.app.tar.gz" '
        { name = $2; sub(/^\*/, "", name) }
        name ~ /^Nitu_[0-9][0-9A-Za-z.+-]*_/ && substr(name, length(name) - length(end) + 1) == end {
            print $1, name; found++
        }
        END { exit found != 1 }
    ' "$tmp/SHA256SUMS") ||
        fail "SHA256SUMS no tiene la descarga para este Mac." "SHA256SUMS has no download for this Mac."
    sum=${line%% *}
    file=${line#* }

    fetch "$file"
    actual=$(shasum -a 256 "$tmp/$file" | awk '{ print $1 }')
    [ "$actual" = "$sum" ] ||
        fail "La descarga no coincide con su suma. No se ha cambiado nada." \
            "The download does not match its checksum. Nothing was changed."

    # Donde ya esté; si no está, en /Applications o, sin permiso, en ~/Applications.
    if [ -e "$system_apps/Nitu.app" ]; then
        dest=$system_apps
    elif [ -e "$HOME/Applications/Nitu.app" ] || [ ! -w "$system_apps" ]; then
        dest=$HOME/Applications
        mkdir -p "$dest"
    else
        dest=$system_apps
    fi
    [ -w "$dest" ] ||
        fail "No tienes permiso para escribir en $dest. No se ha cambiado nada." \
            "You cannot write to $dest. Nothing was changed."

    # Se descomprime en la carpeta de destino para que el cambio sea un renombrado.
    staging=$(mktemp -d "$dest/.nitu-install.XXXXXX")
    tar -xzf "$tmp/$file" -C "$staging" && [ -x "$staging/Nitu.app/Contents/MacOS/nitu" ] ||
        fail "La descarga no contiene Nitu. No se ha cambiado nada." \
            "The download does not contain Nitu. Nothing was changed."

    check_closed
    target=$dest/Nitu.app
    if [ -e "$target" ]; then
        mv "$target" "$staging/previous.app" ||
            fail "No se ha podido sustituir $target. No se ha cambiado nada." \
                "Could not replace $target. Nothing was changed."
    fi
    # Si esto falla, cleanup devuelve la anterior a su sitio.
    mv "$staging/Nitu.app" "$target" ||
        fail "No se ha podido instalar en $target." "Could not install to $target."

    say "Nitu está instalado en $target" "Nitu is installed in $target"
}

# say <español> <inglés>
say() {
    case $lang in
        es*) printf '%s\n' "$1" ;;
        *) printf '%s\n' "$2" ;;
    esac
}

fail() {
    say "$1" "$2" >&2
    exit 1
}

# Nitu Beta se ejecuta como nitu-dev. No se usa pgrep: en macOS no ve a sus antepasados, y esto puede lanzarse desde
# una terminal de Nitu.
check_closed() {
    processes=$(ps -A -o comm=)
    if printf '%s\n' "$processes" | awk -F/ '$NF == "nitu" { found = 1 } END { exit !found }'; then
        fail "Nitu está abierta. Ciérrala y vuelve a ejecutar la orden." \
            "Nitu is running. Quit it and run the command again."
    fi
}

# fetch <archivo>: lo deja en la carpeta temporal.
fetch() {
    if [ -n "$from" ]; then
        cp "$from/$1" "$tmp/$1"
    else
        curl --proto '=https' --proto-redir '=https' --tlsv1.2 -fsSL -o "$tmp/$1" "$url/$1"
    fi || fail "No se ha podido obtener $1." "Could not get $1."
}

cleanup() {
    if [ -n "$staging" ]; then
        if [ -n "$target" ] && [ -e "$staging/previous.app" ] && [ ! -e "$target" ]; then
            # Si no se puede devolver, se deja donde está: borrarla sería perderla.
            mv "$staging/previous.app" "$target" || {
                say "La versión anterior está en $staging/previous.app" \
                    "The previous version is in $staging/previous.app" >&2
                staging=
            }
        fi
        [ -z "$staging" ] || rm -rf "$staging"
    fi
    [ -z "$tmp" ] || rm -rf "$tmp"
}

main "$@"
