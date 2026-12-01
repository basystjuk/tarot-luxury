"""Збирає banana/preview.html — архетипи → види → 78 карт (оригінальні фото) + колажі й таблиця."""
import json, os, sys

root = sys.argv[1]
d = json.load(open(os.path.join(root, "out", "banana-cards.json")))
A, cards, ORDER, TYPES = d["archetypes"], d["cards"], d["order"], d["types"]
CARD = {c["index"]: c for c in cards}


def plural(n, one, few, many):
    if n % 10 == 1 and n % 100 != 11: return one
    if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14: return few
    return many


def num(x):
    return "—" if x is None else f"{x:.2f}".replace(".", ",")


css = """
:root{--cream:#FDFBF7;--cream2:#F5EFE0;--sand:#E8DCC5;--sand4:#C4A97A;--ink:#1C1512;--muted:#7A6A58;--gold:#D4A853;--gold5:#B8883A}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:16px/1.5 -apple-system,system-ui,sans-serif}
.wrap{max-width:1180px;margin:0 auto;padding:32px 20px 80px}
h1,h2,h3{font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;margin:0}
h1{font-size:40px}h2{font-size:30px;margin:44px 0 6px}.sub{color:var(--muted);margin:4px 0 18px}
.coll{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}.coll a{display:block;border:1px solid var(--sand);border-radius:12px;overflow:hidden;background:#fff;text-decoration:none}
.coll img{width:100%;height:260px;object-fit:cover;object-position:top;display:block}.coll .cap{padding:8px 12px;font-size:13px;color:var(--muted)}
.arch{margin:34px 0 4px;display:flex;align-items:baseline;gap:12px;border-top:1px solid var(--sand4);padding-top:14px}
.arch h3{font-size:30px}.arch small{color:var(--muted);font-size:13px}.arch .n{font-size:13px;color:var(--gold5);letter-spacing:.2em}
.type{margin:16px 0 8px;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px}
.type b{font-family:'Cormorant Garamond',Georgia,serif;font-size:22px;font-weight:500}.type .c{color:var(--gold5);font-size:13px;letter-spacing:.1em}
.type .f{color:var(--muted);font-size:13px}.type .m{font-size:13px}
.type img.fun{height:54px;margin-left:auto}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.card{background:#fff;border:1px solid var(--sand);border-radius:10px;padding:8px;display:grid;grid-template-columns:58px 1fr;gap:8px;align-items:center}
.card .t{width:58px;border-radius:4px}.card .b{width:100%;aspect-ratio:2/1;object-fit:contain;background:var(--cream2);border-radius:6px}
.card .n{font-size:12px;grid-column:1/3;color:var(--muted)}.card.borrowed{border-style:dashed;border-color:var(--sand4)}
.tag{display:inline-block;font-size:11px;color:var(--gold5);border:1px dashed var(--sand4);border-radius:99px;padding:0 6px;margin-left:4px}
@media(max-width:800px){.coll{grid-template-columns:1fr}.type img.fun{margin-left:0}}
"""

h = [f"<!doctype html><html lang='uk'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Банани — архетипи і види</title><style>{css}</style><div class='wrap'>"]
h.append(f"<h1>Банани: архетипи і види</h1><p class='sub'>{len(ORDER)} архетипів → {len(TYPES)} {plural(len(TYPES), 'вид', 'види', 'видів')} → 78 карт колоди сайту. Оригінальні фото, єдиний масштаб (лінійка — ширина карти на фото). "
         "Архетип 0 «Обрізаний чи ні» — окремо від карти. Д/Т — довжина/товщина в ширинах карти (к). Пунктирна рамка = вид призначено за символізмом (карти не було на фото або там був шматочок). "
         "Таблиця текстом — <a href='TYPES.md'>TYPES.md</a>, промт для генерації — <a href='PROMPT.md'>PROMPT.md</a> (універсальний) і <a href='FIREFLY.md'>FIREFLY.md</a> (Adobe Firefly, силуети — <a href='firefly/guides-overview.jpg'>огляд</a>), концепція — <a href='CONCEPT.md'>CONCEPT.md</a>.</p>")
h.append("<h2>Колажі й таблиця</h2><div class='coll'>")
for f, cap in (("types-table", f"Реальні банани: {len(TYPES)} {plural(len(TYPES), 'вид', 'види', 'видів')}, є і бракує"),
               ("archetypes-originals", "Архетипи розмірів 1–9 — оригінали")):
    h.append(f"<a href='out/collages/{f}.png' target='_blank'><img src='out/collages/{f}.jpg' alt=''><div class='cap'>{cap}</div></a>")
h.append("</div>")
for k in ORDER:
    n = ORDER.index(k)
    ts = [t for t in TYPES if t["archetype"] == k]
    nc = sum(len(t["cards"]) for t in ts)
    sep = any(t["separate"] for t in ts)
    tail = "окремо від карти" if sep else f"{nc} карт · {nc / 78:.0%}"
    h.append(f"<div class='arch'><span class='n'>{n:02d}</span><h3>{A[k]['uk']}</h3><small>{A[k]['ru']} · {A[k]['en']} · {len(ts)} вид. · {tail}</small></div>")
    for t in ts:
        meas = "окремо від карти · фото немає, згенерувати (PROMPT.md)" if t["separate"] else f"Д {num(t['L'])} · Т {num(t['T'])}"
        h.append(f"<div class='type'><span class='c'>{t['code']}</span><b>{t['name']}</b><span class='f'>{t['form']}</span>"
                 f"<span class='m'>{meas}</span></div><div class='grid'>")
        for i in t["cards"]:
            c = CARD[i]
            borrowed = c["source"] != "photo"
            tag = f"<span class='tag'>фото: {CARD[c['image_from']]['name_uk']}</span>" if borrowed else ""
            h.append(f"<div class='card{' borrowed' if borrowed else ''}'><img class='t' src='../public/tarot/{i:02d}.webp' alt=''>"
                     f"<img class='b' src='out/final/{i:02d}.webp' alt=''><div class='n'>#{i} {c['name_uk']} · {c['name']}{tag}</div></div>")
        h.append("</div>")
h.append("</div></html>")
open(os.path.join(root, "preview.html"), "w").write("\n".join(h))
print("preview ok")
