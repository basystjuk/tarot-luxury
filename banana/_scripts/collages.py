"""Два колажі архетипів з підписами (шрифти сайту: Cormorant Garamond + Jost):
  out/collages/archetypes-originals.(png|jpg) — архетипи розмірів 1–9, оригінальні фото, ЄДИНИЙ масштаб;
  out/collages/archetypes-fun.(png|jpg)       — жартівливий варіант (чернетка), сітка 2×5.
Запуск: python3 _scripts/collages.py <banana_dir>
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

root = sys.argv[1]
FONTS = os.path.join(root, "_fonts")
OUT = os.path.join(root, "out", "collages")
os.makedirs(OUT, exist_ok=True)
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
A, ORDER, REP = d["archetypes"], d["order"], d["representative"]
TYPES_BY_CODE = {t["code"]: t for t in d.get("types", [])}

# палітра бренду (DESIGN_SYSTEM)
CREAM100, SAND200, SAND400 = (250, 247, 240), (232, 220, 197), (196, 169, 122)
WARM900, MUTED, GOLD500, GOLD400 = (28, 21, 18), (122, 106, 88), (184, 136, 58), (212, 168, 83)

_cache = {}
# Jost (як його вантажить сайт: сабсети latin+cyrillic) НЕ має українських і/ї/є/ґ.
# і/ї/І/Ї візуально тотожні латинським i/ï/I/Ï — беремо їх із самого Jost;
# є/ґ — з Avenir Next (найближчий системний геометричний гротеск із повною кирилицею).
SUBST = {"і": "i", "І": "I", "ї": "ï", "Ї": "Ï"}
AVENIR = "/System/Library/Fonts/Avenir Next.ttc"
AVENIR_IDX = {400: 7, 500: 5}


def font(family, size, weight=400, italic=False):
    """набір сабсетів одного шрифту (+ запасний для відсутніх гліфів); вага — через variable-вісь"""
    key = (family, size, weight, italic)
    if key not in _cache:
        fs = {}
        for sub in ("latin", "cyrillic"):
            name = f"{family}{'-italic' if italic else ''}-{sub}.woff2"
            f = ImageFont.truetype(os.path.join(FONTS, name), size)
            f.set_variation_by_axes([weight])
            fs[sub] = f
        fs["fallback"] = ImageFont.truetype(AVENIR, size, index=AVENIR_IDX.get(weight, 7)) if family == "jost" else None
        _cache[key] = fs
    return _cache[key]


_cov = {}


def has(f, ch):
    k = (id(f), ch)
    if k not in _cov:
        def r(t):
            im = Image.new("L", (int(f.size * 2.5), int(f.size * 2)), 0)
            ImageDraw.Draw(im).text((4, 4), t, font=f, fill=255)
            return im.tobytes()
        _cov[k] = r(ch) != r("\uffff")
    return _cov[k]


def runs(text, fs):
    out, cur, buf = [], None, ""
    for ch in text:
        if ch == " " and cur is not None:
            f, g = cur, ch
        elif has(fs["latin"], ch):
            f, g = fs["latin"], ch
        elif has(fs["cyrillic"], ch):
            f, g = fs["cyrillic"], ch
        elif ch in SUBST and has(fs["latin"], SUBST[ch]):
            f, g = fs["latin"], SUBST[ch]
        elif fs["fallback"] is not None and has(fs["fallback"], ch):
            f, g = fs["fallback"], ch
        else:
            f, g = fs["latin"], ch
        if f is not cur and buf:
            out.append((buf, cur)); buf = ""
        cur = f; buf += g
    if buf:
        out.append((buf, cur))
    return out


def text_w(text, pair, tracking=0):
    return sum(f.getlength(t) for t, f in runs(text, pair)) + tracking * max(0, len(text) - 1)


def draw_text(draw, xy, text, pair, fill, anchor="ls", tracking=0):
    """anchor: ls (ліво, базова лінія) | ms (центр) | rs (право)"""
    x, y = xy
    w = text_w(text, pair, tracking)
    if anchor[0] == "m": x -= w / 2
    elif anchor[0] == "r": x -= w
    for t, f in runs(text, pair):
        if tracking:
            for ch in t:
                draw.text((x, y), ch, font=f, fill=fill, anchor="ls"); x += f.getlength(ch) + tracking
        else:
            draw.text((x, y), t, font=f, fill=fill, anchor="ls"); x += f.getlength(t)
    return w


def ornament(draw, cx, y, w, color):
    """тонка лінія з ромбом посередині — фірмовий роздільник"""
    draw.line([(cx - w / 2, y), (cx - 14, y)], fill=color, width=2)
    draw.line([(cx + 14, y), (cx + w / 2, y)], fill=color, width=2)
    draw.polygon([(cx, y - 7), (cx + 7, y), (cx, y + 7), (cx - 7, y)], fill=color)


def header(draw, W, title, subtitle, y0=110):
    draw_text(draw, (W / 2, y0), title, font("cormorant", 96, 500), WARM900, anchor="ms")
    draw_text(draw, (W / 2, y0 + 62), subtitle, font("jost", 28, 400), MUTED, anchor="ms", tracking=1)
    ornament(draw, W / 2, y0 + 108, 520, SAND400)
    return y0 + 150


def caption(draw, x, y_mid, n, k, name_size=62, anchor="ls"):
    """номер · назва (uk) · ru / en; y_mid — візуальний центр блоку"""
    num = f"{n:02d}"
    draw_text(draw, (x, y_mid - 44), num, font("jost", 26, 500), GOLD500, anchor=anchor, tracking=4)
    draw_text(draw, (x, y_mid + 14), A[k]["uk"], font("cormorant", name_size, 500), WARM900, anchor=anchor)
    draw_text(draw, (x, y_mid + 56), f"{A[k]['ru']} · {A[k]['en']}", font("jost", 25, 400), MUTED, anchor=anchor)


def trimmed(path):
    im = Image.open(path).convert("RGBA")
    return im.crop(im.getbbox())


# ── Колаж 1: оригінали, єдиний масштаб, «драбинка» як у тренді ──────────────────
def collage_originals():
    W, M = 1600, 90
    COL_X, COL_W = 600, W - 600 - M          # колонка бананів
    sizes = [k for k in ORDER if REP.get(k) is not None]   # архетип 0 — без фото, поки їх не надасть власник
    imgs = {k: trimmed(os.path.join(root, "out", "v1-photo", f"{REP[k]:02d}.png")) for k in sizes}
    S = COL_W / max(im.width for im in imgs.values())   # один масштаб для всіх
    rows = []
    for k in sizes:
        im = imgs[k]
        im = im.resize((max(1, round(im.width * S)), max(1, round(im.height * S))), Image.LANCZOS)
        rows.append((k, im, max(190, im.height + 70)))
    H = 300 + sum(h for _, _, h in rows) + 120
    canvas = Image.new("RGB", (W, H), CREAM100)
    dr = ImageDraw.Draw(canvas)
    y = header(dr, W, "Архетипи бананів", f"розміри 1–{len(sizes)}  ·  оригінальні фото  ·  від найменшого до найбільшого  ·  єдиний масштаб")
    y += 20
    for k, im, h in rows:
        n = ORDER.index(k)
        dr.line([(M, y), (W - M, y)], fill=SAND200, width=2)
        mid = y + h / 2
        caption(dr, M + 10, mid, n, k)
        canvas.paste(im, (int(COL_X + (COL_W - im.width) / 2), int(mid - im.height / 2)), im)
        y += h
    dr.line([(M, y), (W - M, y)], fill=SAND200, width=2)
    draw_text(dr, (W / 2, y + 52), "Архетип 0 «Обрізаний чи ні» — окремо від карти; реальні фото надасть власник.",
              font("jost", 24, 400), MUTED, anchor="ms")
    ornament(dr, W / 2, y + 100, 160, SAND400)
    canvas = canvas.crop((0, 0, W, int(y + 150)))
    canvas.save(os.path.join(OUT, "archetypes-originals.png"))
    canvas.save(os.path.join(OUT, "archetypes-originals.jpg"), quality=92)
    return canvas.size


# ── Колаж 2: жартівливий (чернетка), сітка 2×5 ─────────────────────────────────
def collage_fun():
    W, M, GAP = 1600, 80, 40
    CW = (W - 2 * M - GAP) // 2
    IMG_H, CAP_H = 360, 150
    H = 300 + 5 * (IMG_H + CAP_H + GAP) + 90
    canvas = Image.new("RGB", (W, H), CREAM100)
    dr = ImageDraw.Draw(canvas)
    y0 = header(dr, W, "Архетипи бананів", "0 — обрізаний чи ні  ·  1–9 — розміри  ·  жартівливий варіант, чернетка") + 30
    for i, k in enumerate(ORDER):
        col, row = i % 2, i // 2
        x = M + col * (CW + GAP)
        y = y0 + row * (IMG_H + CAP_H + GAP)
        dr.rounded_rectangle([x, y, x + CW, y + IMG_H + CAP_H], radius=24, fill=(253, 251, 247), outline=SAND200, width=2)
        if REP.get(k) is None:  # архетип 0: три види поруч
            codes = [f"{i}.{j}" for j in (1, 2, 3)]
            ims = [trimmed(os.path.join(root, "out", "png", "v3-fun-types", f"{c}.png")) for c in codes]
            cw3 = (CW - 60) / 3
            for j, im in enumerate(ims):
                im.thumbnail((int(cw3) - 10, IMG_H - 120), Image.LANCZOS)
                cx3 = x + 30 + cw3 * j
                canvas.paste(im, (int(cx3 + (cw3 - im.width) / 2), int(y + 40 + (IMG_H - 120 - im.height) / 2)), im)
                draw_text(dr, (cx3 + cw3 / 2, y + IMG_H - 36), TYPES_BY_CODE[codes[j]]["name"], font("jost", 22, 500), WARM900, anchor="ms")
        else:
            im = trimmed(os.path.join(root, "out", "png", "v3-fun", f"{k}.png"))
            im.thumbnail((CW - 80, IMG_H - 50), Image.LANCZOS)
            canvas.paste(im, (int(x + (CW - im.width) / 2), int(y + 30 + (IMG_H - 50 - im.height) / 2)), im)
        dr.line([(x + 40, y + IMG_H), (x + CW - 40, y + IMG_H)], fill=SAND200, width=2)
        caption(dr, x + CW / 2, y + IMG_H + CAP_H / 2 + 2, ORDER.index(k), k, name_size=54, anchor="ms")
    canvas = canvas.crop((0, 0, W, int(y0 + 5 * (IMG_H + CAP_H + GAP) + 40)))
    canvas.save(os.path.join(OUT, "archetypes-fun.png"))
    canvas.save(os.path.join(OUT, "archetypes-fun.jpg"), quality=92)
    return canvas.size


if __name__ == "__main__":
    print("originals", collage_originals())
    print("fun", collage_fun())
