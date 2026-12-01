"""Реалістична шкала розмірів бананів (рішення власника 2026-11-30, замість трендової).

Стандарт — вид «Класичний» = середня довжина в Україні, 14,2 см.
Довжина: найменший цілий банан = −3 SD, найбільший = +3 SD (SD = 1,66 см, Veale et al., BJU Int 2015);
  між ними — лінійно за довжиною з наших фото, окремо нижче й вище стандарту (порядок видів зберігається).
Товщина: стандарт — як у нашого стандартного банана (його Д:Т з фото), щоб він лишався впізнаваним;
  відхилення — від −3 до +3 SD відносної мінливості обхвату (SD/середнє = 1,10/11,66 ≈ 9,4%), той самий принцип.
Форма (вигин, профіль, шийка, особливості) — з фото; Д:Т стає помірнішим, ніж на фото тренду.
"""

UA_MEAN = 14.2          # см, середня довжина в ерекції (українські джерела, міжнародні компіляції)
SD_L = 1.66             # см, SD довжини (Veale et al., 2015)
CV_T = 1.10 / 11.66     # відносна SD обхвату (Veale et al., 2015)
Z = 3.0                 # крайні види — на ±3 SD
STANDARD = "Класичний"


def _z(v, std, lo, hi):
    if v < std:
        return -Z * (std - v) / (std - lo)
    return Z * (v - std) / (hi - std)


def realistic(types):
    """types — список видів із banana-cards.json. Повертає ({code: розміри}, товщина стандарту в см)."""
    size = [t for t in types if t["ref"] is not None]
    std = next(t for t in types if t["name"] == STANDARD)
    lmin, lmax = min(t["L"] for t in size), max(t["L"] for t in size)
    tmin, tmax = min(t["T"] for t in size), max(t["T"] for t in size)
    t_std_cm = UA_MEAN * std["T"] / std["L"]
    out = {}
    for t in types:
        b = t if t["ref"] is not None else std        # архетип 0 — розмір стандарту
        zl = _z(b["L"], std["L"], lmin, lmax)
        zt = _z(b["T"], std["T"], tmin, tmax)
        L = UA_MEAN + SD_L * zl
        T = t_std_cm * (1 + CV_T * zt)
        out[t["code"]] = dict(L=L, T=T, zl=zl, zt=zt, LX=L / UA_MEAN, TX=T / t_std_cm, LT=L / T)
    return out, t_std_cm
