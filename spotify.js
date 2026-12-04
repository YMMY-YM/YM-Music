/* Trendwelle – Spotify-Anbindung (ganze Songs über die Spotify-App, Premium nötig).
   Anmeldung per OAuth mit PKCE direkt zwischen diesem Gerät und Spotify: kein Server, kein Geheimschlüssel.
   Zugangsdaten (Tokens) und die Client-ID bleiben nur im Speicher dieses Geräts. */
window.TWSpotify = (() => {
  'use strict';
  const AUTH = 'https://accounts.spotify.com';
  const API = 'https://api.spotify.com/v1';
  const SCOPES = 'user-modify-playback-state user-read-playback-state user-read-currently-playing';
  const K = k => 'tw_sp_' + k;
  const get = (k, d = null) => { try { const v = localStorage.getItem(K(k)); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(K(k)) : localStorage.setItem(K(k), JSON.stringify(v)); } catch {} };

  const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const clientId = () => get('client', '') || '';
  const connected = () => !!get('tok');

  class SpotifyError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

  /* ---- PKCE ---- */
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function login(id) {
    if (id) set('client', id.trim());
    if (!clientId()) throw new SpotifyError('NO_CLIENT', 'Bitte zuerst die Client-ID eintragen.');
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const state = b64url(crypto.getRandomValues(new Uint8Array(12)));
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    set('pkce', { verifier, state });
    const q = new URLSearchParams({ client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge, state });
    location.assign(`${AUTH}/authorize?${q}`);
  }
  async function tokenRequest(body) {
    const r = await fetch(`${AUTH}/api/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId(), ...body }), referrerPolicy: 'no-referrer', credentials: 'omit' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new SpotifyError('AUTH', j.error_description || 'Anmeldung bei Spotify fehlgeschlagen.');
    const old = get('tok') || {};
    set('tok', { access: j.access_token, refresh: j.refresh_token || old.refresh, exp: Date.now() + (j.expires_in - 60) * 1000 });
  }
  /** Nach der Rückkehr von Spotify: ?code=… einlösen. Gibt true/false/null (nichts zu tun) zurück. */
  async function handleRedirect() {
    const p = new URLSearchParams(location.search);
    if (!p.has('code') && !p.has('error')) return null;
    const pk = get('pkce');
    history.replaceState(null, '', redirectUri());
    set('pkce', null);
    if (p.get('error') || !pk || p.get('state') !== pk.state) return false;
    try { await tokenRequest({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: redirectUri(), code_verifier: pk.verifier }); return true; }
    catch { return false; }
  }
  function logout() { set('tok', null); set('dev', null); }
  async function access() {
    const t = get('tok');
    if (!t) throw new SpotifyError('NO_LOGIN', 'Nicht mit Spotify verbunden.');
    if (Date.now() < t.exp) return t.access;
    try { await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh }); }
    catch { logout(); throw new SpotifyError('NO_LOGIN', 'Spotify-Anmeldung abgelaufen. Bitte neu verbinden.'); }
    return get('tok').access;
  }

  /* ---- Web API ---- */
  async function api(path, opt = {}, retry = true) {
    const r = await fetch(API + path, { ...opt, headers: { Authorization: 'Bearer ' + await access(), ...(opt.body ? { 'Content-Type': 'application/json' } : {}) }, referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (r.status === 401 && retry) { const t = get('tok'); if (t) { t.exp = 0; set('tok', t); } return api(path, opt, false); }
    if (r.status === 429 && retry) { await new Promise(res => setTimeout(res, (Number(r.headers.get('Retry-After')) || 1) * 1000)); return api(path, opt, false); }
    if (r.status === 204 || r.status === 202) return null;
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const reason = j?.error?.reason || '';
      if (reason === 'PREMIUM_REQUIRED' || r.status === 403 && /premium/i.test(j?.error?.message || '')) throw new SpotifyError('PREMIUM', 'Für ganze Songs ist Spotify Premium nötig.');
      if (reason === 'NO_ACTIVE_DEVICE' || r.status === 404) throw new SpotifyError('NO_DEVICE', 'Kein aktives Spotify-Gerät.');
      throw new SpotifyError('API', j?.error?.message || `Spotify-Fehler ${r.status}`);
    }
    return j;
  }

  /* ---- Songs bei Spotify finden (Ergebnis wird auf dem Gerät zwischengespeichert) ---- */
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)|\[.*?\]|feat\..*$/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const cache = get('uris', {}); // ein gemeinsamer Speicher, damit parallele Suchen sich nicht überschreiben
  async function resolve(song) {
    if (song.id in cache) return cache[song.id];
    const first = String(song.artist).split(/,| & | feat/i)[0].trim();
    let uri = null;
    for (const q of [`track:"${song.title}" artist:"${first}"`, `${song.title} ${first}`]) {
      const j = await api(`/search?${new URLSearchParams({ q, type: 'track', limit: '5', market: 'from_token' })}`);
      const items = j?.tracks?.items || [];
      const hit = items.find(t => t.artists.some(a => norm(a.name) === norm(first) || norm(song.artist).includes(norm(a.name))) && (norm(t.name).includes(norm(song.title).slice(0, 10)) || norm(song.title).includes(norm(t.name).slice(0, 10)))) || null;
      if (hit) { uri = hit.uri; break; }
    }
    cache[song.id] = uri; set('uris', cache);
    return uri;
  }
  async function resolveAll(songs, onProgress) {
    const out = new Array(songs.length); let done = 0;
    for (let i = 0; i < songs.length; i += 4) {
      await Promise.all(songs.slice(i, i + 4).map(async (s, k) => { try { out[i + k] = await resolve(s); } catch (e) { if (e.code === 'NO_LOGIN') throw e; out[i + k] = null; } onProgress && onProgress(++done, songs.length); }));
    }
    return out;
  }

  /* ---- Gerät & Steuerung ---- */
  async function devices() { return (await api('/me/player/devices'))?.devices || []; }
  async function pickDevice() {
    const d = await devices();
    const pref = get('dev');
    const dev = d.find(x => x.is_active) || d.find(x => x.id === pref) || d.find(x => x.type === 'Smartphone') || d[0];
    if (!dev) throw new SpotifyError('NO_DEVICE', 'Kein Spotify-Gerät gefunden.');
    set('dev', dev.id);
    return dev;
  }
  /** Spielt eine Liste ab Position `start`. Gibt die Liste der Songs zurück, die bei Spotify gefunden wurden. */
  async function playList(songs, start, shuffle, onProgress) {
    const uris = await resolveAll(songs, onProgress);
    const found = songs.map((s, i) => ({ s, uri: uris[i] })).filter(x => x.uri);
    if (!found.length) throw new SpotifyError('NOT_FOUND', 'Keiner dieser Songs ist bei Spotify verfügbar.');
    let pos = found.findIndex(x => x.s === songs[start]); if (pos < 0) pos = 0;
    const dev = await pickDevice();
    await api(`/me/player/shuffle?state=${!!shuffle}&device_id=${dev.id}`, { method: 'PUT' }).catch(() => {});
    await api(`/me/player/play?device_id=${dev.id}`, { method: 'PUT', body: JSON.stringify({ uris: found.map(x => x.uri).slice(0, 500), offset: { position: pos } }) });
    return { found: found.map(x => x.s), missing: songs.length - found.length, device: dev.name };
  }
  const ctl = {
    pause: () => api('/me/player/pause', { method: 'PUT' }),
    resume: () => api('/me/player/play', { method: 'PUT' }),
    next: () => api('/me/player/next', { method: 'POST' }),
    prev: () => api('/me/player/previous', { method: 'POST' }),
    seek: ms => api(`/me/player/seek?position_ms=${Math.round(ms)}`, { method: 'PUT' }),
    shuffle: on => api(`/me/player/shuffle?state=${!!on}`, { method: 'PUT' }),
    repeat: on => api(`/me/player/repeat?state=${on ? 'track' : 'off'}`, { method: 'PUT' })
  };
  async function state() {
    const j = await api('/me/player');
    if (!j || !j.item) return null;
    const t = j.item;
    return {
      uri: t.uri, title: t.name, artist: t.artists.map(a => a.name).join(', '),
      cover: (t.album.images[0] || {}).url || '', spotify: t.external_urls?.spotify || '',
      playing: j.is_playing, progress: j.progress_ms, duration: t.duration_ms,
      shuffle: j.shuffle_state, repeat: j.repeat_state !== 'off', device: j.device?.name || '', at: Date.now()
    };
  }

  const songIdForUri = uri => { const k = Object.keys(cache).find(id => cache[id] === uri); return k == null ? null : Number(k); };

  return { SpotifyError, songIdForUri, login, logout, handleRedirect, connected, clientId, redirectUri, playList, ctl, state, devices, setClient: id => set('client', id.trim()) };
})();
