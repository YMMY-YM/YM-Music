#!/usr/bin/env python3
"""Holt die aktuellen TikTok-Trend-Songs nach Genre (tokchart.com/genre-charts),
ergaenzt die feste Liste aus zusatz.json, sucht zu jedem Song die legale
30-Sekunden-Vorschau ueber die iTunes-Suche und schreibt app/songs.js.

Aufruf:  python3 trends_aktualisieren.py
Nur Python-Standardbibliothek, kein Installieren noetig.
"""
import html, json, re, sys, time, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

HIER = Path(__file__).resolve().parent
ZIEL = HIER / "app" / "songs.js"
UA = {"User-Agent": "Mozilla/5.0 (Trendwelle-Updater)"}

GENRE_NAMEN = {  # Tokchart-Ueberschrift -> Name in der App
    "Pop": "Pop", "Hip-hop & rap": "Hip-Hop & Rap", "Latin": "Latin",
    "Electronic": "Electronic", "R&B": "R&B", "Rock": "Rock",
    "World": "World", "Soundtrack": "Soundtrack",
}
ITUNES_GENRE = {  # iTunes primaryGenreName -> Genre in der App
    "Pop": "Pop", "Schlager": "Pop", "German Pop": "Pop", "K-Pop": "Pop",
    "Hip-Hop/Rap": "Hip-Hop & Rap", "Rap": "Hip-Hop & Rap", "Deutschrap": "Hip-Hop & Rap",
    "Dance": "Electronic", "Electronic": "Electronic", "House": "Electronic",
    "R&B/Soul": "R&B", "Rock": "Rock", "Alternative": "Rock",
    "Latin": "Latin", "Latino": "Latin", "Urbano latino": "Latin", "Reggaeton y Hip-Hop": "Latin",
    "Soundtrack": "Soundtrack", "Worldwide": "World", "Afrobeats": "World", "Bollywood": "World",
    "Holiday": "Weihnachten", "Christmas": "Weihnachten", "Christmas: Pop": "Weihnachten",
}


def hole(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8", "replace")


def zahl(text):
    return int(re.sub(r"[^\d]", "", text) or 0)


def genre_charts():
    """Liest die oeffentliche Genre-Seite: pro Genre die Top 5."""
    seite = hole("https://tokchart.com/genre-charts")
    teile = re.split(r"<h2[^>]*>", seite)
    songs = []
    for teil in teile[1:]:
        kopf = html.unescape(re.sub(r"<[^>]+>", "", teil.split("</h2>")[0])).strip()
        genre = GENRE_NAMEN.get(kopf)
        if not genre:
            continue
        for block in re.findall(r'class="mk-t"[^>]*>(.*?)</a>\s*<div class="mk-a">(.*?)</div>(.*?)(?=class="mk-t"|$)', teil, re.S):
            titel, kuenstler, rest = block
            tag = re.search(r"<b>([\d,.]+)", rest)
            platz = re.search(r"No\.\s*(\d+)\s*overall", rest)
            songs.append({
                "title": html.unescape(titel).strip(),
                "artist": html.unescape(kuenstler).strip(),
                "genres": [genre],
                "per_day": zahl(tag.group(1)) if tag else 0,
                "rank": int(platz.group(1)) if platz else 999,
            })
    return songs


def itunes(titel, kuenstler):
    """Sucht die 30-Sekunden-Vorschau im deutschen iTunes-Store."""
    erster = re.split(r",| & | feat", kuenstler)[0].strip()
    for begriff in (f"{titel} {erster}", titel):
        q = urllib.parse.urlencode({"term": begriff, "entity": "song", "limit": 8, "country": "DE"})
        try:
            treffer = json.loads(hole("https://itunes.apple.com/search?" + q))["results"]
        except Exception:
            treffer = []
        def punkte(t):
            a = t.get("artistName", "").lower()
            n = t.get("trackName", "").lower()
            p = 2 if erster.lower() in a or a in kuenstler.lower() else 0
            p += 1 if titel.lower()[:12] in n else 0
            return p
        treffer = [t for t in treffer if t.get("previewUrl")]
        treffer.sort(key=punkte, reverse=True)
        if treffer and punkte(treffer[0]) >= 2:
            return treffer[0]
        time.sleep(0.4)
    return None


def main():
    print("Lade TikTok-Genre-Charts von tokchart.com ...")
    try:
        roh = genre_charts()
    except Exception as e:
        print("Genre-Charts nicht erreichbar:", e)
        roh = []
    print(f"  {len(roh)} Eintraege aus den Genre-Charts")
    if len(roh) < 10:
        raise RuntimeError("Zu wenige Genre-Daten erhalten, die bisherige Songliste bleibt unveraendert.")
    zusatz = json.loads((HIER / "zusatz.json").read_text(encoding="utf-8"))["songs"]
    for z in zusatz:
        roh.append({"title": z["title"], "artist": z["artist"], "genres": z.get("genres", []),
                    "per_day": z.get("per_day", 0), "rank": z.get("rank", 999),
                    "charts": [z["chart"]] if z.get("chart") else [], "de_rank": z.get("de_rank")})

    # Doppelte zusammenfuehren (gleicher Titel)
    alle = {}
    for s in roh:
        k = re.sub(r"\W", "", s["title"].lower())
        if k in alle:
            a = alle[k]
            a["genres"] = sorted(set(a["genres"]) | set(s["genres"]))
            a["charts"] = sorted(set(a.get("charts", [])) | set(s.get("charts", [])))
            a["per_day"] = max(a["per_day"], s["per_day"])
            a["rank"] = min(a["rank"], s["rank"])
            a["de_rank"] = a.get("de_rank") or s.get("de_rank")
        else:
            alle[k] = {**s, "charts": s.get("charts", [])}

    fertig = []
    for i, s in enumerate(alle.values(), 1):
        print(f"  [{i}/{len(alle)}] {s['title']} - {s['artist']}", end=" ")
        t = itunes(s["title"], s["artist"])
        if not t:
            print("-> keine Vorschau gefunden, uebersprungen")
            continue
        g = set(s["genres"])
        ig = ITUNES_GENRE.get(t.get("primaryGenreName", ""))
        if ig and (not g or ig == "Weihnachten"):
            g.add(ig)
        if re.search(r"christmas|weihnacht|jingle|xmas", s["title"], re.I):
            g.add("Weihnachten")
        if not g:
            g.add("Pop")
        fertig.append({
            "id": t["trackId"], "title": s["title"], "artist": s["artist"],
            "genres": sorted(g), "charts": s["charts"], "perDay": s["per_day"],
            "rank": s["rank"], "deRank": s.get("de_rank"),
            "preview": t["previewUrl"],
            "cover": t.get("artworkUrl100", "").replace("100x100bb", "600x600bb"),
            "apple": t.get("trackViewUrl", "").split("&uo=")[0],
            "spotify": "https://open.spotify.com/search/" + urllib.parse.quote(f"{s['title']} {s['artist']}"),
        })
        print("-> ok")
        time.sleep(0.3)

    if len(fertig) < 15:
        raise RuntimeError(f"Nur {len(fertig)} Songs gefunden, die bisherige Songliste bleibt unveraendert.")
    fertig.sort(key=lambda x: -x["perDay"])
    daten = {"stand": date.today().isoformat(), "quelle": "tokchart.com (TikTok-Charts) + iTunes-Vorschauen", "songs": fertig}
    ZIEL.write_text("window.TW_DATA=" + json.dumps(daten, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"\nFertig: {len(fertig)} Songs in {ZIEL}")


if __name__ == "__main__":
    sys.exit(main())
