"""Monta las capturas sobre el fondo verde. compose.py ORIGEN DESTINO"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
W, H = 3200, 2120
EDGE = (38, 109, 82)


def background():
    """Tres manchas de verde. Cada una es una máscara pequeña ampliada, con ruido contra las bandas."""
    image = Image.new('RGB', (W, H), (1, 25, 13))
    for cx, cy, rx, ry, color, force in (
        (0.22, 0.02, 0.55, 0.60, (22, 111, 74), 0.85),
        (0.95, 0.95, 0.50, 0.55, (22, 111, 74), 0.70),
        (0.55, 0.45, 0.60, 0.50, (9, 73, 44), 0.50),
    ):
        fade = Image.new('F', (320, 212))
        fade.putdata([
            255 * force * math.exp(-2 * (((x / 320 - cx) / rx) ** 2 + ((y / 212 - cy) / ry) ** 2))
            for y in range(212)
            for x in range(320)
        ])
        image.paste(color, (0, 0, W, H), fade.resize((W, H), Image.BICUBIC).convert('L'))
    noise = Image.effect_noise((W, H), 1).convert('RGB')
    return ImageChops.add(image, noise, 1, -128)


BACK = background()


def place(canvas, picture, x, y, width=None, radius=28):
    if width and width != picture.width:
        picture = picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS)
    w, h = picture.size
    big = Image.new('L', (w * 2, h * 2))
    ImageDraw.Draw(big).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), radius * 2, fill=255)
    mask = big.resize((w, h), Image.LANCZOS)
    shadow = Image.new('L', (W, H))
    shadow.paste(mask, (x, y + 36))
    shadow = shadow.filter(ImageFilter.GaussianBlur(48)).point(lambda v: v * 0.65)
    canvas.paste((0, 0, 0), (0, 0, W, H), shadow)
    canvas.paste(EDGE, (x - 2, y - 2, x + w + 2, y + h + 2), mask.resize((w + 4, h + 4), Image.LANCZOS))
    canvas.paste(picture, (x, y), mask)


def shot(name):
    return Image.open(src / f'{name}.png').convert('RGB')


def save(canvas, name):
    canvas.save(out / f'{name}.png', optimize=True)


def framed(name, picture):
    canvas = BACK.copy()
    place(canvas, shot(picture), 160, 160)
    save(canvas, name)


def detail(name, picture, box, scale, x, y):
    """La ventana detrás y, delante, una parte suya ampliada (box, en píxeles de la captura)."""
    canvas = BACK.copy()
    place(canvas, shot('ventana-oscura' if name == 'busqueda' else picture), 120, 140, 2400)
    piece = shot(picture).crop(box)
    place(canvas, piece, x, y, round(piece.width * scale), 24)
    save(canvas, name)


framed('principal', 'ventana-oscura')
framed('cambios', 'cambios')
framed('errores', 'errores')
framed('enviar-al-agente', 'enviar')
framed('issues', 'issues')
framed('markdown', 'markdown')
framed('worktrees', 'worktree')
framed('lenguajes', 'lenguajes')
canvas = BACK.copy()
place(canvas, shot('ventana-clara'), 760, 130, 2280)
place(canvas, shot('ventana-oscura'), 160, 565, 2280)
save(canvas, 'temas')
detail('busqueda', 'busqueda', (802, 422, 2078, 1378), 1.15, 1680, 860)
for name in ('ventana-oscura', 'ventana-clara', 'menu-agentes'):
    shot(name).save(out / f'{name}.png', optimize=True)
