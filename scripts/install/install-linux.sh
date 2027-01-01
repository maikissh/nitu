#!/bin/sh
# Instala la última versión de Nitu en Linux:
#   curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-linux.sh | sh
#
# Para las pruebas, NITU_INSTALL_FROM=<carpeta> instala desde esa carpeta, con SHA256SUMS y el AppImage, sin bajar
# nada.
#
# Los nombres del menú y del icono son los de scripts/install-local.mjs, y el AppImage ocupa el sitio de su programa:
# cada instalación sustituye a la otra. El nombre no lleva versión porque Nitu se actualiza sobre ese mismo archivo.
#
# Todo va dentro de main, que se llama en la última línea: una descarga cortada no ejecuta nada.

main() {
    set -eu

    url=https://github.com/maikissh/nitu/releases/latest/download
    from=${NITU_INSTALL_FROM:-}
    lang=${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}
    tmp=
    new=

    [ "$(uname -s)" = Linux ] ||
        fail "Este instalador es solo para Linux." "This installer is for Linux only."
    [ "$(uname -m)" = x86_64 ] ||
        fail "Procesador no compatible: $(uname -m). Nitu para Linux es solo para x86_64." \
            "Unsupported processor: $(uname -m). Nitu for Linux is x86_64 only."

    data=${XDG_DATA_HOME:-$HOME/.local/share}
    target=$data/nitu-app/nitu
    desktop=$data/applications/nitu.desktop
    icons=$data/icons/hicolor

    check_closed

    trap cleanup EXIT
    trap 'exit 129' HUP
    trap 'exit 130' INT
    trap 'exit 143' TERM
    tmp=$(mktemp -d "${TMPDIR:-/tmp}/nitu.XXXXXX")

    say "Descargando Nitu..." "Downloading Nitu..."
    fetch SHA256SUMS
    # El nombre lleva la versión: Nitu_1.2.3_amd64.AppImage.
    line=$(awk -v end="_amd64.AppImage" '
        { name = $2; sub(/^\*/, "", name) }
        name ~ /^Nitu_[0-9][0-9A-Za-z.+-]*_/ && substr(name, length(name) - length(end) + 1) == end {
            print $1, name; found++
        }
        END { exit found != 1 }
    ' "$tmp/SHA256SUMS") ||
        fail "SHA256SUMS no tiene la descarga para Linux." "SHA256SUMS has no download for Linux."
    sum=${line%% *}
    file=${line#* }

    fetch "$file"
    actual=$(sha256sum "$tmp/$file" | awk '{ print $1 }')
    [ "$actual" = "$sum" ] ||
        fail "La descarga no coincide con su suma. No se ha cambiado nada." \
            "The download does not match its checksum. Nothing was changed."

    # Los iconos salen del propio AppImage. Extraer no necesita FUSE.
    chmod 755 "$tmp/$file"
    (cd "$tmp" && "./$file" --appimage-extract 'usr/share/icons' >/dev/null 2>&1) &&
        [ -d "$tmp/squashfs-root/usr/share/icons/hicolor" ] ||
        fail "No se han podido sacar los iconos de la descarga. No se ha cambiado nada." \
            "Could not extract the icons from the download. Nothing was changed."

    check_closed
    # Se copia junto al destino para que el cambio sea un renombrado.
    mkdir -p "$data/nitu-app" "$data/applications"
    new=$target.new
    cp "$tmp/$file" "$new" && chmod 755 "$new" && mv -f "$new" "$target" ||
        fail "No se ha podido instalar en $target." "Could not install to $target."

    install_icons

    new=$desktop.new
    cat >"$new" <<ENTRY
[Desktop Entry]
Type=Application
Name=Nitu
Comment=Native IDE for Terminal Users
Exec=$(quoted "$target")
Icon=nitu
StartupWMClass=nitu
Categories=Development;
ENTRY
    mv -f "$new" "$desktop"

    say "Nitu está instalado en $target" "Nitu is installed in $target"
    check_fuse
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

# El AppImage instalado y su programa se llaman nitu; Nitu Beta, nitu-dev.
check_closed() {
    processes=$(ps -A -o comm=)
    if printf '%s\n' "$processes" | awk '$0 == "nitu" { found = 1 } END { exit !found }'; then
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

install_icons() {
    # El SVG que deja install:local taparía a los iconos de esta versión.
    rm -f "$icons/scalable/apps/nitu.svg"
    for icon in "$tmp"/squashfs-root/usr/share/icons/hicolor/*/apps/nitu.png \
        "$tmp"/squashfs-root/usr/share/icons/hicolor/*/apps/nitu.svg; do
        [ -f "$icon" ] || continue
        relative=${icon#"$tmp/squashfs-root/usr/share/icons/hicolor/"}
        mkdir -p "$icons/${relative%/*}"
        cp "$icon" "$icons/$relative"
        chmod 644 "$icons/$relative"
    done
}

# La ruta entre comillas, con los escapes de la especificación de los archivos .desktop.
quoted() {
    printf '"%s"' "$(printf '%s' "$1" | sed -e 's/["`$\\]/\\&/g' -e 's/\\/\\\\/g' -e 's/%/%%/g')"
}

# Los AppImage antiguos cargan libfuse.so.2; los nuevos solo usan fusermount.
check_fuse() {
    if head -c 1000000 "$target" | grep -q 'libfuse\.so\.2'; then
        libraries=$(ldconfig -p 2>/dev/null || /sbin/ldconfig -p 2>/dev/null || true)
        case $libraries in
            *libfuse.so.2*) ;;
            *)
                say "Para abrir Nitu falta FUSE 2. Instálalo con una de estas órdenes:" \
                    "Nitu needs FUSE 2 to open. Install it with one of these commands:"
                printf '  %s\n' "sudo apt install libfuse2    # Debian, Ubuntu (24.04+: libfuse2t64)" \
                    "sudo dnf install fuse-libs   # Fedora" \
                    "sudo pacman -S fuse2         # Arch"
                ;;
        esac
    elif ! command -v fusermount3 >/dev/null 2>&1 && ! command -v fusermount >/dev/null 2>&1; then
        say "Para abrir Nitu falta FUSE. Instálalo con una de estas órdenes:" \
            "Nitu needs FUSE to open. Install it with one of these commands:"
        printf '  %s\n' "sudo apt install fuse3   # Debian, Ubuntu" \
            "sudo dnf install fuse3   # Fedora" \
            "sudo pacman -S fuse3     # Arch"
    fi
}

cleanup() {
    [ -z "$new" ] || rm -f "$new"
    [ -z "$tmp" ] || rm -rf "$tmp"
}

main "$@"
