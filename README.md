# Trendwelle

Musik-Player im Stil von Spotify für die aktuellen **TikTok-Trend-Songs**: nach Musikrichtung filterbar, mit eigenen **Playlists**, passwortgeschützt und auf dem **iPhone** wie eine App nutzbar, auch im Auto über Bluetooth oder CarPlay.

Die App ist eine reine Website ohne eigenen Server. GitHub Pages hostet sie kostenlos, und eine GitHub Action holt jeden Morgen die neuen Trends.

---

## Einrichtung (einmalig, ca. 15 Minuten, nur im Browser)

### 1. Repository anlegen und Dateien hochladen
1. Bei <https://github.com> anmelden → oben rechts **+** → **New repository**.
2. Name z. B. `trendwelle`, Sichtbarkeit **Public**. GitHub Pages ist im kostenlosen Tarif nur für öffentliche Repos verfügbar, siehe Abschnitt Datenschutz. Auf **Create repository** klicken.
3. Auf der leeren Repo-Seite auf **uploading an existing file** klicken.
4. Die ZIP-Datei auf dem Mac entpacken, dann den **Inhalt** des Ordners `Trendwelle` ins Browserfenster ziehen, also alle Dateien und Ordner, nicht den Ordner selbst.
   **Wichtig:** Der versteckte Ordner `.github` muss mit. Im Finder blendest du ihn mit `cmd + shift + .` ein.
5. Unten auf **Commit changes** klicken.

### 2. Passwort festlegen
1. Im Repo: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Name: `TRENDWELLE_PASSWORT`, Wert: dein Passwort (mindestens 8 Zeichen) → **Add secret**.

Das Passwort selbst landet nie im Code. Veröffentlicht wird nur ein Prüfwert (PBKDF2 mit 310.000 Runden).

### 3. Veröffentlichung einschalten
1. **Settings** → **Pages** → bei *Source* **GitHub Actions** auswählen.
2. **Actions** → links **Trendwelle veröffentlichen** → **Run workflow** → **Run workflow**.
3. Nach 1–2 Minuten steht unter **Settings → Pages** deine Adresse, z. B. `https://deinname.github.io/trendwelle/`.

### 4. Auf dem iPhone installieren
1. Die Adresse in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.
2. Trendwelle startet jetzt wie eine App im Vollbild. Passwort eingeben, fertig.

---

## Funktionen

| Bereich | Was geht |
| --- | --- |
| Entdecken | TikTok-Trends nach Genre: Deutschland, Pop, Hip-Hop & Rap, Latin, Electronic, R&B, Rock, World, Soundtrack, Weihnachten. Dazu Suche, Favoriten (Herz) und wie viele TikTok-Videos pro Tag einen Song nutzen |
| Playlists | Erstellen, umbenennen, löschen. Songs per **+** hinzufügen, mit Pfeilen sortieren, mit **×** entfernen. Abspielen oder Zufall |
| Sichern | „Sichern (Datei)“ speichert Playlists und Favoriten als Datei auf dem iPhone, z. B. in *Dateien*. „Wiederherstellen“ lädt sie zurück, auch auf einem anderen Gerät |
| Player | Vor, zurück, Zufall, Wiederholen, Spulen. „Ganzer Song“ öffnet Apple Music oder Spotify |
| Auto & Bluetooth | iPhone mit dem Auto koppeln, der Ton läuft automatisch dort. Titel und Cover im Auto-Display, Lenkradtasten funktionieren. „Ausgabe wählen“ für Bluetooth-Boxen und AirPlay |

Gespielt werden 30-Sekunden-Ausschnitte, die offiziellen Apple-Vorschauen, also etwa die Länge eines TikTok-Clips.

---

## Weiterbearbeiten auf GitHub

Jede Datei lässt sich direkt auf github.com öffnen und mit dem Stift-Symbol bearbeiten. Nach **Commit changes** ist die Änderung nach etwa einer Minute online.

| Datei | Inhalt |
| --- | --- |
| `app/index.html` | Aufbau der Seiten |
| `app/style.css` | Farben und Aussehen. Die Hauptfarbe ist `--acc` |
| `app/app.js` | Funktionen: Player, Playlists, Filter, Passwort |
| `zusatz.json` | Deutschland-Charts und eigene Wunsch-Songs. Titel und Künstler genügen |
| `trends_aktualisieren.py` | Holt die TikTok-Trends und die Vorschauen |
| `.github/workflows/trendwelle.yml` | Automatik: täglich 06:30 Uhr Trends holen und veröffentlichen |

Trends sofort aktualisieren: **Actions** → **Trendwelle veröffentlichen** → **Run workflow**.
Passwort ändern: das Secret `TRENDWELLE_PASSWORT` ändern, dann **Run workflow**. Alle Geräte müssen sich danach neu anmelden.

### Am Mac (optional)
- `Trends aktualisieren.command`: Trends lokal holen
- `Passwort setzen.command`: Passwort lokal setzen. Nur nötig, wenn du kein GitHub-Secret verwendest
- Lokal testen: `python3 -m http.server -d app 8765`, dann <http://localhost:8765> öffnen

---

## Datenschutz: Welche Daten wohin gehen

**Deine Daten bleiben auf deinem Gerät.** Playlists, Favoriten, Einstellungen und die Anmeldung werden nur im Speicher des Browsers auf deinem iPhone abgelegt. Es gibt keinen eigenen Server, kein Konto, keine Analyse-, Werbe- oder Tracking-Dienste und keine Cookies. Auch Schriftarten werden nicht von Google geladen. Eine Sicherheitsrichtlinie (CSP) in der App verhindert technisch, dass die Seite Daten an andere Adressen schickt als die unten genannten.

Was technisch unvermeidbar ist:

| Wer | Was | Warum |
| --- | --- | --- |
| **GitHub** | deine IP-Adresse beim Öffnen der App | GitHub liefert die Seite aus, wie jeder Webhoster |
| **Apple** (itunes.apple.com, mzstatic.com) | deine IP-Adresse und welcher Song gerade läuft | Musik-Vorschauen und Cover kommen von Apples Servern. Ohne sie gäbe es keine legale Musik. Die Adresse deiner App wird dabei nicht mitgeschickt (No-Referrer) |
| Apple Music / Spotify | nur wenn **du** auf „Ganzer Song“ tippst | normaler Link in deren App |

Deine Playlists und Favoriten erfährt keiner dieser Dienste.

**Öffentliches Repository:** Im Code sieht man die Songliste (öffentliche Charts) und den Passwort-Prüfwert, aber nicht das Passwort. Damit der Schutz hält, ein **langes Passwort** wählen, z. B. drei bis vier Wörter. Wer ein privates Repository möchte, braucht für GitHub Pages ein kostenpflichtiges GitHub-Konto (Pro).

**Grenzen des Passworts:** Es hält Fremde fern, die die Adresse kennen. Da die Website öffentlich gehostet ist, ist es aber kein Ersatz für einen Server-Login. Schützenswert sind hier ohnehin nur deine Playlists, und die liegen nie auf dem Server.

---

Trenddaten: [tokchart.com](https://tokchart.com) (TikTok-Charts nach Genre). Die Deutschland-Charts stehen von Hand in `zusatz.json`, weil Tokchart automatische Abrufe der Länder-Charts sperrt. Musikvorschauen: Apple iTunes Search API.
