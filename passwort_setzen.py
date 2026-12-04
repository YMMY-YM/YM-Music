#!/usr/bin/env python3
"""Legt das Passwort fuer die Trendwelle-App fest und schreibt app/config.js.

Gespeichert wird nur ein Pruefwert (PBKDF2-SHA256, 310.000 Runden, Zufalls-Salt),
nie das Passwort selbst. Die vielen Runden machen massenhaftes Ausprobieren sehr langsam.

Von Hand:     python3 passwort_setzen.py
Automatisch:  TRENDWELLE_PASSWORT=... python3 passwort_setzen.py   (z. B. in GitHub Actions)
"""
import getpass, hashlib, os, secrets, sys
from pathlib import Path

RUNDEN = 310_000
ziel = Path(__file__).resolve().parent / "app" / "config.js"

pw = os.environ.get("TRENDWELLE_PASSWORT", "")
if not pw:
    if not sys.stdin.isatty():
        print("Kein Passwort angegeben (TRENDWELLE_PASSWORT ist leer). config.js bleibt unveraendert.")
        sys.exit(0)
    while True:
        pw = getpass.getpass("Neues Passwort fuer Trendwelle (mind. 8 Zeichen): ")
        if len(pw) < 8:
            print("Zu kurz, bitte mindestens 8 Zeichen.")
            continue
        if getpass.getpass("Passwort wiederholen: ") != pw:
            print("Die Eingaben stimmen nicht ueberein.")
            continue
        break

repo = os.environ.get("GITHUB_REPOSITORY", "")
# In GitHub Actions: fester Salt pro Repository, damit sich der Pruefwert nicht bei jedem Lauf aendert
# (sonst wuerden alle Geraete taeglich abgemeldet). Von Hand: zufaelliger Salt.
salt = hashlib.sha256(("trendwelle:" + repo).encode()).hexdigest()[:32] if repo else secrets.token_hex(16)
h = hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salt), RUNDEN).hex()
ziel.write_text(f'window.TW_CONFIG={{salt:"{salt}",iter:{RUNDEN},hash:"{h}"}};\n', encoding="utf-8")
print(f"Passwort-Pruefwert gespeichert in {ziel}. Alle Geraete muessen sich neu anmelden.")
