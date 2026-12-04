{
'use strict';
/* Trendwelle – alle Nutzerdaten (Playlists, Favoriten, Anmeldung) bleiben im Browser dieses Geräts.
   Es gibt keinen eigenen Server und keine Analyse- oder Werbedienste. */
const $ = id => document.getElementById(id);
const DATA = window.TW_DATA || { songs: [], stand: '' };
const SONGS = DATA.songs;
const store = {
  get(k, d) { try { const v = localStorage.getItem('tw_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tw_' + k, JSON.stringify(v)); } catch {} }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtK = n => n >= 1e6 ? (n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Mio.' : n >= 1000 ? (n / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Tsd.' : String(n);
const fmtT = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const safeUrl = u => /^https:\/\//.test(String(u || '')) ? String(u) : '';
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }

function showApp() { init(); }

/* ---------- Gespeicherte Daten (nur lokal) ---------- */
const snap = s => ({ id: s.id, title: s.title, artist: s.artist, cover: s.cover, preview: s.preview, apple: s.apple, spotify: s.spotify, genres: s.genres || [], charts: s.charts || [], perDay: s.perDay || 0 });
let favs = store.get('favs2', null);
if (!Array.isArray(favs)) { // alte Version: nur IDs
  const old = new Set(store.get('favs', []));
  favs = SONGS.filter(s => old.has(s.id)).map(snap);
}
let playlists = store.get('playlists', []);
if (!Array.isArray(playlists)) playlists = [];
const saveFavs = () => store.set('favs2', favs);
const savePl = () => store.set('playlists', playlists);
const isFav = id => favs.some(f => f.id === id);
const findSong = id => SONGS.find(s => s.id === id) || favs.find(s => s.id === id) || playlists.flatMap(p => p.songs).find(s => s.id === id);
function toggleFav(id) {
  if (isFav(id)) { favs = favs.filter(f => f.id !== id); toast('Aus Favoriten entfernt'); }
  else { const s = findSong(id); if (!s) return; favs.unshift(snap(s)); toast('Zu Favoriten hinzugefügt'); }
  saveFavs(); refresh();
}

/* ---------- Ansichten ---------- */
let tab = 'disc', openPl = null;
function showTab(t) {
  tab = t; openPl = null;
  $('tabDisc').setAttribute('aria-selected', t === 'disc'); $('tabPl').setAttribute('aria-selected', t === 'pl');
  refresh(); window.scrollTo(0, 0);
}
$('tabDisc').onclick = () => showTab('disc');
$('tabPl').onclick = () => showTab('pl');
function refresh() {
  $('disc').hidden = tab !== 'disc';
  $('plView').hidden = !(tab === 'pl' && !openPl);
  $('plDetail').hidden = !(tab === 'pl' && openPl);
  if (tab === 'disc') render();
  else if (openPl) renderPlDetail(); else renderPlGrid();
  updatePlayerUI();
}

/* ---------- Entdecken: Filter & Liste ---------- */
const GENRE_ORDER = ['Deutschland', 'Pop', 'Hip-Hop & Rap', 'Latin', 'Electronic', 'R&B', 'Rock', 'World', 'Soundtrack', 'Weihnachten'];
let filter = store.get('filter', 'Alle');
let query = '';
let view = [];
function matches(s, f) {
  if (f === 'Alle') return true;
  if (f === 'Deutschland') return s.charts.includes('Deutschland');
  return s.genres.includes(f);
}
const count = f => f === 'Favoriten' ? favs.length : SONGS.filter(s => matches(s, f)).length;
function renderChips() {
  const names = ['Alle', 'Favoriten', ...GENRE_ORDER.filter(g => count(g) > 0)];
  $('chips').innerHTML = names.map(n =>
    `<button class="chip" aria-pressed="${n === filter}" data-f="${esc(n)}">${esc(n)}<small>${count(n)}</small></button>`).join('');
}
$('chips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.f; store.set('filter', filter); render();
  b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
});
$('q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); render(); });
function computeView() {
  let v = filter === 'Favoriten' ? favs.slice() : SONGS.filter(s => matches(s, filter));
  if (query) v = v.filter(s => (s.title + ' ' + s.artist).toLowerCase().includes(query));
  if (filter === 'Deutschland') v.sort((a, b) => (a.deRank || 99) - (b.deRank || 99));
  return v;
}
function rowHTML(s, i, mode, total) {
  const cur = current();
  const tags = [...(s.genres || [])].sort((a, b) => (b === 'Weihnachten') - (a === 'Weihnachten')).slice(0, 2);
  const nr = mode === 'disc' && filter === 'Deutschland' && s.deRank ? s.deRank : i + 1;
  const btns = mode === 'pl'
    ? `<span class="mv"><button class="icon-btn" data-act="up" aria-label="Nach oben" ${i === 0 ? 'disabled' : ''}>${ICON.up}</button><button class="icon-btn" data-act="down" aria-label="Nach unten" ${i === total - 1 ? 'disabled' : ''}>${ICON.down}</button></span><button class="icon-btn" data-act="rm" aria-label="Aus Playlist entfernen">${ICON.x}</button>`
    : `<button class="icon-btn add" data-act="add" aria-label="Zu Playlist hinzufügen">${ICON.plus}</button><button class="icon-btn fav${isFav(s.id) ? ' on' : ''}" data-act="fav" aria-label="Favorit">${ICON.heart}</button>`;
  return `<li class="row${cur && cur.id === s.id ? ' now' : ''}" data-i="${i}" tabindex="0">
    <span class="rk">${nr}</span>
    <img src="${esc(safeUrl(s.cover))}" alt="" loading="lazy">
    <span><span class="t">${esc(s.title)}</span><span class="a">${esc(s.artist)}</span>
      <span class="meta">${s.perDay ? `<span class="tag hot">${fmtK(s.perDay)} Videos/Tag</span>` : ''}${tags.map(g => `<span class="tag">${esc(g)}</span>`).join('')}</span></span>
    <span class="row-btns">${btns}</span></li>`;
}
function render() {
  view = computeView();
  renderChips();
  const label = filter === 'Alle' ? 'Alle Trends' : filter === 'Deutschland' ? 'TikTok-Charts Deutschland' : filter;
  $('heroLabel').textContent = label;
  $('heroTitle').textContent = filter === 'Favoriten' ? 'Deine Lieblingssongs' : filter === 'Alle' ? 'Was TikTok gerade hört' : `${filter} auf TikTok`;
  const vids = view.reduce((a, s) => a + (s.perDay || 0), 0);
  $('heroSub').textContent = view.length ? `${view.length} Songs` + (vids ? ` · zusammen ${fmtK(vids)} neue TikTok-Videos pro Tag` : '') : '';
  $('heroArt').innerHTML = view.slice(0, 9).map(s => `<img src="${esc(safeUrl(s.cover))}" alt="" loading="lazy">`).join('');
  $('empty').hidden = view.length > 0;
  $('empty').textContent = filter === 'Favoriten' && !query ? 'Noch keine Favoriten. Tippe bei einem Song auf das Herz.' : 'Keine Songs gefunden. Anderen Filter wählen oder Suche leeren.';
  $('hero').hidden = view.length === 0;
  $('list').innerHTML = view.map((s, i) => rowHTML(s, i, 'disc')).join('');
}
function listHandler(getList, onAct) {
  return e => {
    const r = e.target.closest('.row'); if (!r) return;
    const i = Number(r.dataset.i), list = getList(), b = e.target.closest('[data-act]');
    if (b) { onAct(b.dataset.act, list[i], i); return; }
    playQueue(list, i);
  };
}
$('list').addEventListener('click', listHandler(() => view, (act, s) => act === 'fav' ? toggleFav(s.id) : pickPlaylist(s)));
for (const id of ['list', 'plList']) $(id).addEventListener('keydown', e => {
  const r = e.target.closest('.row');
  if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); }
});

/* ---------- Playlists ---------- */
const getPl = id => playlists.find(p => p.id === id);
function mosaic(p, cls = '') {
  const c = [...new Set(p.songs.map(s => safeUrl(s.cover)).filter(Boolean))].slice(0, 4);
  if (!c.length) return `<div class="mosaic one ${cls}"></div>`;
  if (c.length < 4) return `<div class="mosaic one ${cls}"><img src="${esc(c[0])}" alt=""></div>`;
  return `<div class="mosaic ${cls}">${c.map(u => `<img src="${esc(u)}" alt="">`).join('')}</div>`;
}
const nSongs = n => n === 1 ? '1 Song' : `${n} Songs`;
function renderPlGrid() {
  $('plEmpty').hidden = playlists.length > 0;
  $('plGrid').innerHTML = playlists.map(p =>
    `<button class="pl-card" data-id="${esc(p.id)}">${mosaic(p)}<b>${esc(p.name)}</b><small>${nSongs(p.songs.length)}</small></button>`).join('');
}
$('plGrid').addEventListener('click', e => { const c = e.target.closest('.pl-card'); if (c) { openPl = c.dataset.id; refresh(); window.scrollTo(0, 0); } });
$('plNew').onclick = () => askName('Neue Playlist', '', name => { const p = createPl(name); openPl = p.id; refresh(); });
$('plBack').onclick = () => { openPl = null; refresh(); };
function createPl(name) {
  const p = { id: uid(), name, songs: [], created: new Date().toISOString() };
  playlists.unshift(p); savePl(); toast(`Playlist „${name}“ erstellt`); return p;
}
function renderPlDetail() {
  const p = getPl(openPl); if (!p) { openPl = null; refresh(); return; }
  $('plName').textContent = p.name;
  $('plInfo').textContent = nSongs(p.songs.length);
  $('plMosaic').outerHTML = mosaic(p, 'big').replace('<div class="', '<div id="plMosaic" class="');
  $('plPlay').disabled = $('plShuffle').disabled = !p.songs.length;
  $('plListEmpty').hidden = p.songs.length > 0;
  $('plList').innerHTML = p.songs.map((s, i) => rowHTML(s, i, 'pl', p.songs.length)).join('');
}
$('plList').addEventListener('click', listHandler(() => getPl(openPl)?.songs || [], (act, s, i) => {
  const p = getPl(openPl); if (!p) return;
  if (act === 'rm') { p.songs.splice(i, 1); toast('Aus Playlist entfernt'); }
  if (act === 'up' && i > 0) [p.songs[i - 1], p.songs[i]] = [p.songs[i], p.songs[i - 1]];
  if (act === 'down' && i < p.songs.length - 1) [p.songs[i + 1], p.songs[i]] = [p.songs[i], p.songs[i + 1]];
  savePl(); renderPlDetail();
}));
$('plPlay').onclick = () => { const p = getPl(openPl); if (p) { shuffle = false; store.set('shuffle', false); playQueue(p.songs, 0); } };
$('plShuffle').onclick = () => { const p = getPl(openPl); if (p) playQueue(p.songs, 0, true); };
$('plRename').onclick = () => { const p = getPl(openPl); if (p) askName('Playlist umbenennen', p.name, n => { p.name = n; savePl(); refresh(); toast('Umbenannt'); }); };
$('plDelete').onclick = () => {
  const p = getPl(openPl); if (!p) return;
  confirmSheet(`„${p.name}“ löschen?`, 'Die Playlist wird von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen, außer du hast sie vorher gesichert.', 'Löschen', () => {
    playlists = playlists.filter(x => x.id !== p.id); savePl(); openPl = null; refresh(); toast('Playlist gelöscht');
  });
};
function addToPl(p, s) {
  if (p.songs.some(x => x.id === s.id)) { toast(`Schon in „${p.name}“`); return; }
  p.songs.push(snap(s)); savePl(); toast(`Zu „${p.name}“ hinzugefügt`);
  if (tab === 'pl') refresh();
}

/* ---------- Auswahlfenster ---------- */
let lastFocus = null;
function openSheet(title, html) {
  lastFocus = document.activeElement;
  $('sheetTitle').textContent = title; $('sheetBody').innerHTML = html; $('sheetBg').hidden = false;
  const f = $('sheetBody').querySelector('input,button'); if (f) setTimeout(() => f.focus(), 50);
}
function closeSheet() { $('sheetBg').hidden = true; $('sheetBody').innerHTML = ''; if (lastFocus) lastFocus.focus(); }
$('sheetCancel').onclick = closeSheet;
$('sheetBg').addEventListener('click', e => { if (e.target === $('sheetBg')) closeSheet(); });
function askName(title, initial, done) {
  openSheet(title, `<form id="nameForm"><input type="text" id="nameIn" maxlength="60" required placeholder="Name der Playlist" aria-label="Name"><button class="btn primary wide mt" type="submit">Speichern</button></form>`);
  $('nameIn').value = initial;
  $('nameForm').onsubmit = e => { e.preventDefault(); const n = $('nameIn').value.trim(); if (!n) return; closeSheet(); done(n); };
}
function confirmSheet(title, text, ok, done) {
  openSheet(title, `<p class="muted m0">${esc(text)}</p><button class="btn primary wide" id="okBtn">${esc(ok)}</button>`);
  $('okBtn').onclick = () => { closeSheet(); done(); };
}
function pickPlaylist(s) {
  if (!s) return;
  openSheet('Zu Playlist hinzufügen', `<button class="opt" data-new="1">${ICON.plus}<span>Neue Playlist …</span></button>` +
    playlists.map(p => `<button class="opt" data-id="${esc(p.id)}">${mosaic(p)}<span>${esc(p.name)}</span><small>${p.songs.some(x => x.id === s.id) ? 'schon drin' : nSongs(p.songs.length)}</small></button>`).join(''));
  $('sheetBody').onclick = e => {
    const o = e.target.closest('.opt'); if (!o) return;
    if (o.dataset.new) { closeSheet(); askName('Neue Playlist', '', n => addToPl(createPl(n), s)); return; }
    closeSheet(); addToPl(getPl(o.dataset.id), s);
  };
}

/* ---------- Sichern & Wiederherstellen (Datei bleibt bei dir) ---------- */
$('plExport').onclick = async () => {
  const data = JSON.stringify({ app: 'Trendwelle', version: 1, exportiert: new Date().toISOString(), playlists, favoriten: favs }, null, 1);
  const name = 'trendwelle-playlists.json';
  const file = new File([data], name, { type: 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Sicherung erstellt');
};
const validSong = s => s && typeof s.id === 'number' && typeof s.title === 'string' && typeof s.artist === 'string';
$('plImport').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== 'Trendwelle' || !Array.isArray(d.playlists)) throw 0;
    let n = 0;
    for (const p of d.playlists) {
      if (!p || typeof p.name !== 'string' || !Array.isArray(p.songs)) continue;
      const songs = p.songs.filter(validSong).map(snap);
      const ex = playlists.find(x => x.id === p.id);
      if (ex) ex.songs = songs, ex.name = p.name.slice(0, 60);
      else playlists.push({ id: typeof p.id === 'string' ? p.id : uid(), name: p.name.slice(0, 60), songs, created: p.created || new Date().toISOString() });
      n++;
    }
    for (const s of (Array.isArray(d.favoriten) ? d.favoriten : []).filter(validSong)) if (!isFav(s.id)) favs.push(snap(s));
    savePl(); saveFavs(); refresh(); toast(`${n} Playlists wiederhergestellt`);
  } catch { toast('Diese Datei ist keine Trendwelle-Sicherung'); }
};

/* ---------- Player (zwei Wege: ganze Songs über Spotify oder 30-Sek.-Vorschau) ---------- */
const audio = $('audio');
const SP = window.TWSpotify;
let queue = [], qi = 0, shuffle = store.get('shuffle', false), repeat = store.get('repeat', false);
let spNow = null, spState = null, spPoll = null;
const useSpotify = () => SP.connected() && store.get('engine', 'spotify') === 'spotify';
const isPlaying = () => useSpotify() ? !!(spState && spState.playing) : !audio.paused;
function current() { return useSpotify() && spNow ? spNow : queue[qi]; }
function playQueue(list, start, shuf) {
  if (!list.length) return;
  queue = list.slice(); qi = start || 0;
  if (shuf) { shuffle = true; store.set('shuffle', true); qi = Math.floor(Math.random() * queue.length); }
  if (useSpotify()) spPlay(); else load(true);
}

/* --- Spotify --- */
async function spPlay() {
  audio.pause();
  spNow = queue[qi]; refresh();
  toast('Verbinde mit Spotify …');
  try {
    const r = await SP.playList(queue, qi, shuffle, (d, n) => { if (n > 3) toast(`Suche Songs bei Spotify ${d}/${n}`); });
    toast(`Läuft in voller Länge auf „${r.device}“` + (r.missing ? ` · ${r.missing} nicht bei Spotify` : ''));
    spStartPolling(); setTimeout(spRefresh, 700);
  } catch (e) { spError(e, spPlay); }
}
function spError(e, retry) {
  const c = e && e.code;
  if (c === 'NO_DEVICE') {
    openSheet('Spotify-App öffnen', `<p class="muted m0">Die Spotify-App muss einmal kurz geöffnet sein, damit Trendwelle sie fernsteuern kann. Öffne Spotify, wechsle zurück und tippe auf „Nochmal“.</p>
      <a class="btn ghost wide" href="spotify:" rel="noopener noreferrer">Spotify öffnen</a><button class="btn primary wide" id="spRetry">Nochmal</button>`);
    $('spRetry').onclick = () => { closeSheet(); retry && retry(); };
  } else if (c === 'NO_LOGIN' || c === 'NO_CLIENT') { toast(e.message); openSettings(); }
  else toast(e && e.message ? e.message : 'Spotify ist gerade nicht erreichbar.');
}
async function spRefresh() {
  if (!useSpotify()) return;
  try {
    const st = await SP.state();
    spState = st;
    if (st) {
      const id = SP.songIdForUri(st.uri);
      const mine = id != null ? findSong(id) : null;
      spNow = { ...(mine || {}), id: mine ? mine.id : st.uri, title: st.title, artist: st.artist, cover: st.cover || (mine && mine.cover), spotify: st.spotify, apple: mine ? mine.apple : '', genres: mine ? mine.genres : [], perDay: mine ? mine.perDay : 0 };
      shuffle = st.shuffle; repeat = st.repeat;
    }
    updatePlayerUI(); spTick();
    if (tab === 'disc') render(); else if (openPl) renderPlDetail();
  } catch (e) { if (e.code === 'NO_LOGIN') { spStopPolling(); toast(e.message); } }
}
function spStartPolling() { spStopPolling(); spPoll = setInterval(() => { if (!document.hidden) spRefresh(); }, 4000); }
function spStopPolling() { clearInterval(spPoll); spPoll = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && useSpotify() && spPoll) spRefresh(); });
function spTick() { // Fortschritt zwischen zwei Abfragen weiterzählen
  if (!useSpotify() || !spState) return;
  const p = spState.progress + (spState.playing ? Date.now() - spState.at : 0);
  const d = spState.duration || 1;
  showProgress(Math.min(p, d) / 1000, d / 1000);
}
setInterval(spTick, 500);
async function spCtl(fn, ...a) {
  try { await SP.ctl[fn](...a); setTimeout(spRefresh, 500); }
  catch (e) { spError(e, () => spCtl(fn, ...a)); }
}

/* --- Vorschau (Apple) --- */
async function freshPreview(s) { // veraltete Vorschau-Adresse bei Apple neu nachschlagen (nur die Song-ID wird gesendet)
  try { const j = await (await fetch(`https://itunes.apple.com/lookup?id=${Number(s.id)}&country=DE`, { referrerPolicy: 'no-referrer', credentials: 'omit' })).json(); return j.results?.[0]?.previewUrl || null; }
  catch { return null; }
}
function load(autoplay) {
  const s = queue[qi]; if (!s) return;
  audio.dataset.retry = '';
  audio.src = safeUrl(s.preview);
  if (autoplay) audio.play().catch(() => {});
  setMediaSession(s); refresh();
}
audio.addEventListener('error', async () => {
  const s = queue[qi]; if (!s || !audio.getAttribute('src') || useSpotify()) return;
  if (audio.dataset.retry) { next(); return; }
  audio.dataset.retry = '1';
  const url = await freshPreview(s);
  if (url) { s.preview = url; audio.src = url; audio.play().catch(() => {}); } else next();
});

/* --- gemeinsame Steuerung --- */
function next() {
  if (useSpotify()) { spCtl('next'); return; }
  if (!queue.length) return;
  if (shuffle && queue.length > 1) { let n; do { n = Math.floor(Math.random() * queue.length); } while (n === qi); qi = n; }
  else qi = (qi + 1) % queue.length;
  load(true);
}
function prev() {
  if (useSpotify()) { spCtl('prev'); return; }
  if (!queue.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  qi = (qi - 1 + queue.length) % queue.length; load(true);
}
function toggle() {
  if (useSpotify()) {
    if (!spState) { if (queue.length) spPlay(); else playQueue(view, 0); return; }
    spState.playing ? spCtl('pause') : spCtl('resume');
    spState.progress += spState.playing ? Date.now() - spState.at : 0; spState.at = Date.now(); spState.playing = !spState.playing; updatePlayIcons();
    return;
  }
  if (!current()) { playQueue(view, 0); return; }
  audio.paused ? audio.play().catch(() => {}) : audio.pause();
}
audio.addEventListener('ended', () => repeat ? (audio.currentTime = 0, audio.play()) : next());
audio.addEventListener('play', updatePlayIcons);
audio.addEventListener('pause', updatePlayIcons);
audio.addEventListener('loadedmetadata', () => showProgress(audio.currentTime, audio.duration || 30));
let seeking = false;
function showProgress(t, d) {
  $('miniProg').style.width = (t / (d || 1) * 100) + '%';
  $('seek').max = d || 30;
  if (!seeking) $('seek').value = t;
  if (!seeking) $('tCur').textContent = fmtT(t);
  $('tDur').textContent = fmtT(d);
}
audio.addEventListener('timeupdate', () => {
  if (useSpotify()) return;
  showProgress(audio.currentTime, audio.duration || 30);
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && audio.duration) {
    try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: 1 }); } catch {}
  }
});
$('seek').addEventListener('input', () => { seeking = true; $('tCur').textContent = fmtT($('seek').value); });
$('seek').addEventListener('change', () => {
  const v = Number($('seek').value); seeking = false;
  if (useSpotify()) { if (spState) { spState.progress = v * 1000; spState.at = Date.now(); } spCtl('seek', v * 1000); }
  else audio.currentTime = v;
});
function updatePlayIcons() {
  const ic = isPlaying() ? ICON.pause : ICON.play;
  $('miniPlay').innerHTML = ic; $('play').innerHTML = ic;
  if ('mediaSession' in navigator && !useSpotify()) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
}
function updatePlayerUI() {
  const s = current(); if (!s) return;
  $('mini').hidden = false;
  $('miniCover').src = $('fullCover').src = safeUrl(s.cover) || 'icon.svg';
  $('miniTitle').textContent = $('fullTitle').textContent = s.title;
  $('miniArtist').textContent = $('fullArtist').textContent = s.artist;
  $('lnkApple').href = safeUrl(s.apple) || '#'; $('lnkApple').hidden = !safeUrl(s.apple);
  $('lnkSpotify').href = safeUrl(s.spotify) || '#';
  $('lnkSpotify').textContent = useSpotify() ? 'In Spotify ansehen' : 'In Spotify öffnen';
  $('engineInfo').textContent = useSpotify() ? `Ganze Songs über Spotify${spState && spState.device ? ' · ' + spState.device : ''}` : '30-Sekunden-Vorschau · ganze Songs: Wiedergabe-Einstellungen';
  $('fullFav').innerHTML = ICON.heart; $('fullFav').classList.toggle('on', isFav(s.id));
  $('fullFav').hidden = $('fullAdd').hidden = typeof s.id !== 'number';
  $('shuf').classList.toggle('on', shuffle); $('rep').classList.toggle('on', repeat);
  document.title = `${s.title} · Trendwelle`;
  updatePlayIcons();
}
$('miniPlay').onclick = toggle; $('play').onclick = toggle;
$('miniNext').onclick = next; $('next').onclick = next; $('prev').onclick = prev;
$('playAll').onclick = () => { shuffle = false; store.set('shuffle', false); playQueue(view, 0); };
$('shuffleAll').onclick = () => playQueue(view, 0, true);
$('shuf').onclick = () => { shuffle = !shuffle; store.set('shuffle', shuffle); updatePlayerUI(); if (useSpotify()) spCtl('shuffle', shuffle); };
$('rep').onclick = () => { repeat = !repeat; store.set('repeat', repeat); updatePlayerUI(); if (useSpotify()) spCtl('repeat', repeat); };
$('fullFav').onclick = () => current() && toggleFav(current().id);
$('fullAdd').onclick = () => pickPlaylist(current());
$('openFull').onclick = () => { $('full').hidden = false; if (useSpotify()) spRefresh(); };
$('closeFull').onclick = () => { $('full').hidden = true; };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('sheetBg').hidden) closeSheet(); else $('full').hidden = true; return; }
  if (e.target.tagName === 'INPUT' || !$('sheetBg').hidden) return;
  if (e.key === ' ' && !e.target.closest('.row,button')) { e.preventDefault(); toggle(); }
});

/* ---------- Einstellungen: Wiedergabe ---------- */
function openSettings() {
  const on = SP.connected(), eng = useSpotify() ? 'spotify' : 'preview';
  openSheet('Wiedergabe', `
    <label class="opt"><input type="radio" name="eng" value="spotify" ${eng === 'spotify' ? 'checked' : ''} ${on ? '' : 'disabled'}><span>Ganze Songs über Spotify<br><small>${on ? 'Verbunden' : 'Noch nicht verbunden'} · Premium nötig</small></span></label>
    <label class="opt"><input type="radio" name="eng" value="preview" ${eng === 'preview' ? 'checked' : ''}><span>30-Sekunden-Vorschau<br><small>ohne Konto</small></span></label>
    ${on ? `<button class="btn ghost wide" id="spOut">Spotify trennen</button>` : `
    <div class="setup">
      <p class="m0"><b>Spotify einmalig verbinden</b></p>
      <ol class="steps">
        <li><a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">developer.spotify.com/dashboard</a> öffnen, mit deinem Spotify-Konto anmelden, <b>Create app</b>.</li>
        <li>Name: Trendwelle. Bei <b>Redirect URI</b> genau diese Adresse eintragen und <b>Add</b> tippen:<code id="spUri"></code><button class="btn ghost mt" id="spCopy" type="button">Adresse kopieren</button></li>
        <li>Bei den APIs <b>Web API</b> ankreuzen, speichern. Dann die <b>Client ID</b> kopieren und hier einfügen:</li>
      </ol>
      <input type="text" id="spClient" placeholder="Client ID" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Spotify Client ID">
      <button class="btn primary wide" id="spIn">Mit Spotify verbinden</button>
      <p class="muted small m0">Spotify erfährt, welche Songs du abspielst. Deine Playlists bleiben auf diesem Gerät.</p>
    </div>`}`);
  if (!on) {
    $('spUri').textContent = SP.redirectUri(); $('spClient').value = SP.clientId();
    $('spCopy').onclick = async () => { try { await navigator.clipboard.writeText(SP.redirectUri()); toast('Adresse kopiert'); } catch { toast('Bitte von Hand kopieren'); } };
    $('spIn').onclick = async () => {
      const id = $('spClient').value.trim();
      if (!/^[0-9a-f]{32}$/i.test(id)) { toast('Die Client ID hat 32 Zeichen (0–9, a–f)'); return; }
      try { await SP.login(id); } catch (e) { toast(e.message); }
    };
  } else $('spOut').onclick = () => { SP.logout(); spStopPolling(); spNow = spState = null; store.set('engine', 'preview'); closeSheet(); toast('Spotify getrennt'); refresh(); };
  for (const r of $('sheetBody').querySelectorAll('input[name=eng]')) r.onchange = () => {
    store.set('engine', r.value); spNow = spState = null;
    if (r.value === 'spotify') { audio.pause(); spStartPolling(); spRefresh(); } else spStopPolling();
    toast(r.value === 'spotify' ? 'Ganze Songs über Spotify' : '30-Sekunden-Vorschau'); refresh();
  };
}
$('settings').onclick = openSettings;
$('engineInfo').onclick = openSettings;

/* ---------- Auto, Bluetooth, Sperrbildschirm (Media Session) ---------- */
function setMediaSession(s) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: s.title, artist: s.artist, album: 'Trendwelle',
    artwork: safeUrl(s.cover) ? [{ src: s.cover, sizes: '600x600', type: 'image/jpeg' }] : []
  });
}
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
  set('play', () => useSpotify() ? spCtl('resume') : audio.play()); set('pause', () => useSpotify() ? spCtl('pause') : audio.pause());
  set('nexttrack', next); set('previoustrack', prev);
  set('seekto', d => { audio.currentTime = d.seekTime; });
}
if (window.WebKitPlaybackTargetAvailabilityEvent) { // AirPlay-/Bluetooth-Ausgabe wählen (Safari)
  audio.addEventListener('webkitplaybacktargetavailabilitychanged', e => { $('route').hidden = e.availability !== 'available'; });
  $('route').onclick = () => audio.webkitShowPlaybackTargetPicker();
}

/* ---------- Start ---------- */
let started = false;
function init() {
  if (started) return; started = true;
  if (DATA.stand) $('stand').textContent = 'Trends vom ' + new Date(DATA.stand + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  if (!['Alle', 'Favoriten', ...GENRE_ORDER].includes(filter)) filter = 'Alle';
  refresh();
  if (useSpotify()) { spStartPolling(); spRefresh(); }
}
// Rückkehr von der Spotify-Anmeldung
SP.handleRedirect().then(ok => {
  if (ok === true) { store.set('engine', 'spotify'); toast('Mit Spotify verbunden – ganze Songs aktiv'); if (started) { spStartPolling(); spRefresh(); refresh(); } }
  else if (ok === false) toast('Verbindung mit Spotify fehlgeschlagen. Redirect URI und Client ID prüfen.');
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
showApp();
}
