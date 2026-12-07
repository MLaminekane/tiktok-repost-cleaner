#!/usr/bin/env python3
"""Genere assets/payload.js a partir de src/supprimer-reposts.js, apres un controle de securite.
A lancer apres chaque modification du script :  python3 tools/build.py"""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
js = (root / "src" / "supprimer-reposts.js").read_text(encoding="utf-8")

# Le script ne doit jamais parler au reseau ni toucher aux identifiants.
forbidden = re.compile(r"fetch|XMLHttpRequest|WebSocket|sendBeacon|cookie|localStorage|eval\(|new Function|import\(")
hits = [f"{i}: {line.strip()}" for i, line in enumerate(js.splitlines(), 1) if forbidden.search(line)]
if hits:
    raise SystemExit("Refuse : API interdite dans le script\n" + "\n".join(hits))

out = root / "assets" / "payload.js"
out.write_text(
    "// Genere par tools/build.py a partir de src/supprimer-reposts.js. Ne pas modifier a la main.\n"
    "window.TTC_SCRIPT = " + json.dumps(js, ensure_ascii=False) + ";\n",
    encoding="utf-8",
)
print("assets/payload.js mis a jour.")
