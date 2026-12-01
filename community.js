// Comunidad segura: presencia pasiva por materia (lounge) y tabla semanal sin toxicidad (board).
// Sin chat abierto ni texto libre de tareas; la tabla premia la constancia semanal con tope diario saludable.
import { firebaseConfig } from './firebase-config.js';
import { firebase, ensureUser } from './fb.js';

const box = document.getElementById('community');
const pill = document.getElementById('lounge-pill');
const store = {
  get(k, d) { try { const v = localStorage.getItem('pf:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pf:' + k, JSON.stringify(v)); } catch {} }
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLORS = ['#5bc8d6', '#7d9cf5', '#a58cf0', '#e0a85c', '#6fd09a', '#e38aa8', '#9fc86a', '#d6b25b'];
const colorOf = (uid) => COLORS[[...uid].reduce((n, ch) => n + ch.charCodeAt(0), 0) % COLORS.length];

// Normaliza cualquier nombre/id de materia a [a-z0-9-]{2,48} para las reglas de RTDB
function subjectKeyOf(subId, subName) {
  const subs = store.get('subjects', []);
  const found = subs.find((s) => s.id === subId);
  if (found?.cat) return String(found.cat).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 48);
  const raw = (subName || found?.name || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  return raw.length >= 2 ? raw : '';
}

// Clave ISO semanal YYYY-Www (ej. 2026-W48)
function weekKeyOf(d = new Date()) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - day);
  const yStart = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
  const w = Math.ceil((((x - yStart) / 86400000) + 1) / 7);
  return `${x.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}

function weekStartMs(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = x.getDay() || 7; // lunes = 1
  x.setDate(x.getDate() - (day - 1));
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

// Calcula constancia semanal de la materia actual con tope saludable (máx 6 pomos útiles/día)
function calcWeeklyStats(subId) {
  const log = store.get('log', []);
  const start = weekStartMs();
  const byDay = new Map();
  for (const item of log) {
    if (!item || item.ts < start) continue;
    if (subId && item.sub !== subId) continue;
    const d = new Date(item.ts);
    const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    byDay.set(k, (byDay.get(k) || 0) + 1);
  }
  const days = Math.min(7, byDay.size);
  let rawPomos = 0;
  let cappedPomos = 0;
  for (const c of byDay.values()) {
    rawPomos += c;
    cappedPomos += Math.min(6, c);
  }
  const pomos = Math.min(56, rawPomos);
  const score = Math.min(200, days * 15 + cappedPomos * 2);
  return { days, pomos, score };
}

let fb = null, uid = null, isGoogle = false, alias = '';
let curKey = '', curName = '', curSubId = '';
// La comunidad es opcional: no se conecta ni publica nada hasta que la activás
let loungeOn = store.get('lounge-on', false) === true;
const firstName = (n) => String(n || '').trim().split(/s+/)[0].slice(0, 20);
let loungeUnsub = null, boardUnsub = null, presenceRef = null;
let loungePeers = {}, boardRows = {}, lastPush = '';

async function initFb() {
  if (fb) return fb;
  const user = await ensureUser();
  uid = user.uid;
  isGoogle = !user.isAnonymous;
  alias = firstName(store.get('room-name', '') || user.displayName) || 'Estudiante';
  const { db, api, auth, authApi } = await firebase();
  authApi.onAuthStateChanged(auth, (u) => {
    if (!u) return;
    uid = u.uid;
    isGoogle = !u.isAnonymous;
    alias = firstName(store.get('room-name', '') || u.displayName) || 'Estudiante';
    syncPresence(true);
    syncBoard();
    render();
  });
  fb = { db, api };
  return fb;
}

function updatePill() {
  if (!pill) return;
  if (!curKey || !loungeOn) { pill.hidden = true; return; }
  const now = Date.now();
  // Solo cuenta a los demás (no a vos)
  const active = Object.entries(loungePeers).filter(([id, m]) => id !== uid && m && (now - (m.seen || 0)) < 2 * 3600000);
  const focusing = active.filter(([, m]) => m.running && m.mode === 'focus').length;
  if (!active.length) { pill.hidden = true; return; }
  pill.hidden = false;
  pill.textContent = focusing
    ? `${focusing} ${focusing === 1 ? 'persona enfocada' : 'personas enfocadas'} en ${curName} ahora`
    : `${active.length} ${active.length === 1 ? 'persona más' : 'personas más'} estudiando ${curName}`;
}

async function syncPresence(force = false) {
  if (!fb || !curKey) return;
  const { db, api } = fb;
  if (!loungeOn) {
    if (presenceRef) {
      try { await api.onDisconnect(presenceRef).cancel(); await api.remove(presenceRef); } catch {}
      presenceRef = null; lastPush = '';
    }
    return;
  }
  const st = window.__focoState || {};
  const payload = {
    alias: alias.slice(0, 20),
    mode: st.mode || 'focus',
    running: !!st.running,
    ...(st.running && st.endAt ? { endAt: Math.round(st.endAt) } : {})
  };
  const key = JSON.stringify(payload);
  if (!force && key === lastPush) return;
  lastPush = key;
  const ref = api.ref(db, `lounge/${curKey}/${uid}`);
  if (presenceRef?.toString() !== ref.toString()) {
    if (presenceRef) {
      try { await api.onDisconnect(presenceRef).cancel(); await api.remove(presenceRef); } catch {}
    }
    presenceRef = ref;
    api.onDisconnect(presenceRef).remove().catch(() => {});
  }
  api.set(presenceRef, { ...payload, seen: api.serverTimestamp() }).catch(() => {});
}

async function syncBoard() {
  if (!fb || !curKey || !isGoogle || !loungeOn) return;
  const stats = calcWeeklyStats(curSubId);
  if (!stats.days) return;
  const { db, api } = fb;
  const wk = weekKeyOf();
  api.set(api.ref(db, `board/${wk}/${curKey}/${uid}`), {
    alias: alias.slice(0, 20),
    days: stats.days,
    pomos: stats.pomos,
    score: stats.score,
    at: api.serverTimestamp()
  }).catch(() => {});
}

function subscribeSubject(subId, subName) {
  const nextKey = subjectKeyOf(subId, subName);
  curSubId = subId || '';
  curName = subName || '';
  if (nextKey === curKey) { render(); return; }
  loungeUnsub?.(); loungeUnsub = null;
  boardUnsub?.(); boardUnsub = null;
  if (presenceRef && fb) {
    const old = presenceRef; presenceRef = null; lastPush = '';
    fb.api.onDisconnect(old).cancel().catch(() => {});
    fb.api.remove(old).catch(() => {});
  }
  curKey = nextKey;
  loungePeers = {}; boardRows = {};
  updatePill();
  if (!curKey || !fb) { render(); return; }
  const { db, api } = fb;
  loungeUnsub = api.onValue(api.ref(db, `lounge/${curKey}`), (s) => {
    loungePeers = s.val() || {};
    updatePill();
    render();
  });
  const wk = weekKeyOf();
  boardUnsub = api.onValue(api.ref(db, `board/${wk}/${curKey}`), (s) => {
    boardRows = s.val() || {};
    render();
  });
  syncPresence(true);
  syncBoard();
}

function render() {
  if (!box) return;
  if (!firebaseConfig) { box.hidden = true; return; }
  box.hidden = false;
  if (!loungeOn) {
    box.innerHTML = `
      <div class="comm-sec">
        <h3>Comunidad por materia</h3>
        <p class="hint">Mirá cuántas personas están estudiando tu misma materia ahora, sin chat, y sumate a la tabla de constancia semanal. Los demás solo ven tu primer nombre y si estás en foco o en descanso.</p>
        <button class="add sm" id="comm-on">Activar comunidad</button>
      </div>`;
    box.querySelector('#comm-on').addEventListener('click', () => {
      loungeOn = true; store.set('lounge-on', true);
      initFb().then(() => { const d = window.__focoState || {}; subscribeSubject(d.subId || '', d.sub || ''); }).catch(() => render());
      render();
    });
    return;
  }

  if (!curKey) {
    box.innerHTML = `
      <div class="comm-sec">
        <h3>Comunidad por materia</h3>
        <p class="hint">Elegí una materia debajo del reloj para ver quién está estudiando lo mismo en silencio y sumarte a la constancia semanal.</p>
      </div>`;
    return;
  }

  const now = Date.now();
  const peers = Object.entries(loungePeers)
    .filter(([, m]) => m && (now - (m.seen || 0)) < 2 * 3600000)
    .sort(([a], [b]) => (a === uid ? -1 : b === uid ? 1 : 0));

  // Tabla semanal sin toxicidad: ordenada por constancia (score), mostrando entorno cercano
  const allRows = Object.entries(boardRows)
    .map(([id, r]) => ({ id, ...r }))
    .sort((a, b) => (b.score - a.score) || (b.days - a.days));
  const totalPomos = allRows.reduce((n, r) => n + (r.pomos || 0), 0);
  const myIdx = allRows.findIndex((r) => r.id === uid);
  const visibleRows = myIdx >= 0
    ? allRows.slice(Math.max(0, myIdx - 2), Math.min(allRows.length, myIdx + 3))
    : allRows.slice(0, 5);
  const myStats = calcWeeklyStats(curSubId);

  box.innerHTML = `
    <div class="comm-sec">
      <div class="comm-head">
        <h3>Sala silenciosa · ${esc(curName)}</h3>
        <label class="check sm"><input type="checkbox" id="comm-lounge-toggle" ${loungeOn ? 'checked' : ''}> Mostrarme</label>
      </div>
      <p class="hint">Presencia pasiva sin chat. Solo ves en qué ritmo está cada persona que estudia ${esc(curName)}.</p>
      ${peers.length ? `<ul class="comm-peers">${peers.slice(0, 12).map(([id, m]) => {
        const st = m.running ? (m.mode === 'focus' ? 'Enfocado' : 'Descanso') : 'En pausa';
        return `<li class="${m.running && m.mode === 'focus' ? 'on' : ''}">
          <span class="avatar sm" style="--c:${colorOf(id)}">${esc((m.alias || 'E').slice(0, 1).toUpperCase())}</span>
          <span><b>${esc(m.alias || 'Estudiante')}${id === uid ? ' (vos)' : ''}</b><small>${st}</small></span>
        </li>`;
      }).join('')}</ul>` : '<p class="hint">Todavía no hay nadie más en esta materia ahora.</p>'}
    </div>
    <div class="comm-sec">
      <div class="comm-head">
        <h3>Constancia semanal · ${esc(curName)}</h3>
        <span class="comm-meta">${totalPomos} pomodoros colectivos</span>
      </div>
      <p class="hint">Premia los días activos de la semana (con tope saludable de 6 pomos/día) y muestra solo tu grupo cercano.</p>
      ${!isGoogle ? `<p class="hint">Entrá con tu cuenta de Google (botón <b>Foco</b> arriba) para sumar tu constancia semanal.</p>` : ''}
      ${visibleRows.length ? `<ol class="comm-board">${visibleRows.map((r) => {
        const pos = allRows.findIndex((x) => x.id === r.id) + 1;
        return `<li class="${r.id === uid ? 'me' : ''}">
          <span class="pos">#${pos}</span>
          <span class="name">${esc(r.alias)}${r.id === uid ? ' (vos)' : ''}</span>
          <span class="days">${r.days} ${r.days === 1 ? 'día' : 'días'}</span>
          <span class="score">${r.score} pts</span>
        </li>`;
      }).join('')}</ol>` : `<p class="hint">${isGoogle && myStats.days ? 'Sincronizando tu constancia…' : 'Completá un pomodoro esta semana para inaugurar la tabla.'}</p>`}
    </div>`;

  box.querySelector('#comm-lounge-toggle')?.addEventListener('change', (e) => {
    loungeOn = e.target.checked;
    store.set('lounge-on', loungeOn);
    syncPresence(true);
    if (!loungeOn) { loungeUnsub?.(); boardUnsub?.(); loungeUnsub = boardUnsub = null; curKey = ''; loungePeers = {}; boardRows = {}; }
    updatePill();
    render();
  });
}

window.addEventListener('foco:state', (e) => {
  if (!loungeOn) return;
  const d = e.detail || {};
  initFb().then(() => {
    subscribeSubject(d.subId || '', d.sub || '');
    syncPresence(false);
  }).catch(() => {});
});

window.addEventListener('foco:saved', (e) => {
  if (e.detail === 'log' && loungeOn) initFb().then(() => syncBoard()).catch(() => {});
});

if (firebaseConfig && loungeOn) {
  initFb().then(() => {
    const d = window.__focoState || {};
    subscribeSubject(d.subId || '', d.sub || '');
  }).catch(() => render());
}
else render();
