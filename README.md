# Trendwelle

Musik-Player im Stil von Spotify für die aktuellen **TikTok-Trend-Songs**: nach Musikrichtung filterbar, mit eigenen **Playlists** und **ganzen Songs über Spotify Premium**. Auf dem **iPhone** nutzt du ihn wie eine App, auch im Auto über Bluetooth oder CarPlay.

Die App ist eine reine Website ohne eigenen Server. GitHub Pages hostet sie kostenlos, und eine GitHub Action holt jeden Morgen die neuen Trends.

---

## Einrichtung (einmalig, ca. 20 Minuten, nur im Browser)

### 1. Repository anlegen und Dateien hochladen
1. Bei <https://github.com> anmelden → oben rechts **+** → **New repository**.
2. Name z. B. `trendwelle`, Sichtbarkeit **Public** (GitHub Pages ist kostenlos nur für öffentliche Repos) → **Create repository**.
3. Auf der leeren Repo-Seite auf **uploading an existing file** klicken.
4. Die ZIP auf dem Mac entpacken und den **Inhalt** des Ordners `Trendwelle` ins Browserfenster ziehen.
   **Wichtig:** Der versteckte Ordner `.github` muss mit. Im Finder blendest du ihn mit `cmd + shift + .` ein.
5. **Commit changes** klicken.

### 2. Veröffentlichung einschalten
1. **Settings** → **Pages** → bei *Source* **GitHub Actions** auswählen.
2. **Actions** → links **Trendwelle veröffentlichen** → **Run workflow**.
3. Nach 1–2 Minuten steht unter **Settings → Pages** deine Adresse, z. B. `https://deinname.github.io/trendwelle/`.

### 3. Auf dem iPhone installieren
Die Adresse in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**. Trendwelle startet jetzt wie eine App.

### 4. Ganze Songs: Spotify verbinden (Spotify Premium nötig)
In der App oben rechts auf das **Regler-Symbol** (Wiedergabe) tippen. Dort stehen die Schritte noch einmal mit der passenden Adresse:

1. <https://developer.spotify.com/dashboard> öffnen, mit deinem Spotify-Konto anmelden → **Create app**.
2. Name: `Trendwelle`, Beschreibung beliebig. Bei **Redirect URI** genau die Adresse aus der App eintragen, also deine GitHub-Pages-Adresse mit `/` am Ende, und **Add** tippen. Bei den APIs **Web API** ankreuzen → **Save**.
3. Die **Client ID** kopieren, in der App einfügen → **Mit Spotify verbinden** → bei Spotify zustimmen.

Fertig. Ab jetzt spielen alle Songs und Playlists **in voller Länge**. Trendwelle steuert dabei die Spotify-App auf deinem iPhone, und der Ton kommt aus der Spotify-App. Lenkradtasten, Sperrbildschirm und CarPlay funktionieren wie gewohnt über Spotify.
Meldet die App „Spotify-App öffnen“, öffne Spotify einmal kurz, wechsle zurück und tippe auf „Nochmal“. Spotify muss als Gerät aktiv sein.

Ohne Spotify-Verbindung spielt Trendwelle 30-Sekunden-Vorschauen von Apple. Umschalten kannst du jederzeit im selben Menü.

---

## Funktionen

| Bereich | Was geht |
| --- | --- |
| Entdecken | TikTok-Trends nach Genre: Deutschland, Pop, Hip-Hop & Rap, Latin, Electronic, R&B, Rock, World, Soundtrack, Weihnachten. Dazu Suche, Favoriten (Herz) und TikTok-Videos pro Tag |
| Playlists | Erstellen, umbenennen, löschen. Songs mit **+** hinzufügen, mit Pfeilen sortieren, mit **×** entfernen. Abspielen oder Zufall |
| Sichern | „Sichern (Datei)“ speichert Playlists und Favoriten als Datei, „Wiederherstellen“ lädt sie zurück, auch auf einem anderen Gerät |
| Player | Vor, zurück, Zufall, Wiederholen, Spulen. Mit Spotify in voller Länge |
| Auto & Bluetooth | iPhone mit dem Auto koppeln, der Ton läuft automatisch dort. Titel, Cover und Lenkradtasten funktionieren |

---

## Weiterbearbeiten auf GitHub

Jede Datei kannst du auf github.com öffnen und mit dem Stift-Symbol bearbeiten. Nach **Commit changes** ist die Änderung nach etwa einer Minute online.

| Datei | Inhalt |
| --- | --- |
| `app/index.html` | Aufbau der Seiten |
| `app/style.css` | Farben und Aussehen. Die Hauptfarbe ist `--acc` |
| `app/app.js` | Player, Playlists, Filter |
| `app/spotify.js` | Spotify-Anmeldung und -Steuerung |
| `zusatz.json` | Deutschland-Charts und eigene Wunsch-Songs. Titel und Künstler genügen |
| `trends_aktualisieren.py` | Holt die TikTok-Trends |
| `.github/workflows/trendwelle.yml` | Automatik: täglich 06:30 Uhr Trends holen und veröffentlichen |

Trends sofort aktualisieren: **Actions** → **Trendwelle veröffentlichen** → **Run workflow**.
Lokal am Mac testen: `python3 -m http.server -d app 8765 --bind 127.0.0.1`, dann <http://127.0.0.1:8765/> öffnen. Für Spotify zusätzlich `http://127.0.0.1:8765/` als Redirect URI eintragen.

---

## Datenschutz: Welche Daten wohin gehen

**Deine Daten bleiben auf deinem Gerät.** Playlists, Favoriten, Einstellungen und die Spotify-Anmeldung werden nur im Speicher des Browsers auf deinem iPhone abgelegt. Es gibt keinen eigenen Server, kein Konto bei Trendwelle, keine Analyse-, Werbe- oder Tracking-Dienste und keine Cookies. Eine Sicherheitsrichtlinie (CSP) in der App verhindert technisch, dass die Seite Daten an andere Adressen schickt als die unten genannten.

| Wer | Was | Warum |
| --- | --- | --- |
| **GitHub** | deine IP-Adresse beim Öffnen der App | GitHub liefert die Seite aus, wie jeder Webhoster |
| **Spotify** (nur wenn verbunden) | welche Songs du abspielst und suchst, deine IP-Adresse | Spotify spielt die ganzen Songs ab, genau wie in der Spotify-App |
| **Apple** (itunes.apple.com, mzstatic.com) | deine IP-Adresse, Cover-Abrufe und im Vorschau-Modus der laufende Song | Cover und Vorschauen kommen von Apple. Die Adresse deiner App wird nicht mitgeschickt (No-Referrer) |

Deine Playlists und Favoriten erfährt keiner dieser Dienste. Trendwelle legt keine Playlists in deinem Spotify-Konto an.

**Kein Passwort:** Jeder, der die Adresse kennt, kann die App öffnen. Er sieht aber nur die öffentlichen Trends: Playlists, Favoriten und deine Spotify-Verbindung liegen nur auf deinem Gerät. Die Seite ist für Suchmaschinen gesperrt.

---

Trenddaten: [tokchart.com](https://tokchart.com) (TikTok-Charts nach Genre). Die Deutschland-Charts stehen von Hand in `zusatz.json`, weil Tokchart automatische Abrufe der Länder-Charts sperrt. Musik: Spotify Web API (ganze Songs) und Apple iTunes Search API (Vorschauen).
