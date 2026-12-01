"""Генерує banana/TEXTS.md — усі тексти Banana Tarot на вичитку (з texts/<мова>.json і бази lib/banana-tarot/base.json).
Варіант романтичного рядка для кожної карти сталий: довжина — index % 3, товщина — (2·index + 1) % 3.
Запуск: python3 _scripts/texts_doc.py <banana_dir> <repo_root> [мова]"""
import json, os, sys
root, repo = sys.argv[1], sys.argv[2]
lang = sys.argv[3] if len(sys.argv) > 3 else "uk"
T = json.load(open(os.path.join(root, "texts", f"{lang}.json")))
B = json.load(open(os.path.join(repo, "lib", "banana-tarot", "base.json")))
names = {c["index"]: c["name_uk"] for c in json.load(open(os.path.join(root, "out", "banana-cards.json")))["cards"]}
arch = {a["key"]: a["labelUk"] for a in B["archetypes"]}

def key(steps, v):
    for s in steps:
        if s["maxCm"] is None or v <= s["maxCm"]:
            return s["key"]

def ua(x):
    return f"{x:.1f}".replace(".", ",")

L = ["# Banana Tarot — усі тексти на вичитку (" + lang + ")",
     "`згенеровано _scripts/texts_doc.py з texts/" + lang + ".json · правити JSON, а не цей файл`", "",
     "Під описом кожної карти — два романтичні рядки про довжину й товщину. Для кожного рівня є 3 варіанти; "
     "карта завжди показує той самий (тексти сталі; вибір збережено в `variants` у JSON — без повтору першого слова опису).", "",
     "## Романтичні рядки (рівні з бази)", ""]
for title, sect, steps in (("Довжина", "length", B["hands"]["length"]), ("Товщина", "thickness", B["hands"]["thickness"])):
    L += [f"**{title}**", ""]
    prev = None
    for s in steps:
        rng = (f"до {ua(s['maxCm'])} см" if prev is None else (f"{ua(prev + 0.1)}–{ua(s['maxCm'])} см" if s["maxCm"] is not None else f"від {ua(prev + 0.1)} см"))
        L.append(f"- *{rng}*: " + " / ".join(f"«{v}»" for v in T[sect][s["key"]]))
        prev = s["maxCm"]
    L.append("")
suits = [("Старші аркани", range(0, 22)), ("Жезли", range(22, 36)), ("Кубки", range(36, 50)),
         ("Мечі", range(50, 64)), ("Пентаклі", range(64, 78))]
cards = {c["index"]: c for c in B["cards"]}


def first_words(text, n=1):
    import re
    return [w.lower() for w in re.findall(r"[\wʼ']+", text)[:n]]


def choose(i, options, start, desc):
    """сталий варіант рядка: з index-зсуву, але так, щоб перше слово не повторювало опис карти"""
    words = set(w.lower() for w in __import__("re").findall(r"[\wʼ']+", desc))
    for k in range(3):
        j = (start + k) % 3
        if not set(first_words(options[j])) & words:
            return j
    return start % 3


VAR = {}
for i in range(78):
    c = cards[i]
    lk, tk = key(B["hands"]["length"], c["lengthCm"]), key(B["hands"]["thickness"], c["thicknessCm"])
    VAR[i] = [choose(i, T["length"][lk], i, T["cards"][str(i)]), choose(i, T["thickness"][tk], 2 * i + 1, T["cards"][str(i)])]
# зберегти вибір у JSON — застосунок показуватиме саме ці варіанти
T["variants"] = {str(i): VAR[i] for i in range(78)}
json.dump(T, open(os.path.join(root, "texts", f"{lang}.json"), "w"), ensure_ascii=False, indent=2)
for title, idxs in suits:
    L += [f"## {title}", ""]
    for i in idxs:
        c = cards[i]
        lk, tk = key(B["hands"]["length"], c["lengthCm"]), key(B["hands"]["thickness"], c["thicknessCm"])
        lv, tv = T["length"][lk][VAR[i][0]], T["thickness"][tk][VAR[i][1]]
        L += [f"**{i}. {names[i]}** · {arch[c['archetype']]} · {ua(c['lengthCm'])} × {ua(c['thicknessCm'])} см", "",
              f"> {T['cards'][str(i)]}",
              f"> **Довжина {ua(c['lengthCm'])} см.** {lv}",
              f"> **Товщина {ua(c['thicknessCm'])} см.** {tv}", ""]
L += ["## Друга карта", ""]
for k, label in (("uncut", "Необрізаний"), ("cut", "Обрізаний"), ("half", "Напівобрізаний")):
    L += [f"**{label}**", "", f"> {T['card2'][k]}", ""]
open(os.path.join(root, "TEXTS.md"), "w").write("\n".join(L) + "\n")
print("TEXTS.md ok:", len(T["cards"]), "cards")
