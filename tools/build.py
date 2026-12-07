#!/usr/bin/env python3
"""Recopie src/supprimer-reposts.js dans index.html (entre les marqueurs SCRIPT:START / SCRIPT:END).
A lancer apres chaque modification du script :  python3 tools/build.py"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
js = (root / "src" / "supprimer-reposts.js").read_text(encoding="utf-8")
if "</script" in js.lower():
    raise SystemExit("Le script ne doit pas contenir '</script'.")
page = (root / "index.html").read_text(encoding="utf-8")
start, end = "/* SCRIPT:START */\n", "\n/* SCRIPT:END */"
a = page.index(start) + len(start)
b = page.index(end, a)
(root / "index.html").write_text(page[:a] + js + page[b:], encoding="utf-8")
print("index.html mis a jour.")
