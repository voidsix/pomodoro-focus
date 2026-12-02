// Asistente proactivo de bloqueo: detecta fricción local (pausas, saltos, distracciones o temas difíciles)
// y ofrece micro-pasos accionables o bajar a ritmo suave, usando /coach con fallback offline.
import { proConfig } from './firebase-config.js';
import { ensureUser } from './fb.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('pf:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pf:' + k, JSON.stringify(v)); } catch {} }
};

const COOLDOWN_MS = 25 * 60 * 1000;
const WINDOW_MS = 20 * 60 * 1000;
const events = []; // [{ type, ts, ... }]
let lastShown = store.get('coach-at', 0);

function recent(type) {
  const cut = Date.now() - WINDOW_MS;
  return events.filter((e) => e.ts >= cut && (!type || e.type === type));
}

function detectBlock(sig) {
  if (Date.now() - lastShown < COOLDOWN_MS) return null;
  if (sig.type === 'hard' && (sig.pomos || 1) >= 2) {
    return { reason: 'hard-topic', title: `¿Te trabaste con "${sig.topicName || sig.task || 'este tema'}"?`, detail: sig };
  }
  if (recent('pause').length >= 3) {
    return { reason: 'frequent-pauses', title: 'Noté varias pausas seguidas en este bloque', detail: sig };
  }
  if (recent('skip').length >= 2) {
    return { reason: 'early-skips', title: 'Venís saltando bloques antes de terminar', detail: sig };
  }
  if (recent('note').length >= 3) {
    return { reason: 'distractions', title: 'Muchas distracciones en pocos minutos', detail: sig };
  }
  return null;
}

function localSteps(reason, topic) {
  if (reason === 'distractions') {
    return {
      message: 'Tu cabeza está saltando de tema. Hagamos un reinicio rápido:',
      steps: [
        'Elegí una sola cosa mínima para los próximos 10 minutos.',
        'Dejá el celular lejos o activá el modo zen (Z).',
        'Anotá el resto en Distracciones y cerrá las pestañas extra.'
      ]
    };
  }
  if (reason === 'hard-topic') {
    return {
      message: topic ? `"${topic}" viene pesado. Probá achicarlo así:` : 'Este tema viene pesado. Probá achicarlo así:',
      steps: [
        'Escribí en 1 oración qué parte puntual no te sale.',
        'Buscá un ejemplo resuelto y copialo paso a paso.',
        'Hacé un bloque suave de 15 min y después decidí si seguís.'
      ]
    };
  }
  return {
    message: 'A veces el bloque se hace largo cuando el objetivo es muy grande:',
    steps: [
      'Pasá a Arranque suave (15 min) para bajar la fricción.',
      'Definí una meta visible: "leer 2 páginas" o "1 ejercicio".',
      'Tomate 3 min de agua/estiramiento antes de retomar.'
    ]
  };
}

async function fetchCoachSteps(block) {
  const notes = (store.get('notes', []) || []).slice(0, 3).map((n) => n.t).filter(Boolean);
  try {
    if (!proConfig?.api) throw new Error('no-api');
    const u = await ensureUser();
    const token = await u.getIdToken();
    const r = await fetch(proConfig.api.replace(/\/$/, '') + '/coach', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subject: block.detail.subject || '',
        topic: block.detail.topicName || block.detail.task || '',
        signal: block.reason,
        notes
      })
    });
    if (!r.ok) throw new Error('http-' + r.status);
    const j = await r.json();
    if (j.message && Array.isArray(j.steps) && j.steps.length) return j;
  } catch {}
  return localSteps(block.reason, block.detail.topicName || block.detail.task);
}

function showCoach(block, auto = false) {
  if (document.querySelector('.coach') || document.querySelector('.rate')) return;
  lastShown = Date.now();
  store.set('coach-at', lastShown);

  const box = document.createElement('div');
  box.className = 'rate coach';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Asistente de foco');
  box.innerHTML = `
    <button class="rate-x" aria-label="Cerrar">×</button>
    <span class="coach-badge">✨ Asistente con IA</span>
    <p>${esc(block.title)}</p>
    <small class="coach-what">La IA lee tu materia, tu tema y las distracciones que anotaste, y te arma 3 pasos cortos para volver a arrancar.</small>
    <div class="coach-actions">
      <button class="ghost sm" data-coach="suave">Pasar a 15′ suave</button>
      <button class="add sm" data-coach="ai">✨ Pedir 3 pasos</button>
    </div>
    <div class="coach-body" hidden></div>
    <button type="button" class="link coach-off" data-coach="off">No mostrar más el asistente</button>`;
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add('on'));
  // auto: abre y pide los 3 pasos sin esperar el toque
  if (auto) setTimeout(() => box.querySelector('[data-coach="ai"]')?.click(), 0);

  const close = () => { box.classList.remove('on'); setTimeout(() => box.remove(), 350); };
  const autoClose = setTimeout(() => { if (box.isConnected) close(); }, 90000);

  box.addEventListener('click', async (e) => {
    if (e.target.closest('.rate-x')) { clearTimeout(autoClose); return close(); }
    const act = e.target.closest('[data-coach]')?.dataset.coach;
    if (act === 'off') { clearTimeout(autoClose); window.dispatchEvent(new CustomEvent('foco:coach-off')); return close(); }
    if (act === 'suave') {
      window.dispatchEvent(new CustomEvent('foco:coach-apply', { detail: { preset: 'suave' } }));
      clearTimeout(autoClose);
      return close();
    }
    if (act === 'ai') {
      clearTimeout(autoClose);
      const body = box.querySelector('.coach-body');
      const btn = box.querySelector('[data-coach="ai"]');
      btn.disabled = true; btn.textContent = 'Pensando…';
      const res = await fetchCoachSteps(block);
      body.hidden = false;
      body.innerHTML = `
        <p class="coach-msg">${esc(res.message)}</p>
        <ul class="coach-steps">${res.steps.map((s) => `
          <li><span>${esc(s)}</span><button class="link sm" data-step="${esc(s)}">Usar</button></li>`).join('')}
        </ul>`;
      btn.remove();
      return;
    }
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step) {
      window.dispatchEvent(new CustomEvent('foco:coach-apply', { detail: { taskText: step } }));
      close();
    }
  });
}

window.addEventListener('foco:signal', (e) => {
  const sig = e.detail;
  if (!sig || !sig.type) return;
  if (document.body.classList.contains('coach-off')) return;
  if (sig.type === 'ask') {
    const what = sig.topicName || sig.task;
    showCoach({ reason: 'pidió ayuda para arrancar', title: what ? `¿Te trabaste con "${what}"?` : '¿Te trabaste?', detail: sig });
    return;
  }
  events.push({ ...sig, ts: Date.now() });
  if (events.length > 30) events.splice(0, events.length - 30);
  const block = detectBlock(sig);
  if (block) setTimeout(() => showCoach(block), 400);
});
