{
  // ---------- Almacenamiento seguro ----------
  // Lo que se sincroniza con la cuenta Pro: se anota cuándo cambió y se avisa a account.js
  const SYNC_KEYS = ['settings', 'log', 'subjects', 'notes'];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pf:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) {
      try {
        localStorage.setItem('pf:' + k, JSON.stringify(v));
        if (SYNC_KEYS.includes(k)) {
          const m = JSON.parse(localStorage.getItem('pf:mtime') || '{}'); m[k] = Date.now();
          localStorage.setItem('pf:mtime', JSON.stringify(m));
          window.dispatchEvent(new CustomEvent('foco:saved', { detail: k }));
        }
      } catch {}
    }
  };
  // Foco Pro: lo confirma account.js (con la cuenta); mientras tanto se usa lo último conocido
  let pro = !!store.get('pro', null);
  const isPro = () => pro;
  const paywall = (why) => window.dispatchEvent(new CustomEvent('foco:paywall', { detail: why }));

  const PRESETS = [
    { id: 'clasico', name: 'Clásico', focus: 25, short: 5, long: 15, every: 4 },
    { id: 'suave', name: 'Arranque suave', focus: 15, short: 3, long: 10, every: 4 },
    { id: 'profundo', name: 'Profundo', focus: 50, short: 10, long: 30, every: 3 },
    { id: 'flow', name: 'Flow', focus: 90, short: 20, long: 30, every: 2 }
  ];
  const LABELS = { focus: 'Tiempo de foco', short: 'Descanso corto', long: 'Descanso largo' };
  const DEFAULTS = {
    focus: 25, short: 5, long: 15, every: 4, autoStart: false, sound: true, notify: false, coach: true,
    ambient: 'none', ambientVol: 50, ambientBreaks: false, music: 'none', musicVol: 45, freq: 'none', freqVol: 60, alarm: 'bell', skin: 'mar', style: 'clasico'
  };
  const STYLES = [
    { id: 'clasico', name: 'Clásico', desc: 'ondas suaves', icon: '🌊' },
    { id: 'minimalista', name: 'Minimalista', desc: 'limpio, sin ondas', icon: '◻' },
    { id: 'bosque', name: 'Bosque', desc: 'selva oscura inmersiva', icon: '🌲' },
    { id: 'biblioteca', name: 'Biblioteca', desc: 'escritorio cálido', icon: '🪔' },
    { id: 'programacion', name: 'Programación', desc: 'código y terminal', icon: '💻' },
    { id: 'quantum', name: 'Quantum', desc: 'órbitas de electrones', icon: '⚛' },
    { id: 'fisica', name: 'Física', desc: 'campo magnético', icon: '🧲' },
    { id: 'matematica', name: 'Matemática', desc: 'ejes y funciones', icon: '📐' },
    { id: 'biologia', name: 'Biología', desc: 'ADN y células', icon: '🧬' },
    { id: 'medieval', name: 'Medieval', desc: 'tinta y serif clásica', icon: '📜' },
    { id: 'quimica', name: 'Química', desc: 'moléculas y enlaces', icon: '⚗' },
    { id: 'espacio', name: 'Espacio', desc: 'estrellas y anillos', icon: '🪐' },
    { id: 'lluvia', name: 'Lluvia', desc: 'gotas en el vidrio', icon: '🌧' },
    { id: 'tubos', name: 'Tubos', desc: 'reloj nixie de taller', icon: '💡' },
    { id: 'mifoto', name: 'Mi foto', desc: 'tu propia imagen', icon: '🖼' }
  ];
  const SKINS = [
    { id: 'mar', name: 'Mar', desc: 'verde agua', bg: '#04141a', a: ['#1fcab5', '#2a9fd8'] },
    { id: 'noche', name: 'Noche', desc: 'azul violeta', bg: '#0a0b10', a: ['#5b7cfa', '#9b6cf6'] },
    { id: 'bosque', name: 'Bosque', desc: 'verdes suaves', bg: '#08120c', a: ['#4fc27c', '#2aa89a'] },
    { id: 'claro', name: 'Claro', desc: 'para estudiar de día', bg: '#f3f6f6', a: ['#0fa596', '#2a7fd8'] },
    { id: 'atardecer', name: 'Atardecer', desc: 'ámbar y durazno', bg: '#140d0a', a: ['#f0a35e', '#e57f8a'], pro: true },
    { id: 'lavanda', name: 'Lavanda', desc: 'lila sereno', bg: '#0f0c16', a: ['#b49cf5', '#7fa6f0'], pro: true },
    { id: 'grafito', name: 'Grafito', desc: 'blanco y negro', bg: '#0b0b0c', a: ['#d9dde3', '#8f97a3'], pro: true },
    { id: 'arena', name: 'Arena', desc: 'cálido y suave', bg: '#13110c', a: ['#e2c48a', '#b9a06a'], pro: true },
    { id: 'oceano', name: 'Océano', desc: 'azul profundo', bg: '#050b18', a: ['#3d8bfd', '#22c3e6'], pro: true },
    { id: 'aurora', name: 'Aurora', desc: 'verde y violeta', bg: '#070d12', a: ['#3ee0a1', '#9b6cf6'], pro: true }
  ];

  const settings = Object.assign({}, DEFAULTS, store.get('settings', {}));
  let log = store.get('log', []);       // [{ts, min, task}]
  let notes = store.get('notes', []);   // [{ts, t}]
  let subjects = store.get('subjects', []); // [{id, name, exam: 'YYYY-MM-DD' | ''}]
  let currentSub = store.get('subject', '');
  if (!subjects.some((s) => s.id === currentSub)) currentSub = '';
  const SUB_COLORS = ['#5b8bd6', '#4fa387', '#9a82d6', '#d0a05a', '#5aaec0', '#cf7f9f', '#8aab58', '#9a8f86'];
  const saved = store.get('state', {});
  let mode = saved.mode || 'focus';
  let cycle = saved.cycle || 0;         // pomodoros completados en el ciclo actual
  let bonus = saved.bonus || 0;        // minutos extra sumados al descanso actual (en ms)
  let remaining = saved.remaining ?? settings[mode] * 60000;
  let endAt = null;
  let timer = null;
  let curTopic = store.get('topic', ''); // "materia|tema" que se está estudiando (lo pone el botón Estudiar)

  const $ = (s) => document.querySelector(s);
  const el = {
    time: $('#time'), label: $('#label'), dots: $('#dots'), prog: $('#prog'), progGlow: $('#prog-glow'),
    toggle: $('#toggle'), reset: $('#reset'), skip: $('#skip'), task: $('#task'),
    presets: $('#presets'), form: $('#settings'), notes: $('#notes'), noteForm: $('#note-form'),
    note: $('#note'), history: $('#history'), week: $('#week'), ticks: $('#ticks'),
    subject: $('#subject'), countdown: $('#countdown'), subForm: $('#subject-form'),
    subName: $('#subject-name'), subDate: $('#subject-date'), subjects: $('#subjects'), bySubject: $('#by-subject')
  };
  const CIRC = 2 * Math.PI * 88;
  el.task.value = store.get('task', '');

  // ---------- Esfera ----------
  el.ticks.innerHTML = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    const r1 = big ? 70 : 74, r2 = 79;
    const f = (r) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map((n) => n.toFixed(2));
    const [x1, y1] = f(r1), [x2, y2] = f(r2);
    return `<line class="${big ? 'big' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');

  const fmt = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };
  const total = () => settings[mode] * 60000 + (mode === 'focus' ? 0 : bonus);

  function render() {
    const t = fmt(remaining);
    el.time.textContent = t;
    el.label.textContent = LABELS[mode];
    const frac = Math.min(1, Math.max(0, remaining / total()));
    for (const ring of [el.prog, el.progGlow]) {
      ring.style.strokeDasharray = CIRC;
      ring.style.strokeDashoffset = CIRC * (1 - frac);
    }
    el.toggle.textContent = timer ? 'Pausar' : (remaining < total() ? 'Seguir' : 'Empezar');
    document.title = timer ? `${t} · ${mode === 'focus' ? 'Foco' : 'Descanso'}` : 'Foco Pomodoro';
    document.body.dataset.mode = mode;
    document.body.classList.toggle('running', !!timer);
    const zs = subById(currentSub);
    $('#zen-caption').textContent = [zs ? zs.name : '', el.task.value.trim()].filter(Boolean).join(' · ');
    emitState();
    document.querySelectorAll('[data-mode-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modeBtn === 'focus' ? mode === 'focus' : mode !== 'focus')));
    document.querySelectorAll('[data-break]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.break === mode)));
    $('#bk-short').textContent = settings.short; $('#bk-long').textContent = settings.long;
    el.dots.innerHTML = Array.from({ length: settings.every }, (_, i) => `<i class="${i < cycle ? 'on' : ''}"></i>`).join('');
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = (SKINS.find((s) => s.id === settings.skin) || SKINS[0]).bg;
  }

  function persist() {
    // endAt se guarda mientras corre: si cerrás la app, al volver el pomodoro sigue (o se cuenta si ya terminó)
    store.set('state', { mode, cycle, remaining, bonus, endAt: timer ? endAt : null });
  }

  // ---------- Temporizador (basado en hora de fin, sobrevive a pestañas en segundo plano) ----------
  function tick() {
    remaining = endAt - Date.now();
    if (remaining <= 0) { remaining = 0; finish(); return; }
    render();
  }
  function start() {
    unlockAudio();
    endAt = Date.now() + remaining;
    clearInterval(timer);
    timer = setInterval(tick, 250);
    persist(); render(); updateAmbient();
  }
  function pause() {
    clearInterval(timer); timer = null;
    if (endAt) remaining = Math.max(0, endAt - Date.now());
    if (mode === 'focus' && remaining < total() - 5000) emitSignal('pause', { elapsed: total() - remaining });
    persist(); render(); updateAmbient();
  }
  function setMode(m, keepCycle = true) {
    clearInterval(timer); timer = null;
    mode = m; bonus = 0; remaining = total();
    if (!keepCycle) cycle = 0;
    persist(); render(); updateAmbient();
  }

  // quiet: terminó mientras la app estaba cerrada (se cuenta igual, sin alarma ni arranque automático)
  function finish(at = Date.now(), quiet = false) {
    clearInterval(timer); timer = null;
    const wasFocus = mode === 'focus';
    if (wasFocus) {
      const { s: ts, t: tt } = curTopic ? findTopic(curTopic) : {};
      const onTopic = tt && ts && ts.id === currentSub;
      log.push({ ts: at, min: settings.focus, task: el.task.value.trim(), sub: currentSub, ...(onTopic ? { topic: tt.id } : {}) });
      if (onTopic) { tt.pomos = (tt.pomos || 0) + 1; saveSubjects(); setTimeout(() => askRate(curTopic), 600); }
      if (log.length > 2000) log = log.slice(-2000);
      store.set('log', log);
      cycle += 1;
    }
    let next;
    if (wasFocus) next = cycle >= settings.every ? 'long' : 'short';
    else { next = 'focus'; if (mode === 'long') cycle = 0; }
    if (!quiet) alertDone(wasFocus ? '¡Pomodoro completo! Tomate un descanso.' : 'Fin del descanso. A enfocarse.');
    mode = next; bonus = 0; remaining = total();
    persist(); render(); renderStats();
    if (wasFocus && !quiet) { celebrateStreak(); celebrateGoal(); renderPlant(); }
    if (wasFocus && !quiet) setTimeout(() => window.__focoInstall && !document.querySelector('.rate') && offerInstall(), 9000);
    document.body.classList.add('done');
    setTimeout(() => document.body.classList.remove('done'), 2000);
    if (settings.autoStart && !quiet) start(); else updateAmbient();
    if (quiet && wasFocus) showResumeNote();
  }

  // ---------- Sonido: todo se genera con Web Audio (sin archivos, funciona offline) ----------
  let ctx = null;
  function unlockAudio() {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
    } catch { ctx = null; }
    return ctx;
  }

  // Avisos al terminar
  const ALARMS = [
    { id: 'bell', name: 'Campanitas', desc: 'tres notas' },
    { id: 'gong', name: 'Gong', desc: 'grave y largo' },
    { id: 'digital', name: 'Digital', desc: 'bip bip' },
    { id: 'soft', name: 'Suave', desc: 'acorde tranquilo' }
  ];
  function playAlarm(id) {
    const c = unlockAudio(); if (!c) return;
    try {
      const t = c.currentTime + 0.05;
      const tone = (f, at, dur, vol, type = 'sine') => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(g).connect(c.destination);
        o.start(at); o.stop(at + dur + 0.05);
      };
      if (id === 'gong') [[110, 1], [221, 0.5], [332, 0.3], [445, 0.2], [590, 0.12]].forEach(([f, v]) => tone(f, t, 4, 0.4 * v));
      else if (id === 'digital') { for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) tone(1046, t + r * 0.6 + k * 0.14, 0.09, 0.12, 'square'); }
      else if (id === 'soft') { tone(523.25, t, 1.6, 0.25); tone(783.99, t + 0.25, 1.8, 0.18); tone(1046.5, t + 0.5, 2.2, 0.12); }
      else [660, 880, 990].forEach((f, i) => tone(f, t + i * 0.28, 0.5, 0.35));
    } catch {}
  }

  // Sonidos de fondo: cada uno se "graba" en dos bucles de distinto largo que suenan juntos;
  // como no coinciden, la combinación tarda muchos minutos en repetirse.
  const AMBIENTS = [
    { id: 'none', name: 'Silencio', desc: 'sin fondo' },
    { id: 'rain', name: 'Lluvia', desc: 'suave y constante' },
    { id: 'waves', name: 'Olas', desc: 'mar que no para' },
    { id: 'fire', name: 'Chimenea', desc: 'crepitar cálido' },
    { id: 'brown', name: 'Ruido marrón', desc: 'grave, tapa voces' },
    { id: 'white', name: 'Ruido blanco', desc: 'tapa todo' },
    { id: 'clock', name: 'Tic-tac', desc: 'reloj de estudio' },
    // Pro: grabaciones reales (archivos en /sonidos, armados como bucles sin corte)
    { id: 'cafe', name: 'Café', desc: 'murmullo y tazas', pro: true, file: 'sonidos/cafe.mp3' },
    { id: 'storm', name: 'Tormenta', desc: 'lluvia y truenos', pro: true, file: 'sonidos/tormenta.mp3' },
    { id: 'stream', name: 'Arroyo', desc: 'agua que corre', pro: true, file: 'sonidos/arroyo.mp3' },
    { id: 'night', name: 'Noche de campo', desc: 'grillos y brisa', pro: true, file: 'sonidos/noche.mp3' }
  ];
  const FADE = 1.5;
  const LOOPS = { clock: [16], waves: [29, 41] }; // el resto usa [23, 31]
  function noise(c, kind, secs) {
    const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else { // rosa
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    }
    return b;
  }
  function layer(c, buf, vol, filters = []) {
    const s = c.createBufferSource(); s.buffer = buf;
    let node = s;
    for (const [type, f, q] of filters) { const bq = c.createBiquadFilter(); bq.type = type; bq.frequency.value = f; if (q) bq.Q.value = q; node.connect(bq); node = bq; }
    const g = c.createGain(); g.gain.value = vol; node.connect(g).connect(c.destination); s.start(0);
    return g;
  }
  function blip(c, at, f, dur, vol, type = 'sine') {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(c.destination); o.start(at); o.stop(at + dur + 0.01);
  }
  function burst(c, white, at, dur, vol, hp) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = white; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(at, Math.random() * 2, dur + 0.01);
  }
  const RECIPES = {
    white: (c, T) => layer(c, noise(c, 'white', T), 0.6, [['lowpass', 9000]]),
    brown: (c, T) => layer(c, noise(c, 'brown', T), 1),
    rain: (c, T) => {
      layer(c, noise(c, 'pink', T), 0.7, [['highpass', 400], ['lowpass', 7000]]);
      layer(c, noise(c, 'brown', T), 0.5, [['lowpass', 500]]);
      for (let t = 0; t < T; t += 0.02 + Math.random() * 0.1) blip(c, t, 1800 + Math.random() * 2700, 0.03, 0.015 + Math.random() * 0.04);
    },
    waves: (c, T) => {
      // Lecho grave constante: el mar nunca se queda en silencio
      layer(c, noise(c, 'brown', T), 0.6, [['lowpass', 420]]);
      // Agua: olas de duración y fuerza irregulares que suben, rompen y bajan hasta un piso (nunca a cero)
      const wash = c.createBufferSource(); wash.buffer = noise(c, 'pink', T);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.3;
      const g = c.createGain(); wash.connect(lp).connect(g).connect(c.destination); wash.start(0);
      // Espuma: siseo agudo cuando la ola rompe
      const foam = c.createBufferSource(); foam.buffer = noise(c, 'white', T);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
      const fg = c.createGain(); foam.connect(hp).connect(fg).connect(c.destination); foam.start(0);
      const floor = 0.34;
      g.gain.setValueAtTime(floor, 0); lp.frequency.setValueAtTime(600, 0); fg.gain.setValueAtTime(0.004, 0);
      let t = Math.random() * 1.5;
      while (t < T) {
        const period = 5 + Math.random() * 6, peak = 0.75 + Math.random() * 0.6;
        const rise = period * (0.35 + Math.random() * 0.15), crest = t + rise, end = t + period;
        g.gain.setTargetAtTime(peak, t, rise / 3);
        lp.frequency.setTargetAtTime(1300 + Math.random() * 1500, t, rise / 3);
        fg.gain.setTargetAtTime(0.04 + Math.random() * 0.08, Math.max(t, crest - 0.4), 0.25);
        g.gain.setTargetAtTime(floor + Math.random() * 0.18, crest, (end - crest) / 3);
        lp.frequency.setTargetAtTime(480 + Math.random() * 240, crest, (end - crest) / 3);
        fg.gain.setTargetAtTime(0.004, crest + 0.4, (end - crest) / 4);
        t = end - Math.random() * 1.4; // a veces la ola siguiente llega antes de que termine la anterior
      }
    },
    fire: (c, T) => {
      layer(c, noise(c, 'brown', T), 0.6, [['lowpass', 300]]);
      layer(c, noise(c, 'pink', T), 0.12, [['bandpass', 800, 0.7]]);
      const white = noise(c, 'white', 3);
      for (let t = 0; t < T; t += 0.03 + Math.random() * 0.25) burst(c, white, t, 0.004 + Math.random() * 0.012, 0.15 + Math.random() * 0.5, 1500);
    },
    clock: (c, T) => {
      const white = noise(c, 'white', 3);
      for (let k = 0; k < T; k++) {
        blip(c, k, k % 2 ? 1900 : 2400, 0.02, 0.3);
        burst(c, white, k, 0.012, 0.25, 3000);
      }
    },
    // ---- Pro ----
    cafe: (c, T) => {
      // Murmullo: varias "voces" de ruido filtrado en la zona del habla que suben y bajan sin entenderse
      layer(c, noise(c, 'brown', T), 0.35, [['lowpass', 260]]);
      for (let v = 0; v < 5; v++) {
        const s = c.createBufferSource(); s.buffer = noise(c, 'pink', T);
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 350 + v * 170; bp.Q.value = 1.6;
        const g = c.createGain(); s.connect(bp).connect(g).connect(c.destination); s.start(0);
        g.gain.setValueAtTime(0.05, 0);
        for (let t = Math.random(); t < T; t += 0.15 + Math.random() * 0.35) g.gain.setTargetAtTime(0.03 + Math.random() * 0.22, t, 0.06);
      }
      // Tazas y cucharitas, de vez en cuando
      for (let t = 1 + Math.random() * 3; t < T; t += 2.5 + Math.random() * 6) {
        const f = 2600 + Math.random() * 1800, n = 1 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) { blip(c, t + k * 0.11, f, 0.35, 0.025 + Math.random() * 0.03); blip(c, t + k * 0.11, f * 2.7, 0.18, 0.01); }
      }
    },
    storm: (c, T) => {
      layer(c, noise(c, 'pink', T), 0.75, [['highpass', 300], ['lowpass', 6000]]);
      layer(c, noise(c, 'brown', T), 0.55, [['lowpass', 600]]);
      for (let t = 0; t < T; t += 0.015 + Math.random() * 0.06) blip(c, t, 1500 + Math.random() * 3000, 0.03, 0.01 + Math.random() * 0.035);
      // Truenos lejanos: retumbe grave que crece y se apaga despacio
      const s = c.createBufferSource(); s.buffer = noise(c, 'brown', T);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
      const g = c.createGain(); s.connect(lp).connect(g).connect(c.destination); s.start(0);
      g.gain.setValueAtTime(0.05, 0);
      for (let t = 2 + Math.random() * 5; t < T - 4; t += 9 + Math.random() * 12) {
        const peak = 0.9 + Math.random() * 1.1;
        g.gain.setTargetAtTime(peak, t, 0.35 + Math.random() * 0.4);
        g.gain.setTargetAtTime(0.05, t + 1.2 + Math.random() * 1.2, 1.2 + Math.random());
      }
    },
    stream: (c, T) => {
      layer(c, noise(c, 'brown', T), 0.45, [['lowpass', 380]]);
      // Agua que corre: borboteo rápido en medios y agudos
      for (const [f, q, base] of [[900, 1.2, 0.18], [1700, 1.5, 0.12], [3200, 1.1, 0.06]]) {
        const s = c.createBufferSource(); s.buffer = noise(c, 'white', T);
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
        const g = c.createGain(); s.connect(bp).connect(g).connect(c.destination); s.start(0);
        g.gain.setValueAtTime(base, 0);
        for (let t = 0; t < T; t += 0.04 + Math.random() * 0.12) {
          g.gain.setTargetAtTime(base * (0.45 + Math.random() * 1.1), t, 0.03);
          bp.frequency.setTargetAtTime(f * (0.8 + Math.random() * 0.45), t, 0.05);
        }
      }
      for (let t = 0; t < T; t += 0.08 + Math.random() * 0.5) blip(c, t, 500 + Math.random() * 900, 0.06, 0.01 + Math.random() * 0.02);
    },
    night: (c, T) => {
      // Brisa suave que va y viene
      const s = c.createBufferSource(); s.buffer = noise(c, 'pink', T);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const g = c.createGain(); s.connect(lp).connect(g).connect(c.destination); s.start(0);
      g.gain.setValueAtTime(0.25, 0);
      for (let t = 0; t < T; t += 3 + Math.random() * 4) { g.gain.setTargetAtTime(0.15 + Math.random() * 0.3, t, 1.2); lp.frequency.setTargetAtTime(450 + Math.random() * 600, t, 1.5); }
      // Grillos: trinos cortos en grupos, dos "grillos" con tonos y ritmos distintos
      for (const [f, gap, vol] of [[4300, 0.9, 0.035], [4900, 1.35, 0.022]]) {
        for (let t = Math.random() * gap; t < T; t += gap * (0.85 + Math.random() * 0.3)) {
          if (Math.random() < 0.12) continue; // pausas naturales
          for (let k = 0; k < 3 + Math.floor(Math.random() * 2); k++) blip(c, t + k * 0.055, f + Math.random() * 60, 0.04, vol);
        }
      }
    }
  };
  const ambCache = {};
  async function renderLoop(id, loop) {
    const sr = ctx.sampleRate, T = loop + FADE;
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new Off(1, Math.ceil(sr * T), sr);
    RECIPES[id](oc, T);
    const r = await oc.startRendering();
    const src = r.getChannelData(0), n = Math.floor(sr * loop), f = Math.floor(sr * FADE);
    const out = ctx.createBuffer(1, n, sr), d = out.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = src[i];
    // Fundido de potencia constante entre el final y el principio: el bucle no "salta" ni baja de volumen
    for (let i = 0; i < f; i++) { const a = (i / f) * Math.PI / 2; d[i] = src[i] * Math.sin(a) + src[n + i] * Math.cos(a); }
    // Volumen parejo entre sonidos
    let sum = 0, peak = 0;
    for (let i = 0; i < n; i++) { sum += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])); }
    const k = Math.min(0.15 / Math.sqrt(sum / n || 1), 0.95 / (peak || 1));
    for (let i = 0; i < n; i++) d[i] *= k;
    return out;
  }
  // Grabación real: se descarga una vez (queda guardada para usar sin internet) y se iguala el volumen
  async function loadRecording(file) {
    const res = await fetch(file);
    if (!res.ok) throw new Error('no se pudo cargar el sonido');
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    let sum = 0, n = 0, peak = 0;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i += 4) { sum += d[i] * d[i]; n++; peak = Math.max(peak, Math.abs(d[i])); }
    }
    const k = Math.min(0.15 / Math.sqrt(sum / n || 1), 0.95 / (peak || 1));
    for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= k; }
    return [buf];
  }
  async function ambBuffers(id) {
    const rec = AMBIENTS.find((a) => a.id === id && a.file);
    if (!ambCache[id]) ambCache[id] = rec
      ? loadRecording(rec.file).catch(() => Promise.all([23, 31].map((l) => renderLoop(id, l)))) // sin internet: versión sintetizada
      : Promise.all((LOOPS[id] || [23, 31]).map((l) => renderLoop(id, l)));
    try { return await ambCache[id]; } catch (e) { delete ambCache[id]; throw e; }
  }

  // Frecuencias de concentración (en vivo, sin bucles). Tres tipos:
  //  · pulso: acorde cálido cuyo volumen late al ritmo elegido (no necesita auriculares)
  //  · binaural: un tono distinto en cada oído, el cerebro percibe la diferencia (con auriculares)
  //  · fondo modulado: hace latir el propio sonido de fondo, como la música de brain.fm
  const FREQS = [
    { id: 'none', name: 'Sin frecuencias', desc: 'solo el fondo' },
    { id: 'mod16', name: 'Fondo modulado', desc: 'el fondo late a 16 Hz' },
    { id: 'pulse16', name: 'Pulso beta 16 Hz', desc: 'foco · sin auriculares' },
    { id: 'gamma40', name: 'Gamma 40 Hz', desc: 'foco intenso · sin auriculares' },
    { id: 'bin14', name: 'Binaural beta 14 Hz', desc: 'foco · con auriculares' },
    { id: 'alpha10', name: 'Pulso alfa 10 Hz', desc: 'calma · descansos' },
    { id: 'binAlpha10', name: 'Binaural alfa 10 Hz', desc: 'calma · con auriculares' },
    { id: 'theta6', name: 'Binaural theta 6 Hz', desc: 'relajación profunda' },
    { id: 'smr12', name: 'Pulso SMR 12 Hz', desc: 'foco relajado', pro: true },
    { id: 'pulse18', name: 'Beta alta 18 Hz', desc: 'tareas exigentes', pro: true },
    { id: 'bin40', name: 'Binaural gamma 40 Hz', desc: 'foco intenso · auriculares', pro: true }
  ];
  const FREQ_SPEC = {
    pulse16: { kind: 'pulse', rate: 16, depth: 0.14 },
    gamma40: { kind: 'pulse', rate: 40, depth: 0.1 },
    alpha10: { kind: 'pulse', rate: 10, depth: 0.16 },
    bin14: { kind: 'bin', base: 150, beat: 14 },
    binAlpha10: { kind: 'bin', base: 150, beat: 10 },
    theta6: { kind: 'bin', base: 140, beat: 6 },
    smr12: { kind: 'pulse', rate: 12, depth: 0.14 },
    pulse18: { kind: 'pulse', rate: 18, depth: 0.12 },
    bin40: { kind: 'bin', base: 160, beat: 40 },
    mod16: { kind: 'mod', rate: 16, depth: 0.14 }
  };

  // ---------- Cadena de audio ----------
  // fondo → modulador → ecualizador "relajante" → compresor ─┬─ seco ──────────┐
  //                                                          └─ reverb suave ──┼→ limitador → parlantes
  // frecuencias → ecualizador suave ─────────────────────────┴─ (y algo de reverb)
  let bus = null;
  function impulse(c, secs = 2.6) {
    const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4;            // cola algo opaca: suena cálida, no metálica
        d[i] = lp * Math.pow(1 - t, 2.6) * (i < c.sampleRate * 0.012 ? i / (c.sampleRate * 0.012) : 1);
      }
    }
    return b;
  }
  function getBus() {
    if (bus) return bus;
    const c = unlockAudio(); if (!c) return null;
    const biq = (type, f, gain = 0, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; return n; };
    // Limitador final: nada distorsiona aunque todo esté al máximo
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.003; limiter.release.value = 0.25;
    const trim = c.createGain(); trim.gain.value = 0.88; // margen para que los picos nunca lleguen al tope
    limiter.connect(trim).connect(c.destination);
    const reverb = c.createConvolver(); reverb.buffer = impulse(c);
    const wet = c.createGain(); wet.gain.value = 0.22; reverb.connect(wet).connect(limiter);
    // Fondo
    const ambIn = c.createGain();
    const ambMod = c.createGain(); ambMod.gain.value = 1;
    const eq = [
      biq('highpass', 35, 0, 0.7),       // fuera retumbe que no se oye pero cansa
      biq('lowshelf', 180, 2.5),         // graves cálidos
      biq('peaking', 2900, -3.5, 0.9),   // zona más sensible y fatigante del oído
      biq('highshelf', 7500, -5),        // agudos ásperos más suaves
      biq('lowpass', 14000, 0, 0.5)
    ];
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -22; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.03; comp.release.value = 0.4;
    let node = ambIn.connect(ambMod);
    for (const f of eq) node = node.connect(f);
    node.connect(comp);
    const ambDry = c.createGain(); ambDry.gain.value = 1;
    comp.connect(ambDry).connect(limiter);
    const ambSend = c.createGain(); ambSend.gain.value = 0.55; comp.connect(ambSend).connect(reverb);
    // Frecuencias
    const fIn = c.createGain();
    const fEq = biq('highshelf', 5000, -4);
    fIn.connect(fEq).connect(limiter);
    const fSend = c.createGain(); fSend.gain.value = 0.35; fEq.connect(fSend).connect(reverb);
    // Música: cadena limpia (sin el EQ oscuro del fondo), compresor suave y un poco de reverb
    const musIn = c.createGain();
    const musMod = c.createGain(); musMod.gain.value = 1;
    const musEq = biq('highshelf', 9000, -2);
    const musComp = c.createDynamicsCompressor();
    musComp.threshold.value = -24; musComp.knee.value = 10; musComp.ratio.value = 2; musComp.attack.value = 0.02; musComp.release.value = 0.3;
    musIn.connect(musMod).connect(musEq).connect(musComp).connect(limiter);
    const musSend = c.createGain(); musSend.gain.value = 0.12; musComp.connect(musSend).connect(reverb);
    return (bus = { ambIn, ambMod, fIn, musIn, musMod });
  }

  let amb = { id: null, srcs: [], gain: null }, ambToken = 0, previewTimer = null;
  let freq = { id: null, nodes: [], out: null };
  const ambLevel = () => Math.pow(settings.ambientVol / 100, 2) * 1.15;
  const freqLevel = () => Math.pow(settings.freqVol / 100, 1.6) * 1.5;
  function stopAmbient(fade = 0.8) {
    if (!amb.gain) return;
    const { srcs, gain } = amb;
    try { gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 4); srcs.forEach((s) => s.stop(ctx.currentTime + fade)); } catch {}
    amb = { id: null, srcs: [], gain: null };
    renderSounds();
  }
  async function playAmbient(id) {
    if (amb.id === id) return;
    const token = ++ambToken;
    const c = unlockAudio(); if (!c) return;
    const b = getBus(); if (!b) return;
    let bufs;
    try { bufs = await ambBuffers(id); } catch { return; }
    if (token !== ambToken) return; // otro cambio llegó mientras se generaba
    stopAmbient();
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.setTargetAtTime(ambLevel(), c.currentTime, 0.4);
    gain.connect(b.ambIn);
    const each = 1 / Math.sqrt(bufs.length);
    // Cada bucle va hacia un lado: sonido envolvente y menos repetitivo
    const pans = bufs.length > 1 ? [-0.55, 0.55] : [0];
    const srcs = bufs.map((buf, i) => {
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = buf; s.loop = true; g.gain.value = each;
      let tail = s.connect(g);
      if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pans[i] || 0; tail = tail.connect(p); }
      tail.connect(gain); s.start(c.currentTime, Math.random() * buf.duration);
      return s;
    });
    amb = { id, srcs, gain };
    renderSounds();
  }

  function stopFreq(fade = 0.8) {
    if (!freq.out) return;
    const { nodes, out, id } = freq;
    try {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, fade / 4);
      nodes.forEach((n) => n.stop(t + fade));
      if (id === 'mod16' && bus) for (const g of [bus.ambMod, bus.musMod]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, fade / 4); }
    } catch {}
    freq = { id: null, nodes: [], out: null };
    renderSounds();
  }
  function pad(c, dest, nodes, { bright = false, level = 1 } = {}) {
    // Acorde cálido (La mayor abierto con 9na), apenas desafinado para que "respire"
    const osc = (f, type, detune) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.start(); nodes.push(o); return o; };
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright ? 1100 : 650; lp.Q.value = 0.4;
    lp.connect(dest);
    [55, 110, 164.81, 220, 277.18, 329.63, 493.88].forEach((f, i) => {
      for (const det of [-6, 6]) {
        const g = c.createGain(); g.gain.value = (i === 0 ? 0.16 : 0.2 / (1 + i * 0.4)) * level;
        osc(f, i % 2 ? 'triangle' : 'sine', det).connect(g).connect(lp);
      }
    });
    const sweep = c.createGain(); sweep.gain.value = bright ? 500 : 300;
    const o = c.createOscillator(); o.frequency.value = 0.035; o.start(); nodes.push(o); o.connect(sweep).connect(lp.frequency);
  }
  function playFreq(id) {
    if (freq.id === id) return;
    stopFreq();
    const c = unlockAudio(); if (!c) return;
    const b = getBus(); if (!b) return;
    const spec = FREQ_SPEC[id]; if (!spec) return;
    const out = c.createGain(), nodes = [];
    out.gain.setValueAtTime(0, c.currentTime);
    out.gain.setTargetAtTime(freqLevel(), c.currentTime, 0.6);
    out.connect(b.fIn);
    const lfo = (rate, depth, param) => {
      const o = c.createOscillator(); o.frequency.value = rate; o.start(); nodes.push(o);
      const g = c.createGain(); g.gain.value = depth; o.connect(g).connect(param);
    };
    if (spec.kind === 'bin') {
      // Tono base en el oído izquierdo y base + latido en el derecho, sobre un acorde suave sin pulso
      const merger = c.createChannelMerger(2); merger.connect(out);
      [[spec.base, 0], [spec.base + spec.beat, 1]].forEach(([f, ch]) => {
        const o = c.createOscillator(); o.frequency.value = f; o.start(); nodes.push(o);
        const g = c.createGain(); g.gain.value = 0.16; o.connect(g).connect(merger, 0, ch);
      });
      const soft = c.createGain(); soft.gain.value = 0.45; soft.connect(out);
      pad(c, soft, nodes);
    } else if (spec.kind === 'pulse') {
      // El volumen del acorde late entre ~25 % y 100 %, nunca hasta el silencio
      const am = c.createGain(); am.gain.value = 1 - spec.depth; am.connect(out);
      lfo(spec.rate, spec.depth, am.gain);
      pad(c, am, nodes, { bright: spec.bright });
    } else if (spec.kind === 'mod') {
      // Hace latir el sonido de fondo; si no hay fondo elegido, late un acorde suave
      b.ambMod.gain.setValueAtTime(1 - spec.depth, c.currentTime);
      lfo(spec.rate, spec.depth, b.ambMod.gain);
      // también la música, como brain.fm
      b.musMod.gain.setValueAtTime(1 - spec.depth, c.currentTime);
      lfo(spec.rate, spec.depth, b.musMod.gain);
      if (settings.ambient === 'none' && settings.music === 'none') {
        const am = c.createGain(); am.gain.value = 1 - spec.depth; am.connect(out);
        lfo(spec.rate, spec.depth, am.gain);
        pad(c, am, nodes);
      }
    }
    freq = { id, nodes, out };
    renderSounds();
  }

  // ---------- Música para estudiar (grabaciones con licencia libre; ver musica/CREDITOS.md) ----------
  const T = (file, title, by) => ({ file: 'musica/' + file, title, by });
  const MUSIC = [
    { id: 'none', name: 'Sin música', desc: 'solo el fondo' },
    { id: 'piano', name: 'Piano clásico', desc: 'Satie, Chopin, Debussy, Bach', tracks: [
      T('satie-gymnopedie-1.mp3', 'Gymnopédie n.º 1', 'Erik Satie'),
      T('satie-gymnopedie-3.mp3', 'Gymnopédie n.º 3', 'Erik Satie'),
      T('chopin-nocturno-op9-2.mp3', 'Nocturno op. 9 n.º 2', 'Frédéric Chopin'),
      T('chopin-nocturno-op15-1.mp3', 'Nocturno op. 15 n.º 1', 'Frédéric Chopin'),
      T('chopin-nocturno-op72.mp3', 'Nocturno op. 72', 'Frédéric Chopin'),
      T('debussy-clair-de-lune.mp3', 'Clair de lune', 'Claude Debussy'),
      T('debussy-reverie.mp3', 'Rêverie', 'Claude Debussy'),
      T('bach-goldberg-aria.mp3', 'Variaciones Goldberg: Aria', 'J. S. Bach')
    ] },
    { id: 'lofi', name: 'Lo-fi', desc: 'beats tranquilos', pro: true, tracks: [
      T('macleod-study-and-relax.mp3', 'Study and Relax', 'Kevin MacLeod'),
      T('sappheiros-perspective.mp3', 'Perspective', 'Sappheiros'),
      T('currie-lofi.mp3', 'Lofi', 'Caden Currie'),
      T('macleod-tea-roots.mp3', 'Tea Roots', 'Kevin MacLeod'),
      T('macleod-off-to-osaka.mp3', 'Off to Osaka', 'Kevin MacLeod'),
      T('macleod-healing.mp3', 'Healing', 'Kevin MacLeod')
    ] },
    { id: 'jazz', name: 'Jazz suave', desc: 'baladas instrumentales', pro: true, tracks: [
      T('reid-smooth-jazz-ballad-1.mp3', 'Smooth Jazz Ballad n.º 1', 'Claude Reid'),
      T('reid-smooth-jazz-ballad-2.mp3', 'Smooth Jazz Ballad n.º 2', 'Claude Reid'),
      T('macleod-backed-vibes.mp3', 'Backed Vibes', 'Kevin MacLeod'),
      T('macleod-vibe-ace.mp3', 'Vibe Ace', 'Kevin MacLeod'),
      T('macleod-night-on-the-docks.mp3', 'Night on the Docks', 'Kevin MacLeod'),
      T('macleod-i-knew-a-guy.mp3', 'I Knew a Guy', 'Kevin MacLeod'),
      T('macleod-as-i-figure.mp3', 'As I Figure', 'Kevin MacLeod')
    ] }
  ];
  let mus = { id: null, el: null };
  const musLevel = () => Math.pow(settings.musicVol / 100, 2) * 1.6;
  function playMusic(id) {
    if (mus.id === id) return;
    stopMusic();
    const c = unlockAudio(); if (!c) return;
    const b = getBus(); if (!b) return;
    const list = MUSIC.find((m) => m.id === id); if (!list || !list.tracks) return;
    const el = new Audio(); el.preload = 'auto';
    const src = c.createMediaElementSource(el);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, c.currentTime); gain.gain.setTargetAtTime(musLevel(), c.currentTime, 0.8);
    src.connect(gain).connect(b.musIn);
    const order = list.tracks.map((_, i) => i).sort(() => Math.random() - 0.5);
    let n = 0, fails = 0;
    const next = () => {
      if (mus.el !== el) return;
      el.src = list.tracks[order[n++ % order.length]].file;
      el.play().then(() => { fails = 0; renderNowPlaying(); }).catch(() => {});
    };
    el.addEventListener('ended', next);
    el.addEventListener('error', () => { if (++fails < order.length) setTimeout(next, 400); });
    mus = { id, el, gain, src, list, current: () => list.tracks[order[(n - 1 + order.length) % order.length]] };
    next();
    renderSounds();
  }
  function stopMusic(fade = 0.8) {
    if (!mus.el) return;
    const { el, gain, src } = mus;
    mus = { id: null, el: null };
    try { gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 4); } catch {}
    setTimeout(() => { el.pause(); el.removeAttribute('src'); el.load(); try { src.disconnect(); } catch {} }, fade * 1000 + 150);
    renderSounds();
  }
  function renderNowPlaying() {
    const box = $('#now-playing'); if (!box) return;
    const t = mus.el && mus.current ? mus.current() : null;
    box.innerHTML = t ? 'Sonando: <b>' + t.title + '</b> · ' + t.by : '';
    box.hidden = !t;
  }

  // Los sonidos Pro solo suenan con Pro (sin Pro se pueden escuchar 6 s de muestra)
  const locked = (list, id) => !pro && !!(list.find((x) => x.id === id) || {}).pro;
  const allowed = (list, id) => (locked(list, id) ? 'none' : id);
  function wantsSound() { return !!timer && (mode === 'focus' || settings.ambientBreaks); }
  function updateAmbient() {
    if (wantsSound()) {
      clearTimeout(previewTimer); previewTimer = null;
      const a = allowed(AMBIENTS, settings.ambient), f = allowed(FREQS, settings.freq);
      if (a !== 'none') playAmbient(a); else { ambToken++; stopAmbient(); }
      if (f !== 'none') playFreq(f); else stopFreq();
      const m = allowed(MUSIC, settings.music);
      if (m !== 'none') playMusic(m); else stopMusic();
    } else if (!previewTimer) { ambToken++; stopAmbient(); stopFreq(); stopMusic(); }
  }
  function preview(kind, id) {
    if (wantsSound()) { updateAmbient(); return; }
    clearTimeout(previewTimer); previewTimer = null;
    if (kind === 'amb') { if (id === 'none') { ambToken++; stopAmbient(); } else playAmbient(id); }
    else if (kind === 'mus') { if (id === 'none') stopMusic(); else playMusic(id); }
    else if (id === 'none') stopFreq(); else playFreq(id);
    previewTimer = setTimeout(() => { previewTimer = null; if (!wantsSound()) { ambToken++; stopAmbient(1.5); stopFreq(1.5); stopMusic(1.5); } }, kind === 'mus' ? 12000 : 6000);
  }

  function lockedPreview(kind, id) {
    if (!wantsSound()) {
      clearTimeout(previewTimer); previewTimer = null;
      if (kind === 'amb') playAmbient(id); else if (kind === 'mus') playMusic(id); else playFreq(id);
      previewTimer = setTimeout(() => { previewTimer = null; if (!wantsSound()) { ambToken++; stopAmbient(1.5); stopFreq(1.5); stopMusic(1.5); } else updateAmbient(); }, kind === 'mus' ? 12000 : 6000);
    }
    paywall(kind === 'amb' ? 'sounds' : kind === 'mus' ? 'music' : 'freqs');
  }
  function renderSounds() {
    const chip = (x, on, playing) => `<button class="chip${playing ? ' playing' : ''}${x.pro ? ' pro' : ''}${x.pro && !pro ? ' locked' : ''}" data-id="${x.id}" aria-pressed="${on && !(x.pro && !pro)}"><b>${x.name}${x.pro ? '<i class="pro-tag">PRO</i>' : ''}</b><span>${x.desc}</span></button>`;
    $('#ambients').innerHTML = AMBIENTS.map((a) => chip(a, a.id === settings.ambient, a.id === amb.id)).join('');
    $('#freqs').innerHTML = FREQS.map((a) => chip(a, a.id === settings.freq, a.id === freq.id)).join('');
    $('#music').innerHTML = MUSIC.map((a) => chip(a, a.id === settings.music, a.id === mus.id)).join('');
    $('#mus-vol').value = settings.musicVol;
    renderNowPlaying();
    $('#alarms').innerHTML = ALARMS.map((a) => chip(a, a.id === settings.alarm, false)).join('');
    $('#amb-vol').value = settings.ambientVol;
    $('#freq-vol').value = settings.freqVol;
    $('#amb-breaks').checked = settings.ambientBreaks;
  }
  $('#ambients').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    if (locked(AMBIENTS, b.dataset.id)) { lockedPreview('amb', b.dataset.id); return; }
    settings.ambient = b.dataset.id; store.set('settings', settings);
    renderSounds(); preview('amb', settings.ambient);
  });
  $('#freqs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    if (locked(FREQS, b.dataset.id)) { lockedPreview('freq', b.dataset.id); return; }
    settings.freq = b.dataset.id; store.set('settings', settings);
    renderSounds(); preview('freq', settings.freq);
  });
  $('#music').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    if (locked(MUSIC, b.dataset.id)) { lockedPreview('mus', b.dataset.id); return; }
    settings.music = b.dataset.id; store.set('settings', settings);
    renderSounds(); preview('mus', settings.music);
  });
  $('#mus-vol').addEventListener('input', (e) => {
    settings.musicVol = Number(e.target.value); store.set('settings', settings);
    if (mus.gain) mus.gain.gain.setTargetAtTime(musLevel(), ctx.currentTime, 0.05);
  });
  $('#freq-vol').addEventListener('input', (e) => {
    settings.freqVol = Number(e.target.value); store.set('settings', settings);
    if (freq.out) freq.out.gain.setTargetAtTime(freqLevel(), ctx.currentTime, 0.05);
  });
  $('#alarms').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    settings.alarm = b.dataset.id; store.set('settings', settings);
    renderSounds(); playAlarm(settings.alarm);
  });
  $('#amb-vol').addEventListener('input', (e) => {
    settings.ambientVol = Number(e.target.value); store.set('settings', settings);
    if (amb.gain) amb.gain.gain.setTargetAtTime(ambLevel(), ctx.currentTime, 0.05);
  });
  $('#amb-breaks').addEventListener('change', (e) => {
    settings.ambientBreaks = e.target.checked; store.set('settings', settings); updateAmbient();
  });

  // ---------- Temas y Estilos ----------
  const STYLE_HERO_ART = {
    programacion: {
      tags: ['const focus = () => true;', 'while (studying) { commit(); }', 'O(log n)', 'async function solve()', 'git push origin main', '0x7F · 10110101', 'if (!done) retry();', 'export default App;'],
      svg: '<svg class="st-svg" viewBox="0 0 800 500" preserveAspectRatio="none"><path d="M90 120 L40 250 L90 380" /><path d="M710 120 L760 250 L710 380" /><path class="alt" d="M440 80 L360 420" /></svg>',
      dial: [
        [100, 32, '{ }'], [168, 103, '=>'], [100, 174, '</>'], [32, 103, 'fn()'],
        [148, 55, '&&'], [148, 151, '||'], [52, 151, '0x'], [52, 55, 'λ']
      ]
    },
    matematica: {
      tags: ['∫ f(x) dx', 'e^{iπ} + 1 = 0', '∑ n=1..∞', '∂f/∂x', 'lim x→∞', '√(a² + b²)', '∇ × F', 'π ≈ 3.14159'],
      svg: '<svg class="st-svg" viewBox="0 0 800 500" preserveAspectRatio="none"><path d="M0 250 Q100 90 200 250 T400 250 T600 250 T800 250" /><path class="alt" d="M0 250 Q100 410 200 250 T400 250 T600 250 T800 250" /></svg>',
      dial: [
        [100, 32, 'π/2'], [168, 103, '0'], [100, 174, '3π/2'], [32, 103, 'π'],
        [148, 55, '∫'], [148, 151, '∑'], [52, 151, '∂'], [52, 55, '∞']
      ]
    },
    quantum: {
      tags: ['|ψ⟩ = α|0⟩ + β|1⟩', 'iħ ∂ψ/∂t = Ĥψ', 'Δx·Δp ≥ ħ/2', 'E = hν', '⟨φ|ψ⟩', 'Ĥ|n⟩ = Eₙ|n⟩'],
      svg: '<svg class="st-svg" viewBox="0 0 600 600"><ellipse cx="300" cy="300" rx="250" ry="95" transform="rotate(28 300 300)"/><ellipse class="alt" cx="300" cy="300" rx="250" ry="95" transform="rotate(-28 300 300)"/></svg>',
      dial: [
        [100, 32, '|0⟩'], [168, 103, '|+⟩'], [100, 174, '|1⟩'], [32, 103, '|-⟩'],
        [148, 55, 'ψ'], [148, 151, 'ħ'], [52, 151, 'Δ'], [52, 55, 'λ']
      ]
    },
    fisica: {
      tags: ['F = m·a', 'E = mc²', 'τ = r × F', 'p = m·v', 'λ = h/p', 'ω = 2πf', '∇·E = ρ/ε₀'],
      svg: '<svg class="st-svg" viewBox="0 0 800 500"><path d="M60 410 Q320 60 740 360" /><path class="alt" d="M120 120 L260 80 M540 420 L680 350 M120 380 L230 330" /></svg>',
      dial: [
        [100, 32, '0°'], [166, 103, '90°'], [100, 174, '180°'], [34, 103, '270°'],
        [148, 55, 'F⃗'], [148, 151, 'v⃗'], [52, 151, 'a⃗'], [52, 55, 'E']
      ]
    },
    biologia: {
      tags: ['ADN · A-T / C-G', 'ATP → ADP + Pᵢ', 'C₆H₁₂O₆', 'ARN mensajero', 'MITOSIS', 'ÓSMOSIS'],
      svg: '<svg class="st-svg" viewBox="0 0 800 500" preserveAspectRatio="none"><path d="M0 180 C160 60, 240 300, 400 180 C560 60, 640 300, 800 180" /><path class="alt" d="M0 240 C160 360, 240 120, 400 240 C560 360, 640 120, 800 240" /></svg>',
      dial: [
        [100, 32, 'A'], [168, 103, 'T'], [100, 174, 'G'], [32, 103, 'C'],
        [148, 55, '✦'], [148, 151, '✦'], [52, 151, '✦'], [52, 55, '✦']
      ]
    },
    medieval: {
      tags: ['TEMPUS FUGIT', 'CARPE DIEM', 'ORA ET LABORA', 'SCIENTIA POTESTAS EST'],
      svg: '<svg class="st-svg" viewBox="0 0 600 600"><circle cx="300" cy="300" r="245"/><circle class="alt" cx="300" cy="300" r="215"/><path class="alt" d="M300 35 L300 565 M35 300 L565 300"/></svg>',
      dial: [
        [100, 32, 'XII'], [168, 103, 'III'], [100, 174, 'VI'], [32, 103, 'IX'],
        [135, 42, 'I'], [158, 66, 'II'], [158, 138, 'IV'], [135, 163, 'V'],
        [65, 163, 'VII'], [42, 138, 'VIII'], [42, 66, 'X'], [65, 42, 'XI']
      ]
    }
  };
  function renderStyleArt(id) {
    const heroArt = $('#style-art'), dialArt = $('#dial-art');
    const cfg = STYLE_HERO_ART[id];
    if (heroArt) {
      heroArt.innerHTML = cfg
        ? `${cfg.svg}${cfg.tags.map((t, i) => `<span class="st-tag t${i % 8}">${esc(t)}</span>`).join('')}`
        : '';
    }
    if (dialArt) {
      dialArt.innerHTML = cfg
        ? cfg.dial.map(([x, y, txt]) => `<text x="${x}" y="${y}" text-anchor="middle">${esc(txt)}</text>`).join('')
        : '';
    }
  }
  let skinPeek = null;
  function renderSkins() {
    if (!SKINS.some((s) => s.id === settings.skin) || (!pro && SKINS.find((s) => s.id === settings.skin).pro)) settings.skin = 'mar';
    document.documentElement.dataset.skin = settings.skin;
    $('#skins').innerHTML = SKINS.map((s) => `
      <button class="chip${s.pro ? ' pro' : ''}${s.pro && !pro ? ' locked' : ''}" data-skin="${s.id}" aria-pressed="${s.id === settings.skin}">
        <span class="swatch" style="background:radial-gradient(120% 140% at 20% 0%, ${s.a[0]}, transparent 60%), linear-gradient(135deg, ${s.a[0]}66, ${s.a[1]}), ${s.bg}"></span>
        <b>${s.name}${s.pro ? '<i class="pro-tag">PRO</i>' : ''}</b><span>${s.desc}</span>
      </button>`).join('');
    if (!STYLES.some((s) => s.id === settings.style)) settings.style = 'clasico';
    document.documentElement.dataset.style = settings.style;
    renderStyleArt(settings.style);
    const stBox = $('#styles');
    if (stBox) {
      stBox.innerHTML = STYLES.map((s) => `
        <button class="chip" data-style-opt="${s.id}" aria-pressed="${s.id === settings.style}">
          <span class="style-ico" aria-hidden="true">${s.icon}</span>
          <b>${s.name}</b><span>${s.desc}</span>
        </button>`).join('');
    }
  }
  $('#skins').addEventListener('click', (e) => {
    const b = e.target.closest('[data-skin]'); if (!b) return;
    const sk = SKINS.find((x) => x.id === b.dataset.skin);
    if (sk?.pro && !pro) {
      // Vista previa de 4 segundos y después el cartel de Pro
      document.documentElement.dataset.skin = sk.id;
      clearTimeout(skinPeek); skinPeek = setTimeout(() => { document.documentElement.dataset.skin = settings.skin; }, 4000);
      paywall('skins'); return;
    }
    settings.skin = b.dataset.skin; store.set('settings', settings);
    renderSkins(); render();
  });
  $('#styles')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-style-opt]'); if (!b) return;
    if (b.dataset.styleOpt === 'mifoto' && !myPhoto()) { $('#my-photo-in')?.click(); return; }
    settings.style = b.dataset.styleOpt; store.set('settings', settings);
    renderSkins();
  });

  function alertDone(msg) {
    if (settings.sound) playAlarm(settings.alarm);
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {}
    try {
      if (settings.notify && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Foco Pomodoro', { body: msg, icon: 'icon.svg' });
      }
    } catch {}
  }

  // ---------- Ritmos y ajustes ----------
  function renderPresets() {
    el.presets.innerHTML = PRESETS.map((p) => {
      const on = p.focus === settings.focus && p.short === settings.short && p.long === settings.long && p.every === settings.every;
      return `<button class="chip" data-preset="${p.id}" aria-pressed="${on}"><b>${p.name}</b><span>${p.focus}/${p.short} min<br>largo ${p.long} cada ${p.every}</span></button>`;
    }).join('');
  }
  function fillForm() {
    for (const k of ['focus', 'short', 'long', 'every']) el.form.elements[k].value = settings[k];
    for (const k of ['autoStart', 'sound', 'notify', 'coach']) el.form.elements[k].checked = settings[k] !== false && (k === 'coach' || settings[k]);
  }
  // Asistente con IA: se puede apagar en Opciones › Tiempos (oculta el ✨ y los avisos automáticos)
  const applyCoach = () => document.body.classList.toggle('coach-off', settings.coach === false);
  applyCoach();
  window.addEventListener('foco:coach-off', () => { settings.coach = false; if (el.form.elements.coach) el.form.elements.coach.checked = false; applySettings(); toast('Asistente apagado. Lo volvés a prender en Opciones › Tiempos.'); });
  function applySettings() {
    store.set('settings', settings);
    applyCoach();
    renderPresets();
    if (!timer) { remaining = total(); }
    if (cycle > settings.every) cycle = 0;
    persist(); render();
  }

  el.presets.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]'); if (!b) return;
    const p = PRESETS.find((x) => x.id === b.dataset.preset);
    Object.assign(settings, { focus: p.focus, short: p.short, long: p.long, every: p.every });
    fillForm(); applySettings();
  });
  el.form.addEventListener('submit', (e) => e.preventDefault());
  el.form.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.type === 'number') {
      const v = Math.round(Number(t.value));
      const min = Number(t.min), max = Number(t.max);
      settings[t.name] = Math.min(max, Math.max(min, isFinite(v) ? v : DEFAULTS[t.name]));
      t.value = settings[t.name];
    } else {
      settings[t.name] = t.checked;
      if (t.name === 'notify' && t.checked) {
        try {
          const perm = 'Notification' in window ? await Notification.requestPermission() : 'denied';
          if (perm !== 'granted') { settings.notify = false; t.checked = false; }
        } catch { settings.notify = false; t.checked = false; }
      }
      if (t.name === 'sound' && t.checked) unlockAudio();
    }
    applySettings();
  });

  // ---------- Controles ----------
  el.toggle.addEventListener('click', () => (timer ? pause() : start()));
  el.reset.addEventListener('click', () => { pause(); bonus = 0; remaining = total(); persist(); render(); });
  el.skip.addEventListener('click', () => {
    const wasFocus = mode === 'focus';
    if (wasFocus && remaining < total() - 5000) emitSignal('skip', { elapsed: total() - remaining });
    if (wasFocus) setMode('short');
    else { if (mode === 'long') cycle = 0; setMode('focus'); }
  });
  // Arriba solo "Foco" y "Descanso"; adentro del descanso se elige corto o largo
  document.querySelectorAll('[data-mode-btn]').forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.modeBtn;
    if (m === 'focus' ? mode === 'focus' : mode !== 'focus') return;
    setMode(m === 'focus' ? 'focus' : (cycle >= settings.every ? 'long' : 'short'));
  }));
  document.querySelectorAll('[data-break]').forEach((b) => b.addEventListener('click', () => { if (mode !== b.dataset.break) setMode(b.dataset.break); }));
  // +5 min: alarga el descanso actual (corriendo o en pausa)
  $('#plus5').addEventListener('click', () => {
    if (mode === 'focus') return;
    bonus += 5 * 60000; remaining += 5 * 60000;
    if (timer && endAt) endAt += 5 * 60000;
    persist(); render();
  });
  el.task.addEventListener('input', () => {
    store.set('task', el.task.value); emitState();
    // Si cambiás la tarea a mano, el pomodoro deja de contar para el tema
    if (curTopic) { const { t } = findTopic(curTopic); if (!t || t.name !== el.task.value.trim()) { curTopic = ''; store.set('topic', ''); renderTopicSel(); } }
  });

  // ---------- Estado público para las salas de estudio (rooms.js) y coach (coach.js) ----------
  // Se publica en window.__focoState y como evento; rooms.js decide cuándo subirlo.
  function emitSignal(type, extra = {}) {
    const s = subById(currentSub);
    window.dispatchEvent(new CustomEvent('foco:signal', {
      detail: { type, subject: s ? s.name : '', subjectId: currentSub, task: el.task.value.trim(), ...extra }
    }));
  }
  // Botón ✨ de arriba: abre el asistente a pedido, con la materia y el tema de ahora
  $('#coach-btn')?.addEventListener('click', () => { const tp = curTopic && findTopic(curTopic).t; emitSignal('ask', tp ? { topicName: tp.name } : {}); });
  window.addEventListener('foco:coach-apply', (e) => {
    const { preset, taskText } = e.detail || {};
    if (preset === 'suave') {
      const p = PRESETS.find((x) => x.id === 'suave');
      if (p) {
        Object.assign(settings, { focus: p.focus, short: p.short, long: p.long, every: p.every });
        store.set('settings', settings); fillForm(); renderPresets();
        if (!timer) { mode = 'focus'; remaining = total(); persist(); render(); }
      }
    }
    if (typeof taskText === 'string' && taskText.trim()) {
      el.task.value = taskText.trim().slice(0, 80);
      store.set('task', el.task.value);
      curTopic = ''; store.set('topic', ''); renderTopicSel(); render();
    }
  });
  function emitState() {
    const s = subById(currentSub);
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    let today = 0; for (let i = log.length - 1; i >= 0 && log[i].ts >= t0.getTime(); i--) today++;
    const detail = {
      mode, running: !!timer, endAt: timer ? endAt : null,
      remaining: Math.round(remaining / 1000) * 1000,
      started: !!timer || remaining < total() - 1000,
      sub: s ? s.name : '', subId: currentSub, task: el.task.value.trim(), today
    };
    window.__focoState = detail;
    window.dispatchEvent(new CustomEvent('foco:state', { detail }));
  }
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !document.body.classList.contains('opts-open') && !['INPUT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement.tagName)) {
      e.preventDefault(); timer ? pause() : start();
    }
  });

  // ---------- Materias y cuenta regresiva a finales ----------
  const subById = (id) => subjects.find((s) => s.id === id);
  const subColor = (id) => { const i = subjects.findIndex((s) => s.id === id); return i < 0 ? 'var(--muted)' : SUB_COLORS[i % SUB_COLORS.length]; };
  const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function daysUntil(iso) {
    if (!iso) return null;
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((new Date(y, m - 1, d) - t) / 86400000);
  }
  function examText(iso) {
    const d = daysUntil(iso);
    if (d === null) return 'Sin fecha de final';
    if (d < 0) return 'El final ya pasó';
    if (d === 0) return 'Final hoy';
    if (d === 1) return 'Final mañana';
    return `Final en ${d} días`;
  }
  function saveSubjects() { store.set('subjects', subjects); store.set('subject', currentSub); }

  function renderSubjectBar() {
    el.subject.innerHTML = '<option value="">Sin materia</option>' +
      subjects.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
    el.subject.value = currentSub;
    const s = subById(currentSub), ev = s ? nextEval(s) : null, d = ev ? daysUntil(ev.date) : null;
    let msg = '';
    if (s && d !== null && d >= 0) {
      // Corto: entra al lado del nombre de la materia
      const nm = ev.final ? 'Final' : esc(ev.name);
      msg = d === 0 ? `<b>¡${nm} hoy!</b>` : d === 1 ? `${nm} <b>mañana</b>` : `${nm} en <b>${d} días</b>`;
    }
    el.countdown.innerHTML = msg;
    el.countdown.hidden = !msg;
    renderTopicSel();
  }
  // Elegí cualquier tema sin pasar por "Estudiar": el pomodoro cuenta para ese tema
  const LV_MARK = { ok: '✓ ', meh: '◐ ', hard: '● ' };
  let freeTask = false; // eligió "Otra cosa" en el selector de tema
  function renderTopicSel() {
    const sel = $('#topic-sel'); if (!sel) return;
    const s = subById(currentSub); const all = s ? topicsOf(s) : [];
    sel.hidden = !all.length;
    if (!all.length) { sel.innerHTML = ''; el.task.hidden = false; return; }
    const [csub, ctid] = (curTopic || '').split('|');
    const units = [];
    for (const t of all) { const u = t.unit || 'Temas'; let g = units.find((x) => x.u === u); if (!g) units.push(g = { u, ts: [] }); g.ts.push(t); }
    const opt = (t) => `<option value="${t.id}">${(LV_MARK[t.level] || (t.done ? '✓ ' : ''))}${esc(t.name)}</option>`;
    sel.innerHTML = '<option value="">Elegí el tema que vas a estudiar…</option>' +
      (units.length > 1 ? units.map((g) => `<optgroup label="${esc(g.u)}">${g.ts.map(opt).join('')}</optgroup>`).join('') : all.map(opt).join('')) +
      '<option value="__free">Otra cosa (escribila)…</option>';
    const onTopic = csub === s.id && all.some((t) => t.id === ctid);
    sel.value = onTopic ? ctid : (freeTask || el.task.value.trim() ? '__free' : '');
    // El campo de texto solo aparece si elegís "Otra cosa"
    el.task.hidden = sel.value !== '__free';
  }
  function useTopic(ref) {
    const { s, t } = findTopic(ref); if (!s || !t) return;
    el.task.value = t.name; store.set('task', t.name);
    curTopic = ref; store.set('topic', ref);
    if (currentSub !== s.id) setSubject(s.id); else renderTopicSel();
    render();
  }
  $('#topic-sel').addEventListener('change', (e) => {
    const v = e.target.value;
    freeTask = v === '__free';
    if (freeTask) { curTopic = ''; store.set('topic', ''); el.task.value = ''; store.set('task', ''); el.task.hidden = false; el.task.focus(); return; }
    if (v) useTopic(currentSub + '|' + v);
    else { curTopic = ''; store.set('topic', ''); el.task.hidden = true; }
  });

  function renderSubjects() {
    const order = (s) => { const d = daysUntil(s.exam); return d === null ? 1e6 : d < 0 ? 2e6 - d : d; };
    const list = [...subjects].sort((a, b) => order(a) - order(b));
    el.subjects.innerHTML = list.length
      ? list.map((s) => {
          const d = daysUntil(s.exam), soon = d !== null && d >= 0 && d <= 7;
          return `<li class="${s.id === currentSub ? 'on' : ''}">
            <span class="dot" style="background:${subColor(s.id)}"></span>
            <button class="pick" data-pick="${s.id}"><b>${esc(s.name)}</b><small class="${soon ? 'soon' : ''}">${examText(s.exam)}</small></button>
            <button class="del trash" data-del-sub="${s.id}" aria-label="Borrar ${esc(s.name)}" title="Borrar materia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>
          </li>`;
        }).join('')
      : '<li class="empty">Todavía no cargaste materias. Empezá por la que tenés más cerca.</li>';
    renderSubjectBar(); renderPlan();
  }

  function setSubject(id) {
    currentSub = id; saveSubjects(); renderSubjects();
  }

  el.subDate.min = isoToday();
  el.subForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.subName.value.trim(); if (!name) return;
    if (subjects.length >= 20) { el.subName.setCustomValidity('Máximo 20 materias.'); el.subName.reportValidity(); el.subName.setCustomValidity(''); return; }
    let id;
    do { id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } while (subById(id));
    subjects.push({ id, name, exam: el.subDate.value || '' });
    el.subName.value = ''; el.subDate.value = '';
    setSubject(id); renderStats();
  });
  // ---------- Catálogo: materias con el programa oficial separado en temas ----------
  const CATALOG = Array.isArray(window.FOCO_CATALOG) ? window.FOCO_CATALOG : [];
  const norm = (x) => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = (x) => norm(x).split(/[^a-z0-9]+/).filter(Boolean);
  const catById = (id) => CATALOG.find((c) => c.id === id);
  const newTopicId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  // Busca en nombre, institución y unidades. Si escribís una unidad ("cinemática"), queda preseleccionada.
  function searchCatalog(q) {
    const toks = words(q).filter((t) => t.length >= 2 || /\d/.test(t));
    if (!toks.length || norm(q).replace(/\s/g, '').length < 3) return [];
    const hit = (ws, t) => ws.some((w) => w === t || (t.length >= 3 && w.startsWith(t)));
    const out = [];
    for (const c of CATALOG) {
      const own = words(`${c.name} ${c.inst} ${c.keys || ''}`);
      const unitWords = c.units.map((u) => words(u.name));
      let ok = true; const picked = new Set();
      for (const t of toks) {
        const inOwn = hit(own, t);
        const inUnits = unitWords.map((ws, i) => (hit(ws, t) ? i : -1)).filter((i) => i >= 0);
        if (!inOwn && !inUnits.length) { ok = false; break; }
        if (!inOwn) inUnits.forEach((i) => picked.add(i));
      }
      if (ok) out.push({ c, picked: picked.size ? picked : new Set(c.units.map((_, i) => i)), score: toks.filter((t) => hit(words(c.name), t)).length });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 4);
  }
  // Sin Pro, la primera materia del catálogo es gratis (y se le pueden sumar unidades); para más, Pro
  const catFree = () => true; // el catálogo es gratis para todos
  const catBox = $('#cat-pick');
  let catResults = [];
  // "¿No está tu materia? Pedila": los pedidos quedan en la base y así sabemos qué cargar primero
  const askBox = $('#cat-ask');
  let askOpen = false;
  function renderAsk(q, found) {
    const asked = store.get('asked', []);
    if (q.length < 4) { askBox.hidden = true; askOpen = false; return; }
    askBox.hidden = false;
    if (asked.includes(norm(q))) { askBox.innerHTML = '<p class="cat-ask-ok">✓ Ya pediste esta materia. ¡Gracias! Te avisamos cuando esté.</p>'; return; }
    if (found && !askOpen) { askBox.innerHTML = '<button type="button" class="link" data-ask-open>¿No es ninguna de estas? Pedí tu materia</button>'; return; }
    askBox.innerHTML = `<form class="cat-ask-form" data-ask>
        <p><b>${found ? 'Pedí tu materia' : 'No la tenemos todavía'}</b> · Pedila y la sumamos con su programa oficial. Mientras tanto podés cargarla igual y escribir tus temas a mano.</p>
        <input name="name" maxlength="60" value="${esc(q)}" aria-label="Materia" required>
        <input name="uni" maxlength="60" placeholder="Universidad y carrera (ej: UNLP Medicina)" aria-label="Universidad y carrera">
        <button class="add sm" type="submit">Pedir materia</button>
      </form>`;
  }
  askBox.addEventListener('click', (e) => { if (e.target.closest('[data-ask-open]')) { askOpen = true; renderAsk(el.subName.value.trim(), true); } });
  askBox.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-ask]'); if (!f) return;
    e.preventDefault();
    const name = f.elements.name.value.trim().slice(0, 60), uni = f.elements.uni.value.trim().slice(0, 60);
    if (name.length < 2) return;
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const fb = await import('./fb.js');
      await fb.ensureUser();
      const { api, db } = await fb.firebase();
      await api.push(api.ref(db, 'requests'), { name, uni, at: api.serverTimestamp() });
      store.set('asked', [...store.get('asked', []), norm(name), norm(el.subName.value.trim())].slice(-50));
      askBox.innerHTML = '<p class="cat-ask-ok">✓ ¡Listo! Pedido recibido. Mientras tanto, tocá «Agregar» y cargá tus temas a mano.</p>';
    } catch {
      btn.disabled = false; btn.textContent = 'Pedir materia';
      toast('No se pudo enviar el pedido. Revisá tu conexión y probá de nuevo.');
    }
  });
  function renderCatPick() {
    catResults = searchCatalog(el.subName.value);
    renderAsk(el.subName.value.trim(), catResults.length > 0);
    catBox.hidden = !catResults.length;
    catBox.innerHTML = catResults.map(({ c, picked }, k) => {
      const existing = subjects.find((s) => s.cat === c.id);
      const units = c.units.map((u, i) => `
        <label class="cat-unit"><input type="checkbox" data-cat-unit="${k}|${i}" ${picked.has(i) ? 'checked' : ''}>
          <span><b>${i + 1}. ${esc(u.name)}</b><small>${u.topics.length} temas</small></span></label>`).join('');
      return `<article class="cat-card" data-cat="${k}">
          <header><span class="cat-badge">Programa oficial</span><b>${esc(c.name)}</b><small>${esc(c.inst)}</small>${c.source ? `<small class="cat-src">${esc(c.source)}</small>` : ''}</header>
          <p class="cat-q">¿Qué unidades entran?</p>
          <div class="cat-units">${units}</div>
          <div class="cat-actions">
            <button type="button" class="link" data-cat-all="${k}">Todas</button>
            <button type="button" class="add" data-cat-add="${k}"></button>
          </div>
          ${existing ? `<p class="cat-note">Ya tenés ${esc(existing.name)}: las unidades nuevas se suman a esa materia.</p>` : ''}
        </article>`;
    }).join('');
    catResults.forEach((_, k) => updateCatButton(k));
  }
  function catChecked(k) { return [...catBox.querySelectorAll(`[data-cat-unit^="${k}|"]`)].filter((x) => x.checked).map((x) => Number(x.dataset.catUnit.split('|')[1])); }
  function updateCatButton(k) {
    const { c } = catResults[k]; const idx = catChecked(k);
    const n = idx.reduce((sum, i) => sum + c.units[i].topics.length, 0);
    const b = catBox.querySelector(`[data-cat-add="${k}"]`);
    b.classList.toggle('locked', !catFree(c));
    if (!catFree(c)) { b.textContent = n ? `Agregar ${n} temas · Pro` : 'Elegí al menos una unidad'; b.disabled = !n; return; }
    b.textContent = n ? `Agregar ${n} temas` : 'Elegí al menos una unidad';
    b.disabled = !n;
  }
  // Suma las unidades elegidas a la materia (la crea si no existe); no duplica temas ya cargados
  function addFromCatalog(c, unitIdx, { scroll = true } = {}) {
    let s = subjects.find((x) => x.cat === c.id);
    if (!s) {
      if (subjects.length >= 20) { el.subName.setCustomValidity('Máximo 20 materias.'); el.subName.reportValidity(); el.subName.setCustomValidity(''); return; }
      let id;
      do { id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } while (subById(id));
      s = { id, name: c.name, exam: '', cat: c.id, topics: [] };
      subjects.push(s);
    }
    if (el.subDate.value) s.exam = el.subDate.value;
    const list = topicsOf(s), have = new Set(list.map((t) => `${t.unit || ''}|${norm(t.name)}`));
    for (const i of unitIdx) {
      const u = c.units[i];
      for (const name of u.topics) {
        if (list.length >= 120) break;
        if (have.has(`${u.name}|${norm(name)}`)) continue;
        list.push({ id: newTopicId(), name, unit: u.name, done: false });
      }
    }
    // Mantener el orden del programa
    const order = new Map(c.units.map((u, i) => [u.name, i]));
    s.topics = list.map((t, i) => ({ t, i })).sort((a, b) => ((order.get(a.t.unit) ?? 99) - (order.get(b.t.unit) ?? 99)) || a.i - b.i).map((x) => x.t);
    if (scroll) { el.subName.value = ''; el.subDate.value = ''; catBox.hidden = true; catBox.innerHTML = ''; }
    setSubject(s.id); renderStats();
    if (scroll) { window.__focoOpts?.(false); document.getElementById('plan-sec').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  el.subName.addEventListener('input', renderCatPick);
  catBox.addEventListener('change', (e) => { const u = e.target.dataset.catUnit; if (u) updateCatButton(Number(u.split('|')[0])); });
  catBox.addEventListener('click', (e) => {
    const all = e.target.closest('[data-cat-all]');
    if (all) { const k = all.dataset.catAll; catBox.querySelectorAll(`[data-cat-unit^="${k}|"]`).forEach((x) => (x.checked = true)); updateCatButton(Number(k)); return; }
    const add = e.target.closest('[data-cat-add]'); if (!add) return;
    const k = Number(add.dataset.catAdd), idx = catChecked(k);
    if (!catFree(catResults[k].c)) { paywall('catalog'); return; }
    if (idx.length) addFromCatalog(catResults[k].c, idx);
  });

  el.subjects.addEventListener('click', async (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) { setSubject(pick.dataset.pick); return; }
    const del = e.target.closest('[data-del-sub]'); if (!del) return;
    deleteSubject(del.dataset.delSub);
  });
  // Borrar una materia (desde la lista o desde su tarjeta del plan), siempre con confirmación
  async function deleteSubject(id) {
    const s = subById(id); if (!s) return;
    const n = topicsOf(s).length;
    const msg = `¿Borrar "${s.name}"${n ? ` y sus ${n} temas` : ''}? Los pomodoros que ya hiciste quedan en el historial como "Sin materia".`;
    if (!(await ask(msg, 'Borrar'))) return;
    subjects = subjects.filter((x) => x.id !== s.id);
    openPlans.delete(s.id);
    if (currentSub === s.id) currentSub = '';
    saveSubjects(); renderSubjects(); renderStats();
  }
  el.subject.addEventListener('change', () => setSubject(el.subject.value));

  // ---------- Plan de estudio ----------
  // Para cada materia con final: temas que faltan × pomodoros por tema, repartidos en los días
  // que quedan. El día antes del final queda libre para repasar (si hay 3 días o más).
  const openPlans = new Set();
  // Materias con la tarjeta minimizada (se ve hasta «Próximo tema»); se recuerda en este dispositivo
  const minPlans = new Set(store.get('plan-min', []));
  // Guarda el orden de «Para repasar» (ids visibles en el orden nuevo + el resto como estaba)
  function setReviewOrder(sid, ids) {
    const s = subById(sid); if (!s) return;
    const all = planFor(s).weak.map((t) => t.id);
    s.reviewOrder = [...ids, ...all.filter((id) => !ids.includes(id))];
    saveSubjects(); renderPlan();
  }
  let planView = store.get('plan-view', 'cards');
  let planCalMonth = null;
  let planCalDay = isoToday();
  const addDaysIso = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    const x = new Date(y, m - 1, d + n);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  function buildPlanSchedule() {
    const byDate = {}; // iso -> [{ s, color, kind: 'topics'|'review'|'exam', topics: [] }]
    const today = isoToday();
    const push = (iso, entry) => { (byDate[iso] ||= []).push(entry); };
    for (const s of subjects) {
      const p = planFor(s);
      if (p.d === null || p.d < 0) continue;
      const color = subColor(s.id);
      if (s.exam) push(s.exam, { s, color, kind: 'exam', topics: [] });
      for (const pa of parcialesOf(s)) if (pa.date && daysUntil(pa.date) >= 0) push(pa.date, { s, color, kind: 'exam', topics: [] });
      if (p.d === 0) continue;
      const pending = p.pending;
      const studyDays = p.studyDays || (p.d >= 3 ? p.d - 1 : p.d);
      if (p.d >= 3) push(addDaysIso(today, p.d - 1), { s, color, kind: 'review', topics: p.weak.slice(0, 4) });
      if (!pending.length) continue;
      for (let i = 0; i < pending.length; i++) {
        const dayIdx = Math.min(studyDays - 1, Math.floor((i * studyDays) / pending.length));
        const iso = addDaysIso(today, dayIdx);
        let slot = (byDate[iso] ||= []).find((x) => x.s.id === s.id && x.kind === 'topics');
        if (!slot) { slot = { s, color, kind: 'topics', topics: [] }; byDate[iso].push(slot); }
        slot.topics.push(pending[i]);
      }
    }
    return byDate;
  }
  function loadSamplePlan() {
    const today = isoToday();
    const mk = (name, days, items) => ({
      id: 'demo-' + Math.random().toString(36).slice(2, 7),
      name,
      exam: addDaysIso(today, days),
      perTopic: 2,
      topics: items.map(([unit, tname], i) => ({
        id: 'dt-' + i + '-' + Math.random().toString(36).slice(2, 5),
        unit, name: tname, done: false, pomos: 0
      }))
    });
    subjects.push(
      mk('Análisis II', 9, [
        ['Funciones de varias variables', 'Límites y continuidad en R²'],
        ['Funciones de varias variables', 'Derivadas parciales y plano tangente'],
        ['Funciones de varias variables', 'Diferenciabilidad y regla de la cadena'],
        ['Extremos', 'Puntos críticos y Hessiano'],
        ['Extremos', 'Multiplicadores de Lagrange'],
        ['Integrales múltiples', 'Integrales dobles y cambio de orden'],
        ['Integrales múltiples', 'Coordenadas polares y aplicaciones']
      ]),
      mk('Física (03)', 13, [
        ['Cinemática', 'MRU, MRUV y gráficos x(t), v(t)'],
        ['Cinemática', 'Tiro oblicuo y movimiento circular'],
        ['Dinámica', 'Leyes de Newton y diagrama de cuerpo libre'],
        ['Dinámica', 'Rozamiento y cuerpos vinculados'],
        ['Energía', 'Trabajo, energía cinética y potencial'],
        ['Energía', 'Conservación de la energía mecánica']
      ])
    );
    if (!currentSub) currentSub = subjects[0].id;
    saveSubjects(); renderSubjects(); renderPlan(); renderStats();
  }
  const topicsOf = (s) => (Array.isArray(s.topics) ? s.topics : (s.topics = []));
  const perTopicOf = (s) => s.perTopic || 3;
  const doneToday = (subId) => { const k = dayKey(Date.now()); return log.filter((x) => x.sub === subId && dayKey(x.ts) === k).length; };
  // Parciales: cada materia puede tener varios (fecha + unidades que entran). El plan apunta a la próxima evaluación.
  const parcialesOf = (s) => (Array.isArray(s.parciales) ? s.parciales : []);
  function nextEval(s) {
    const evs = parcialesOf(s).filter((p) => p.date).map((p) => ({ ...p, final: false }));
    if (s.exam) evs.push({ id: 'final', name: 'Final', date: s.exam, units: null, final: true });
    if (!evs.length) return null;
    evs.sort((a, b) => a.date.localeCompare(b.date));
    return evs.find((e) => daysUntil(e.date) >= 0) || evs[evs.length - 1];
  }
  function evalText(ev) {
    if (!ev) return 'Sin fecha de examen';
    const d = daysUntil(ev.date), n = ev.final ? 'Final' : ev.name;
    if (d < 0) return `${n}: ya pasó`;
    if (d === 0) return `${n} hoy`;
    if (d === 1) return `${n} mañana`;
    return `${n} en ${d} días`;
  }
  // Temas que entran en la evaluación (si el parcial no tiene unidades elegidas, entran todos)
  const inEval = (ev, t) => !ev || !ev.units || !ev.units.length || ev.units.includes(t.unit || 'Temas');
  function planFor(s) {
    const ev = nextEval(s);
    const d = ev ? daysUntil(ev.date) : null;
    const topics = topicsOf(s), total = topics.length;
    const scope = topics.filter((t) => inEval(ev, t));
    const left = scope.filter((t) => !t.done).length;
    const done = doneToday(s.id);
    // "Para repasar": primero lo que cuesta; si la persona los ordenó arrastrando, manda su orden
    const ro = Array.isArray(s.reviewOrder) && s.reviewOrder.length ? s.reviewOrder : null;
    const hardFirst = (t) => (t.level === 'hard' ? 0 : 1);
    const rank = (t) => { const i = ro ? ro.indexOf(t.id) : -1; return i >= 0 ? i : 1e4 + hardFirst(t); };
    const weak = scope.filter((t) => t.level === 'hard' || t.level === 'meh').sort((a, b) => rank(a) - rank(b));
    const allDone = topics.filter((t) => t.done).length;
    // El de arriba de "Para repasar" es el próximo tema; si no hay nada para repasar, el primero sin ver
    const next = weak[0] || scope.find((t) => !t.done) || null;
    const base = { d, ev, total, left, allDone, done, weak, pending: scope.filter((t) => !t.done), next };
    if (d === null) return { ...base, kind: 'nodate', target: 0 };
    if (d < 0) return { ...base, kind: 'past', target: 0 };
    if (d === 0) return { ...base, kind: 'exam', target: 0 };
    if (!total) return { ...base, kind: 'notopics', target: 0 };
    if (!scope.length) return { ...base, kind: 'ready', target: 0 };
    if (!left) return weak.length ? { ...base, kind: 'review', target: Math.ceil(weak.length / Math.max(1, d)) } : { ...base, kind: 'ready', target: 0 };
    const studyDays = d >= 3 ? d - 1 : d;
    // Cada tema flojo suma un pomodoro de repaso
    // Tope de 12 por día: más que eso no es realista (la víspera conviene el modo examen)
    const target = Math.min(12, Math.ceil((left * perTopicOf(s) + weak.length) / studyDays));
    const kind = target <= 6 ? 'ok' : target <= 10 ? 'warn' : 'bad';
    return { ...base, kind, target, studyDays };
  }
  const STATUS = {
    ok: ['ok', 'En ritmo'], warn: ['warn', 'Ritmo alto'], bad: ['bad', 'A full'],
    ready: ['ok', 'Temas listos · repasá'], review: ['warn', 'Repasá los flojos'],
    exam: ['ok', '¡Hoy es el final!'], notopics: ['muted', 'Faltan los temas'], nodate: ['muted', 'Sin fecha'], past: ['muted', 'Final pasado']
  };

  function renderPlanCalendar(box, top) {
    const now = new Date();
    if (!planCalMonth) planCalMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const y = planCalMonth.getFullYear(), m = planCalMonth.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;
    const nDays = new Date(y, m + 1, 0).getDate();
    const today = isoToday();
    const sched = buildPlanSchedule();
    const hasScheduled = Object.keys(sched).length > 0;
    if (!hasScheduled) {
      top.innerHTML = '';
      box.innerHTML = `<div class="plan-cal-empty">
        <p class="empty">Para ver el calendario con temas desglosados, cargá materias con fecha de final y temas (o probá un ejemplo).</p>
        <div class="plan-cal-empty-acts">
          <button type="button" class="add" data-sample-plan>Cargar ejemplo</button>
          <button type="button" class="ghost" data-open-tab="materias">Cargar mis materias</button>
        </div>
      </div>`;
      return;
    }

    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="pcal-c empty"></span>';
    for (let dd = 1; dd <= nDays; dd++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      const entries = sched[iso] || [];
      const topicCount = entries.reduce((n, e) => n + (e.kind === 'topics' ? e.topics.length : 0), 0);
      const hasExam = entries.some((e) => e.kind === 'exam');
      const hasReview = entries.some((e) => e.kind === 'review');
      const dots = [...new Map(entries.map((e) => [e.s.id, e.color])).values()]
        .slice(0, 4).map((c) => `<i style="background:${c}"></i>`).join('');
      const badge = hasExam ? '📌' : topicCount ? `${topicCount}` : hasReview ? '↻' : '';
      cells += `<button type="button" class="pcal-c${iso === today ? ' today' : ''}${iso === planCalDay ? ' sel' : ''}${entries.length ? ' has' : ''}${hasExam ? ' exam' : ''}" data-pcal-day="${iso}">
        <span class="pcal-n">${dd}</span>
        ${badge ? `<small class="pcal-b">${badge}</small>` : ''}
        ${dots ? `<span class="pcal-dots">${dots}</span>` : ''}
      </button>`;
    }

    const [sy, sm, sd] = planCalDay.split('-').map(Number);
    const dayTitle = new Date(sy, sm - 1, sd).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    const dayEntries = sched[planCalDay] || [];
    const detail = dayEntries.length ? dayEntries.map((e) => {
      if (e.kind === 'exam') {
        return `<div class="pcal-sub exam"><span class="dot" style="background:${e.color}"></span><b>${esc(e.s.name)}</b><em>📌 Día del final</em></div>`;
      }
      if (e.kind === 'review') {
        return `<div class="pcal-sub">
          <div class="pcal-sub-h"><span class="dot" style="background:${e.color}"></span><b>${esc(e.s.name)}</b><small>Día de repaso</small></div>
          ${e.topics.length ? `<ul class="pcal-topics">${e.topics.map((t) => `<li><span>${esc(t.name)}</span><button type="button" class="chip-sm" data-study="${e.s.id}|${t.id}">Repasar</button></li>`).join('')}</ul>`
            : '<p class="pcal-note">Repaso general de la materia antes del final.</p>'}
        </div>`;
      }
      return `<div class="pcal-sub">
        <div class="pcal-sub-h"><span class="dot" style="background:${e.color}"></span><b>${esc(e.s.name)}</b><small>${e.topics.length} ${e.topics.length === 1 ? 'tema' : 'temas'}</small></div>
        <ul class="pcal-topics">${e.topics.map((t) => `
          <li class="${t.done ? 'done' : ''}">
            <label><input type="checkbox" data-toggle="${e.s.id}|${t.id}" ${t.done ? 'checked' : ''}><span>${t.unit ? `<em>${esc(t.unit)} · </em>` : ''}${esc(t.name)}</span></label>
            <button type="button" class="t-play" data-study="${e.s.id}|${t.id}" title="Estudiar este tema" aria-label="Estudiar ${esc(t.name)}"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></button>
          </li>`).join('')}
        </ul>
      </div>`;
    }).join('') : '<p class="pcal-note">Sin temas asignados para este día. Tocá cualquier día con puntos de color para ver el desglose.</p>';

    box.innerHTML = `
      <div class="pcal">
        <div class="cal-head">
          <button type="button" class="cal-nav" data-pcal-nav="-1" aria-label="Mes anterior">‹</button>
          <b>${MESES[m]} ${y}</b>
          <button type="button" class="cal-nav" data-pcal-nav="1" aria-label="Mes siguiente">›</button>
        </div>
        <div class="pcal-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((w) => `<span class="cal-w">${w}</span>`).join('')}${cells}</div>
        <div class="pcal-detail">
          <div class="pcal-detail-h"><b>${dayTitle}${planCalDay === today ? ' · Hoy' : ''}</b></div>
          ${detail}
        </div>
      </div>`;
  }

  function renderPlan() {
    const box = $('#plan'), top = $('#plan-today'); if (!box) return;
    document.querySelectorAll('[data-plan-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.planView === planView)));
    queueMicrotask(renderTopicSel);
    if (planView === 'cal') { renderPlanCalendar(box, top); return; }
    if (!subjects.length) {
      top.innerHTML = '';
      box.innerHTML = '<p class="empty">Primero cargá tus materias con la fecha del final.</p><div class="plan-cal-empty-acts"><button class="add plan-empty-btn" data-open-tab="materias">Cargar materias</button><button type="button" class="ghost plan-empty-btn" data-sample-plan>Ver ejemplo</button></div>';
      return;
    }
    const order = (p) => (p.d === null ? 1e6 : p.d < 0 ? 2e6 : p.d);
    const plans = subjects.map((s) => ({ s, p: planFor(s) })).sort((a, b) => order(a.p) - order(b.p));
    const active = plans.filter(({ p }) => p.target > 0);
    const goal = active.reduce((n, { p }) => n + p.target, 0);
    const got = active.reduce((n, { p }) => n + Math.min(p.done, p.target), 0);
    // El total del día solo hace falta si hay más de una materia con plan (si no, repite lo de la tarjeta)
    top.innerHTML = goal && active.length > 1
      ? `<div class="plan-goal"><b>${got}</b><span>/ ${goal}</span></div>
         <div class="plan-goal-txt"><strong>${got >= goal ? '¡Plan de hoy cumplido!' : 'pomodoros del plan de hoy'}</strong>
         <span class="track-h"><i style="width:${Math.min(100, (got / goal) * 100)}%"></i></span></div>`
      : '';

    box.innerHTML = plans.map(({ s, p }) => {
      let [cls, label] = STATUS[p.kind];
      if (p.ev && !p.ev.final && p.kind === 'exam') label = `¡Hoy es el ${p.ev.name}!`;
      if (p.ev && !p.ev.final && p.kind === 'past') label = 'Evaluación pasada';
      const color = subColor(s.id);
      const pct = p.total ? Math.round((p.allDone / p.total) * 100) : 0;
      const when = evalText(p.ev);
      const todayLine = p.target
        ? `<div class="plan-today-row"><b>${Math.min(p.done, 99)}</b><span>/ ${p.target} hoy</span>${p.done >= p.target ? '<em class="st ok">Hoy cumplido ✓</em>' : ''}</div>`
        : '';
      const next = p.next && p.kind !== 'past'
        ? `<div class="plan-next"><span>Próximo tema</span><b>${esc(p.next.name)}</b>
             <button class="add sm" data-study="${s.id}|${p.next.id}">Estudiar</button></div>`
        : '';
      const all = topicsOf(s);
      let lastUnit = null;
      const topics = all.map((t) => {
        let head = '';
        if (lastUnit === null || (t.unit || '') !== lastUnit) {
          lastUnit = t.unit || '';
          if (t.unit || all.some((x) => x.unit)) {
            const inUnit = all.filter((x) => (x.unit || '') === lastUnit);
            head = `<li class="unit-h"><b>${esc(t.unit || 'Otros temas')}</b><small>${inUnit.filter((x) => x.done).length}/${inUnit.length}</small></li>`;
          }
        }
        return `${head}
        <li class="${t.done ? 'done' : ''}">
          <label><input type="checkbox" data-toggle="${s.id}|${t.id}" ${t.done ? 'checked' : ''}><span>${esc(t.name)}</span></label>
          ${t.pomos ? `<small class="t-pomos">${t.pomos} pomo${t.pomos > 1 ? 's' : ''}</small>` : ''}
          <button class="lv-btn lv-${t.level || 'new'}" data-level="${s.id}|${t.id}" title="${t.level ? LEVELS[t.level] : 'Sin ver'} · tocá para cambiar" aria-label="Estado: ${t.level ? LEVELS[t.level] : 'sin ver'}. Tocá para cambiar"></button>
          <button class="t-play" data-study="${s.id}|${t.id}" title="Estudiar este tema" aria-label="Estudiar ${esc(t.name)}"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></button>
          <button class="del" data-del-topic="${s.id}|${t.id}" aria-label="Quitar tema">×</button>
        </li>`;
      }).join('');
      const cat = s.cat && catById(s.cat);
      const missing = cat ? cat.units.map((u, i) => ({ u, i })).filter(({ u }) => !all.some((t) => t.unit === u.name)) : [];
      const more = missing.length
        ? `<div class="unit-add"><span>Sumar del programa</span>${missing.map(({ u, i }) => `<button type="button" class="chip-sm" data-add-unit="${s.id}|${i}">+ ${esc(u.name)}</button>`).join('')}</div>`
        : '';
      const open = openPlans.has(s.id) || p.kind === 'notopics' || p.kind === 'nodate';
      return `
        <article class="plan-card st-${cls}" data-plan="${s.id}">
          <header>
            <span class="dot" style="background:${color}"></span>
            <div class="plan-title"><b>${esc(s.name)}</b><small>${when} <button type="button" class="link parc-link" data-open-parc="${s.id}">+ parcial</button></small></div>
            <em class="st ${cls}">${label}</em>
            <button class="share-mini" data-share="${s.id}" title="Compartir en historias" aria-label="Compartir tu avance en ${esc(s.name)}"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button>
            <button type="button" class="plan-min-btn" data-plan-min="${s.id}" aria-expanded="${!minPlans.has(s.id)}" title="${minPlans.has(s.id) ? 'Mostrar todo' : 'Minimizar'}" aria-label="${minPlans.has(s.id) ? 'Mostrar todo el plan de' : 'Minimizar el plan de'} ${esc(s.name)}"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button>
          </header>
          ${todayLine}
          ${p.total ? `<div class="plan-progress"><span class="track-h"><i style="width:${pct}%;background:${color}"></i></span><small>${p.allDone} de ${p.total} temas listos</small></div>` : ''}
          ${next}
          <div class="plan-rest"${minPlans.has(s.id) ? ' hidden' : ''}>
          ${examBanner(s, p)}
          ${fcDueLine(s)}
          ${all.length ? `${topicPanel(s, all)}
            <div class="map-legend"><span class="lv-ok">Lo tengo</span><span class="lv-meh">Más o menos</span><span class="lv-hard">Me cuesta</span><span class="lv-new">Sin ver</span><button class="link" data-how>¿Cómo funciona?</button></div>` : ''}
          ${p.weak.length && p.kind !== 'past' ? `<div class="review"><div class="review-head"><span>Para repasar · ${p.weak.length}</span><button class="link" data-exam="${s.id}">Repaso express</button></div>${p.weak.length > 1 ? '<small class="review-hint">Arrastrá desde ⠿ para ordenarlos: el de arriba es tu «Próximo tema».</small>' : ''}${p.weak.slice(0, 5).map((t, i, arr) => `<div class="review-row" data-rv="${s.id}|${t.id}">${p.weak.length > 1 ? `<span class="rv-grip" data-grip aria-hidden="true">⠿</span>` : ''}<i class="lv-${t.level}"></i><b>${esc(t.name)}</b>${p.weak.length > 1 ? `<span class="rv-move"><button type="button" data-rv-move="${s.id}|${t.id}|-1" aria-label="Subir ${esc(t.name)}"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" data-rv-move="${s.id}|${t.id}|1" aria-label="Bajar ${esc(t.name)}"${i === arr.length - 1 && arr.length === p.weak.length ? ' disabled' : ''}>▼</button></span>` : ''}<button class="chip-sm" data-study="${s.id}|${t.id}">Repasar</button></div>`).join('')}</div>` : ''}
          <details ${open ? 'open' : ''} data-details="${s.id}">
            <summary>Editar temas y ajustes</summary>
            <ul class="topics">${topics || '<li class="empty">Sin temas todavía.</li>'}</ul>
            ${more}
            <form class="row topic-form" data-add-topic="${s.id}">
              <input type="text" maxlength="400" placeholder="Ej: Límites, Derivadas, Integrales" aria-label="Nuevos temas (separalos con coma)">
              <button class="add" type="submit">Agregar</button>
            </form>
            <div class="plan-settings">
              <label>Pomodoros por tema<input type="number" min="1" max="12" value="${perTopicOf(s)}" data-per="${s.id}"></label>
              <label>Fecha del final<input type="date" value="${s.exam || ''}" min="${isoToday()}" data-exam="${s.id}"></label>
            </div>
            ${parcialesBox(s)}
            <button type="button" class="danger-link" data-del-plan="${s.id}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>Borrar materia
            </button>
          </details>
          </div>
        </article>`;
    }).join('') + '<button class="link plan-more" data-open-tab="materias">+ Agregar otra materia</button>';
  }

  const LEVELS = { ok: 'Lo tengo', meh: 'Más o menos', hard: 'Me cuesta' };
  // Panel de temas de la materia: un cuadradito por tema, agrupados por unidad. Tocás uno y ves qué tema es.
  const mapSel = new Map(); // materia → tema elegido en el panel
  const lvOf = (t) => t.level || (t.done ? 'ok' : 'new');
  // Vista compacta (todos los cuadraditos juntos) o por unidad; se recuerda por materia
  const panelByUnit = new Set(store.get('panel-units', []));
  function topicPanel(s, all) {
    const units = [];
    all.forEach((t, i) => { const u = t.unit || 'Temas'; let g = units.find((x) => x.u === u); if (!g) units.push(g = { u, ts: [] }); g.ts.push({ t, i }); });
    const selId = mapSel.get(s.id); const sel = all.find((t) => t.id === selId);
    const ev = nextEval(s), outOf = (u) => ev && ev.units && ev.units.length && !ev.units.includes(u);
    const byUnit = panelByUnit.has(s.id) && units.length > 1;
    const cell = ({ t, i }) => `<button class="tp-cell lv-${lvOf(t)}${t.id === selId ? ' sel' : ''}${outOf(t.unit || 'Temas') ? ' out' : ''}" data-map="${s.id}|${t.id}" title="${esc(t.name)}" aria-label="Tema ${i + 1}: ${esc(t.name)} · ${t.level ? LEVELS[t.level] : t.done ? 'Listo' : 'Sin ver'}">${byUnit ? i + 1 : ''}</button>`;
    const detail = sel ? `<div class="tp-detail">
        <small>${esc(sel.unit || 'Tema')}</small>
        <b>${esc(sel.name)}</b>
        <span class="tp-meta">${sel.pomos ? `${sel.pomos} pomodoro${sel.pomos > 1 ? 's' : ''} · ${fmtMin(topicMinutes(s, sel))}` : 'Todavía sin pomodoros'}</span>
        <div class="tp-lv">${['ok', 'meh', 'hard'].map((lv) => `<button class="lv-${lv}${sel.level === lv ? ' on' : ''}" data-setlv="${s.id}|${sel.id}|${lv}"><i></i>${LEVELS[lv]}</button>`).join('')}</div>
        <div class="tp-actions"><button class="add sm" data-study="${s.id}|${sel.id}">Estudiar este tema</button><button class="ghost sm" data-note="${s.id}|${sel.id}">Apuntes${sel.note ? ' ✓' : ''}</button><button class="ghost sm" data-fc="${s.id}|${sel.id}">Flashcards${(sel.cards || []).length ? ` · ${sel.cards.length}` : ""}</button></div>
      </div>` : '';
    let body;
    if (byUnit) {
      // Una fila por unidad; el detalle aparece justo debajo de la fila del tema que tocaste
      body = units.map((g, k) => `<div class="tp-row${outOf(g.u) ? ' tp-out' : ''}" ${outOf(g.u) ? `title="No entra en el ${esc(ev.name)}"` : ''}><span class="tp-unit" title="${esc(g.u)}">${k + 1}. ${esc(g.u)}</span>
          <div class="tp-cells">${g.ts.map(cell).join('')}</div></div>${sel && g.ts.some(({ t }) => t.id === sel.id) ? detail : ''}`).join('');
    } else {
      // Compacto: todos los temas en un solo bloque, con un pequeño espacio entre unidades
      body = `<div class="tp-flat">${units.map((g) => g.ts.map(cell).join('')).join('<i class="tp-gap" aria-hidden="true"></i>')}</div>${detail}`;
    }
    const done = all.filter((t) => t.done).length;
    return `<div class="topic-panel${byUnit ? ' by-unit' : ''}">
      <div class="tp-head"><span class="tp-title">Temas · ${done}/${all.length}</span>
        ${units.length > 1 ? `<button type="button" class="link tp-toggle" data-panel-view="${s.id}">${byUnit ? 'Ver compacto' : 'Ver por unidad'}</button>` : ''}</div>
      ${body}
      ${sel ? '' : '<p class="tp-hint">Tocá un cuadradito para ver qué tema es.</p>'}
    </div>`;
  }
  // "¿Cómo te fue?" al terminar un pomodoro de un tema: así Foco sabe qué repasar
  function askRate(ref) {
    const { s, t } = findTopic(ref); if (!s || !t) return;
    document.querySelector('.rate')?.remove();
    const box = document.createElement('div');
    box.className = 'rate'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cómo te fue con el tema');
    box.innerHTML = `<button class="rate-x" aria-label="Cerrar">×</button>
      <p>¿Cómo te fue con <b>${esc(t.name)}</b>?</p>
      <div class="rate-btns">
        <button data-rate="ok"><i class="lv-ok"></i>Lo entendí<small>listo, seguís con el próximo</small></button>
        <button data-rate="meh"><i class="lv-meh"></i>Más o menos<small>seguís, pero vuelve a repaso</small></button>
        <button data-rate="hard"><i class="lv-hard"></i>Me cuesta<small>le das otro pomodoro</small></button>
      </div>
      <button class="link rate-how" data-how>¿Cómo funciona?</button>`;
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('on'));
    const close = () => { box.classList.remove('on'); setTimeout(() => box.remove(), 350); };
    box.addEventListener('click', (e) => {
      if (e.target.closest('.rate-x')) return close();
      const b = e.target.closest('[data-rate]'); if (!b) return;
      const lv = b.dataset.rate;
      t.level = lv; t.done = lv !== 'hard'; t.rated = Date.now();
      if (lv === 'hard') emitSignal('hard', { topicName: t.name, pomos: t.pomos || 1 });
      // Si lo entendiste (o más o menos), el próximo pomodoro va al tema siguiente
      if (t.done) {
        const nx = topicsOf(s).find((x) => !x.done);
        if (nx) { el.task.value = nx.name; store.set('task', nx.name); curTopic = s.id + '|' + nx.id; store.set('topic', curTopic); }
        else { curTopic = ''; store.set('topic', ''); }
      }
      saveSubjects(); renderPlan(); renderTopicSel(); render(); close();
    });
    setTimeout(() => { if (box.isConnected) close(); }, 120000);
  }
  function parcialesBox(s) {
    const units = [...new Set(topicsOf(s).map((t) => t.unit || 'Temas'))];
    const fmt = (iso) => { const [y, m, d] = iso.split('-'); return `${d}/${m}`; };
    const list = parcialesOf(s).slice().sort((a, b) => a.date.localeCompare(b.date)).map((p) => `
      <li><b>${esc(p.name)}</b><span>${fmt(p.date)} · ${p.units && p.units.length ? p.units.length + ' unidad' + (p.units.length > 1 ? 'es' : '') : 'todo'}</span>
        <button type="button" class="del" data-del-parcial="${s.id}|${p.id}" aria-label="Borrar ${esc(p.name)}">×</button></li>`).join('');
    const n = parcialesOf(s).length + 1;
    return `<div class="parciales">
      <h4>Parciales</h4>
      ${list ? `<ul class="parc-list">${list}</ul>` : '<p class="hint sm">¿Tenés parciales? Cargalos y el plan apunta primero al parcial, con solo las unidades que entran.</p>'}
      <form class="parc-form" data-add-parcial="${s.id}">
        <div class="row"><input name="name" maxlength="24" value="${n}.º parcial" aria-label="Nombre del parcial"><input type="date" name="date" min="${isoToday()}" required aria-label="Fecha del parcial"></div>
        ${units.length > 1 ? `<p class="parc-q">¿Qué unidades entran?</p><div class="parc-units">${units.map((u, i) => `<label><input type="checkbox" name="u" value="${esc(u)}" ${i < Math.ceil(units.length / 2) && n === 1 ? 'checked' : ''}> ${esc(u)}</label>`).join('')}</div>` : ''}
        <button class="add sm" type="submit">+ Agregar parcial</button>
      </form>
    </div>`;
  }
  function findTopic(ref) {
    const [sid, tid] = ref.split('|'); const s = subById(sid);
    return s ? { s, t: topicsOf(s).find((x) => x.id === tid) } : {};
  }
  $('#plan-sec').addEventListener('click', (e) => {
    const pv = e.target.closest('[data-plan-view]');
    if (pv) { planView = pv.dataset.planView; store.set('plan-view', planView); renderPlan(); return; }
    const nav = e.target.closest('[data-pcal-nav]');
    if (nav) {
      planCalMonth = new Date(planCalMonth.getFullYear(), planCalMonth.getMonth() + Number(nav.dataset.pcalNav), 1);
      renderPlan(); return;
    }
    const day = e.target.closest('[data-pcal-day]');
    if (day) { planCalDay = day.dataset.pcalDay; renderPlan(); return; }
    if (e.target.closest('[data-sample-plan]')) { loadSamplePlan(); return; }
  });
  $('#plan').addEventListener('toggle', (e) => {
    const d = e.target.closest('[data-details]'); if (!d) return;
    d.open ? openPlans.add(d.dataset.details) : openPlans.delete(d.dataset.details);
  }, true);
  $('#plan').addEventListener('submit', (e) => {
    const pf = e.target.closest('[data-add-parcial]');
    if (pf) {
      e.preventDefault();
      const s = subById(pf.dataset.addParcial); if (!s) return;
      const date = pf.elements.date.value; if (!date) return;
      const units = [...pf.querySelectorAll('input[name=u]:checked')].map((x) => x.value);
      (s.parciales ||= []).push({ id: 'p' + Date.now().toString(36), name: (pf.elements.name.value || 'Parcial').trim().slice(0, 24), date, units });
      openPlans.add(s.id); saveSubjects(); renderSubjects(); renderPlan(); renderStats();
      return;
    }
    const f = e.target.closest('[data-add-topic]'); if (!f) return;
    e.preventDefault();
    const s = subById(f.dataset.addTopic); const input = f.querySelector('input');
    const names = input.value.split(/[,\n;]+/).map((x) => x.trim()).filter(Boolean).slice(0, 50);
    if (!s || !names.length) return;
    const list = topicsOf(s);
    for (const name of names) {
      if (list.length >= 80) break;
      list.push({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name.slice(0, 80), done: false });
    }
    openPlans.add(s.id); saveSubjects(); renderPlan();
    const again = document.querySelector(`[data-add-topic="${s.id}"] input`); if (again) again.focus();
  });
  // Pegar una lista (un tema por renglón) en el campo: los renglones pasan a ser comas
  $('#plan').addEventListener('paste', (e) => {
    const input = e.target.closest('[data-add-topic] input'); if (!input) return;
    const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    if (!/[\r\n]/.test(text)) return;
    e.preventDefault();
    const items = text.split(/\r?\n/).map((x) => x.replace(/^\s*(?:[-•*·]|\d+[.)])\s*/, '').trim()).filter(Boolean).join(', ');
    const { selectionStart: a, selectionEnd: b, value } = input;
    input.value = (value.slice(0, a) + (value.slice(0, a).trim() ? ', ' : '') + items + value.slice(b)).slice(0, 400);
  });
  $('#plan').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.toggle) { const { t: topic } = findTopic(t.dataset.toggle); if (topic) { topic.done = t.checked; saveSubjects(); renderPlan(); } }
    else if (t.dataset.per) {
      const s = subById(t.dataset.per); if (!s) return;
      s.perTopic = Math.min(12, Math.max(1, Math.round(Number(t.value)) || 3)); saveSubjects(); renderPlan();
    } else if (t.dataset.exam !== undefined) {
      const s = subById(t.dataset.exam); if (!s) return;
      s.exam = t.value || ''; saveSubjects(); renderSubjects();
    }
  });
  // Arrastrar temas de «Para repasar» desde la manija ⠿ (mouse o dedo)
  $('#plan').addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('[data-grip]'); if (!grip) return;
    const row = grip.closest('.review-row'), list = row.parentElement;
    e.preventDefault();
    row.classList.add('dragging'); list.classList.add('sorting');
    // Se escucha en window: al mover la fila en el DOM la manija pierde el "pointer capture"
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const rows = [...list.querySelectorAll('.review-row:not(.dragging)')];
      const after = rows.find((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
      if (after) { if (after.previousElementSibling !== row) list.insertBefore(row, after); }
      else if (rows.length && rows[rows.length - 1].nextElementSibling !== row) rows[rows.length - 1].after(row);
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (ev.type === 'pointerup') move(ev);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      row.classList.remove('dragging'); list.classList.remove('sorting');
      const refs = [...list.querySelectorAll('.review-row')].map((r) => r.dataset.rv.split('|'));
      if (refs.length) setReviewOrder(refs[0][0], refs.map((x) => x[1]));
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  });
  $('#plan').addEventListener('click', (e) => {
    const mn =e.target.closest('[data-plan-min]');
    if (mn) { const id = mn.dataset.planMin; minPlans.has(id) ? minPlans.delete(id) : minPlans.add(id); store.set('plan-min', [...minPlans]); renderPlan(); return; }
    const mv = e.target.closest('[data-rv-move]');
    if (mv) {
      const [sid, tid, dir] = mv.dataset.rvMove.split('|');
      const ids = planFor(subById(sid)).weak.map((t) => t.id), i = ids.indexOf(tid), j = i + Number(dir);
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      setReviewOrder(sid, ids);
      $(`[data-rv-move="${sid}|${tid}|${dir}"]`)?.focus();
      return;
    }
    const addU = e.target.closest('[data-add-unit]');
    if (addU) {
      const [sid, i] = addU.dataset.addUnit.split('|'); const s = subById(sid); const c = s && catById(s.cat);
      if (c && !catFree(c)) { paywall('catalog'); return; }
      if (c) { const keep = el.subDate.value; el.subDate.value = ''; addFromCatalog(c, [Number(i)], { scroll: false }); el.subDate.value = keep; }
      return;
    }
    const pv = e.target.closest('[data-panel-view]');
    if (pv) { const id = pv.dataset.panelView; panelByUnit.has(id) ? panelByUnit.delete(id) : panelByUnit.add(id); store.set('panel-units', [...panelByUnit]); renderPlan(); return; }
    const mp = e.target.closest('[data-map]');
    if (mp) { const [sid, tid] = mp.dataset.map.split('|'); mapSel.get(sid) === tid ? mapSel.delete(sid) : mapSel.set(sid, tid); renderPlan(); return; }
    const sl = e.target.closest('[data-setlv]');
    if (sl) {
      const [sid, tid, lv] = sl.dataset.setlv.split('|'); const { t } = findTopic(sid + '|' + tid); if (!t) return;
      if (t.level === lv) { delete t.level; t.done = false; } else { t.level = lv; t.done = lv !== 'hard'; }
      saveSubjects(); renderPlan(); return;
    }
    const op = e.target.closest('[data-open-parc]');
    if (op) { const det = document.querySelector(`[data-details="${op.dataset.openParc}"]`); if (det) { det.open = true; openPlans.add(op.dataset.openParc); const f = det.querySelector('.parc-form input[type=date]'); f?.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => f?.focus(), 350); } return; }
    const dp = e.target.closest('[data-del-parcial]');
    if (dp) {
      const [sid, pid] = dp.dataset.delParcial.split('|'); const s = subById(sid); if (!s) return;
      s.parciales = parcialesOf(s).filter((p) => p.id !== pid); saveSubjects(); renderSubjects(); renderPlan(); renderStats(); return;
    }
    const lvb = e.target.closest('[data-level]');
    if (lvb) {
      const { t } = findTopic(lvb.dataset.level); if (!t) return;
      const order = [undefined, 'ok', 'meh', 'hard'];
      const nx = order[(order.indexOf(t.level) + 1) % order.length];
      if (nx) { t.level = nx; t.done = nx !== 'hard'; } else { delete t.level; t.done = false; }
      saveSubjects(); renderPlan(); renderTopicSel(); return;
    }
    const delPlan = e.target.closest('[data-del-plan]');
    if (delPlan) { deleteSubject(delPlan.dataset.delPlan); return; }
    const del = e.target.closest('[data-del-topic]');
    if (del) {
      const { s, t } = findTopic(del.dataset.delTopic);
      if (s && t) { s.topics = topicsOf(s).filter((x) => x !== t); saveSubjects(); renderPlan(); }
      return;
    }
    const study = e.target.closest('[data-study]'); if (!study) return;
    const { s, t } = findTopic(study.dataset.study); if (!s || !t) return;
    useTopic(study.dataset.study);
    if (mode !== 'focus') setMode('focus');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // ---------- Modo zen ----------
  // Pantalla completa con solo el reloj; los controles se esconden tras 3 s sin actividad
  // y la pantalla no se apaga (Wake Lock) mientras dure.
  const zenBtn = $('#zen');
  let wakeLock = null, idleTimer = null;
  const isZen = () => document.body.classList.contains('zen');
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch { wakeLock = null; }
  }
  function poke() {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    if (isZen()) idleTimer = setTimeout(() => document.body.classList.add('idle'), 3000);
  }
  function setZen(on) {
    if (on === isZen()) return;
    document.body.classList.toggle('zen', on);
    zenBtn.setAttribute('aria-pressed', on);
    zenBtn.setAttribute('aria-label', on ? 'Salir del modo zen (Esc)' : 'Modo zen (Z)');
    zenBtn.title = zenBtn.getAttribute('aria-label');
    render();
    if (on) {
      window.scrollTo(0, 0);
      const root = document.documentElement;
      if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      keepAwake(true); poke();
    } else {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      keepAwake(false); clearTimeout(idleTimer); document.body.classList.remove('idle');
    }
  }
  zenBtn.addEventListener('click', () => setZen(!isZen()));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && isZen()) setZen(false); });
  document.addEventListener('visibilitychange', () => { if (isZen() && document.visibilityState === 'visible') keepAwake(true); });
  ['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { if (isZen()) poke(); }, { passive: true }));
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) || document.body.classList.contains('opts-open')) return;
    if (e.key === 'Escape' && isZen()) setZen(false);
    else if ((e.key === 'z' || e.key === 'Z') && !e.ctrlKey && !e.metaKey && !e.altKey) setZen(!isZen());
  });

  // ---------- Distracciones ----------
  const esc =(s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function renderNotes() {
    const html = notes.length
      ? notes.map((n, i) => `<li><span>${esc(n.t)}</span><button data-del="${i}" aria-label="Quitar">×</button></li>`).join('')
      : '<li class="empty">Nada anotado. Bien ahí.</li>';
    el.notes.innerHTML = html;
    const rn = $('#rail-notes');
    if (rn) rn.innerHTML = notes.length ? notes.slice(0, 5).map((n, i) => `<li><span>${esc(n.t)}</span><button data-del="${i}" aria-label="Quitar">×</button></li>`).join('') : '<li class="empty">Sin distracciones anotadas.</li>';
  }
  function addNoteText(raw) {
    const t = String(raw || '').trim(); if (!t) return;
    notes.unshift({ ts: Date.now(), t });
    store.set('notes', notes); renderNotes();
    emitSignal('note', { note: t });
  }
  el.noteForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addNoteText(el.note.value); el.note.value = '';
  });
  $('#rail-note-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#rail-note'); if (!inp) return;
    addNoteText(inp.value); inp.value = '';
  });
  const handleNoteDel = (e) => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    notes.splice(Number(b.dataset.del), 1); store.set('notes', notes); renderNotes();
  };
  el.notes.addEventListener('click', handleNoteDel);
  $('#rail-notes')?.addEventListener('click', handleNoteDel);

  // ---------- Estadísticas ----------
  const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
  // ---------- Racha (fueguitos) y calendario ----------
  function streakOf(byDay) {
    let streak = 0; const d = new Date(); const today = !!byDay[dayKey(d)];
    if (!today) d.setDate(d.getDate() - 1);
    while (byDay[dayKey(d)]) { streak++; d.setDate(d.getDate() - 1); }
    return { streak, today };
  }
  function bestStreak() {
    const days = [...new Set(log.map((x) => { const t = new Date(x.ts); t.setHours(0, 0, 0, 0); return t.getTime(); }))].sort((a, b) => a - b);
    let best = 0, run = 0, prev = null;
    for (const t of days) { run = prev !== null && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
    return best;
  }
  function renderStreak(n, today, best) {
    const b = $('#streak-btn'); if (!b) return;
    $('#streak-n').textContent = n;
    b.classList.toggle('lit', n > 0 && today);
    b.classList.toggle('risk', n > 0 && !today);
    const dias = (x) => `${x} ${x === 1 ? 'día' : 'días'}`;
    b.title = n === 0 ? 'Hacé un pomodoro hoy para arrancar tu racha'
      : today ? `¡${dias(n)} seguidos estudiando!${best > n ? ` · Tu récord: ${best}` : ''}`
      : `Racha de ${dias(n)}: hacé un pomodoro hoy para no perderla`;
    b.setAttribute('aria-label', b.title);
  }
  let calMonth = null, calDay = null;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function renderCal(byDay) {
    const box = $('#cal'); if (!box) return;
    const now = new Date();
    if (!calMonth) calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7; // la semana arranca el lunes
    const nDays = new Date(y, m + 1, 0).getDate();
    const exams = {};
    for (const s of subjects) for (const iso of [s.exam, ...parcialesOf(s).map((p) => p.date)].filter(Boolean)) { const [ey, em, ed] = iso.split('-').map(Number); (exams[`${ey}-${em - 1}-${ed}`] ||= []).push(s); }
    const todayK = dayKey(now);
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="cal-c empty"></span>';
    for (let dd = 1; dd <= nDays; dd++) {
      const k = `${y}-${m}-${dd}`, st = byDay[k], ex = exams[k];
      const lv = !st ? 0 : st.n >= 6 ? 3 : st.n >= 3 ? 2 : 1;
      const label = `${dd} de ${MESES[m]}${st ? `: ${st.n} pomodoros` : ''}${ex ? ' · final' : ''}`;
      cells += `<button class="cal-c l${lv}${k === todayK ? ' today' : ''}${ex ? ' exam' : ''}${k === calDay ? ' sel' : ''}" data-day="${k}" aria-label="${label}">`
        + `<span>${dd}</span>${st ? '<i class="cal-f">🔥</i>' : ''}${ex ? `<em style="background:${subColor(ex[0].id)}"></em>` : ''}</button>`;
    }
    let detail = '<p class="cal-hint">Los días con 🔥 estudiaste. Los puntitos de color son tus finales. Tocá un día para ver el detalle.</p>';
    if (calDay) {
      const [cy, cm, cd] = calDay.split('-').map(Number);
      const st = byDay[calDay], ex = exams[calDay] || [];
      const per = {};
      for (const x of log) if (dayKey(x.ts) === calDay) { const id = subById(x.sub) ? x.sub : ''; per[id] = (per[id] || 0) + 1; }
      const date = new Date(cy, cm, cd).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
      const subs = Object.entries(per).map(([id, n]) => `<span class="cal-sub"><i style="background:${subColor(id)}"></i>${id ? esc(subById(id).name) : 'Sin materia'} · ${n}</span>`).join('');
      detail = `<div class="cal-detail"><b>${date}</b>`
        + (st ? `<span>${st.n} pomodoro${st.n > 1 ? 's' : ''} · ${st.min} min de foco</span>${subs}` : '<span>Sin pomodoros este día.</span>')
        + ex.map((x) => `<span class="cal-ex">📌 Examen de <b>${esc(x.name)}</b></span>`).join('') + '</div>';
    }
    const monthN = Object.keys(byDay).filter((k) => k.startsWith(`${y}-${m}-`)).length;
    box.innerHTML = `<div class="cal-head"><button class="cal-nav" data-cal="-1" aria-label="Mes anterior">‹</button>`
      + `<b>${MESES[m]} ${y}</b><button class="cal-nav" data-cal="1" aria-label="Mes siguiente">›</button></div>`
      + `<div class="cal-sum">${monthN ? `🔥 Estudiaste <b>${monthN} ${monthN === 1 ? 'día' : 'días'}</b> este mes` : 'Todavía no estudiaste este mes'} · récord de racha: <b>${bestStreak()}</b></div>`
      + `<div class="cal-grid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((w) => `<span class="cal-w">${w}</span>`).join('')}${cells}</div>${detail}`;
  }
  $('#cal').addEventListener('click', (e) => {
    const nav = e.target.closest('[data-cal]');
    if (nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + Number(nav.dataset.cal), 1); calDay = null; renderStats(); return; }
    const d = e.target.closest('[data-day]'); if (d) { calDay = calDay === d.dataset.day ? null : d.dataset.day; renderStats(); }
  });
  $('#streak-btn').addEventListener('click', () => {
    window.__focoOpts?.('progreso');
    setTimeout(() => $('#cal-h')?.scrollIntoView({ block: 'start' }), 60);
  });
  // Festejo: el primer pomodoro del día suma un fueguito
  const STREAK_MSG = {
    1: '🔥 ¡Arrancaste tu racha! Mañana sumás otro',
    3: '🔥 ¡3 días seguidos! Ya es un hábito 💪',
    7: '🔥 ¡Una semana entera estudiando!',
    14: '🔥 ¡2 semanas sin cortar! Imparable',
    30: '🏆 ¡Un mes seguido! Sos una máquina'
  };
  function celebrateStreak() {
    const byDay = {}; for (const x of log) { const k = dayKey(x.ts); (byDay[k] ||= { n: 0 }).n++; }
    if ((byDay[dayKey(Date.now())] || { n: 0 }).n !== 1) return;
    const { streak } = streakOf(byDay);
    toast(STREAK_MSG[streak] || `🔥 ¡${streak} días seguidos! No cortes la racha`, 'fire');
    const b = $('#streak-btn'); b?.classList.add('pop'); setTimeout(() => b?.classList.remove('pop'), 1600);
  }
  function toast(text, kind = '') {
    const n = document.createElement('div');
    n.className = 'resume-note' + (kind ? ' ' + kind : ''); n.setAttribute('role', 'status'); n.textContent = text;
    document.body.appendChild(n); requestAnimationFrame(() => n.classList.add('on'));
    setTimeout(() => { n.classList.remove('on'); setTimeout(() => n.remove(), 500); }, 5000);
  }

  function renderStats() {
    renderPlan();
    const byDay = {};
    for (const s of log) { const k = dayKey(s.ts); (byDay[k] ||= { n: 0, min: 0 }); byDay[k].n++; byDay[k].min += s.min; }
    const today = byDay[dayKey(Date.now())] || { n: 0, min: 0 };
    $('#s-today').textContent = today.n;
    $('#s-min').textContent = today.min;
    if ($('#rail-today')) $('#rail-today').textContent = today.n;
    if ($('#rail-min')) $('#rail-min').textContent = today.min;

    const { streak, today: didToday } = streakOf(byDay);
    $('#s-streak').textContent = streak;
    if ($('#rail-streak')) $('#rail-streak').textContent = streak;
    renderStreak(streak, didToday, bestStreak(byDay));
    renderCal(byDay);

    const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - (6 - i)); return x; });
    const vals = days.map((x) => (byDay[dayKey(x)] || { n: 0 }).n);
    const max = Math.max(1, ...vals);
    const names = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    el.week.innerHTML = days.map((x, i) => `
      <div class="col ${i === 6 ? 'today' : ''}">
        <span class="n">${vals[i] || ''}</span>
        <div class="bar-wrap"><div class="bar" style="height:${(vals[i] / max) * 100}%"></div></div>
        <small>${i === 6 ? 'Hoy' : names[x.getDay()]}</small>
      </div>`).join('');

    // Minutos por materia en los últimos 7 días
    const from = days[0]; from.setHours(0, 0, 0, 0);
    const per = {};
    for (const s of log) {
      if (s.ts < from.getTime()) continue;
      const k = subById(s.sub) ? s.sub : '';
      per[k] = (per[k] || 0) + s.min;
    }
    const rows = Object.entries(per).sort((a, b) => b[1] - a[1]);
    const top = Math.max(1, ...rows.map((r) => r[1]));
    const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
    renderByTopic();
    renderMine();
    renderGoal();
    el.bySubject.innerHTML = rows.length
      ? rows.map(([id, m]) => {
          const s = subById(id), c = subColor(id);
          return `<li><span class="name"><span class="dot" style="background:${c}"></span>${s ? esc(s.name) : 'Sin materia'}</span><em>${hm(m)}</em>
            <span class="track-h"><i style="width:${(m / top) * 100}%;background:${c}"></i></span></li>`;
        }).join('')
      : '<li class="empty">Cuando completes pomodoros vas a ver acá cuánto le dedicaste a cada materia.</li>';

    const recent = log.slice(-8).reverse();
    el.history.innerHTML = recent.length
      ? recent.map((s) => {
          const t = new Date(s.ts);
          const when = t.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' }) + ' ' + t.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
          const sub = subById(s.sub);
          const what = [sub ? sub.name : '', s.task].filter(Boolean).map(esc).join(' · ') || 'Sin tarea';
          return `<li><span>${what}</span><em>${s.min} min</em><time>${when}</time></li>`;
        }).join('')
      : '<li class="empty">Todavía no completaste pomodoros. El primero es el más difícil.</li>';
    renderProStats(byDay, hm);
  }

  // ---------- Estadísticas Pro ----------
  function renderProStats(byDay, hm) {
    const box = $('#pro-stats'); if (!box) return;
    if (false) {
      const fake = Array.from({ length: 26 * 7 }, (_, i) => `<i class="l${(i * 7 + (i % 5) * 3) % 5}"></i>`).join('');
      box.innerHTML = `
        <div class="pro-lock">
          <div class="heat fake" aria-hidden="true">${fake}</div>
          <div class="pro-lock-txt">
            <b>Mirá cómo estudiás de verdad</b>
            <span>Mapa de tus últimos 6 meses, horas por materia, temas terminados y tu mejor horario para concentrarte.</span>
            <button class="add" data-paywall="stats">Ver con Foco Pro</button>
          </div>
        </div>`;
      return;
    }
    const totalMin = log.reduce((n, s) => n + s.min, 0);
    const now = new Date(), monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const monthMin = log.filter((s) => s.ts >= monthStart).reduce((n, s) => n + s.min, 0);
    const activeDays = Object.keys(byDay).length;
    // Mejor racha de días seguidos
    const dayNums = [...new Set(log.map((s) => { const d = new Date(s.ts); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000); }))].sort((a, b) => a - b);
    let best = 0, run = 0;
    dayNums.forEach((d, i) => { run = i && d === dayNums[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });

    // Mapa de calor: 26 semanas, columnas = semanas, filas = días
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - start.getDay() - 25 * 7);
    const cells = [];
    for (let i = 0; i < 26 * 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      if (d > now) { cells.push('<i class="out"></i>'); continue; }
      const m = (byDay[dayKey(d)] || { min: 0 }).min;
      const l = m === 0 ? 0 : m <= 25 ? 1 : m <= 75 ? 2 : m <= 150 ? 3 : 4;
      cells.push(`<i class="l${l}" title="${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })} · ${m ? hm(m) : 'sin estudio'}"></i>`);
    }

    // Minutos según la hora en que empezó cada pomodoro
    const hours = Array(24).fill(0);
    for (const s of log) hours[new Date(s.ts - s.min * 60000).getHours()] += s.min;
    const hmax = Math.max(1, ...hours);
    let bestH = -1, bestSum = 0;
    for (let h = 0; h < 24; h++) { const sum = hours[h] + hours[(h + 1) % 24]; if (sum > bestSum) { bestSum = sum; bestH = h; } }
    const bestTxt = bestH < 0 ? 'Completá algunos pomodoros y te digo a qué hora rendís más.'
      : `Rendís más <b>de ${bestH} a ${(bestH + 2) % 24} h</b>. Guardá ese horario para lo más difícil.`;

    // Materias: horas totales y temas terminados
    const per = {};
    for (const s of log) { const k = subById(s.sub) ? s.sub : ''; per[k] = (per[k] || 0) + s.min; }
    const rows = subjects.map((s) => ({ s, m: per[s.id] || 0, t: topicsOf(s) })).sort((a, b) => b.m - a.m);
    const top = Math.max(1, ...rows.map((r) => r.m));

    box.innerHTML = `
      <div class="pro-sum">
        <div><b>${Math.round(totalMin / 6) / 10}</b><span>horas en total</span></div>
        <div><b>${Math.round(monthMin / 6) / 10}</b><span>horas este mes</span></div>
        <div><b>${activeDays ? Math.round(totalMin / activeDays) : 0}</b><span>min por día activo</span></div>
        <div><b>${best}</b><span>mejor racha</span></div>
      </div>
      <p class="pro-cap">Últimos 6 meses</p>
      <div class="heat" role="img" aria-label="Minutos de estudio por día en los últimos 6 meses">${cells.join('')}</div>
      <div class="heat-legend"><span>Menos</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>Más</span></div>
      <p class="pro-cap">Tu horario</p>
      <div class="hours" aria-hidden="true">${hours.map((m, h) => `<i style="height:${Math.max(3, (m / hmax) * 100)}%" class="${bestH >= 0 && (h === bestH || h === (bestH + 1) % 24) ? 'best' : ''}" title="${h} h · ${hm(m)}"></i>`).join('')}</div>
      <div class="hours-axis"><span>0 h</span><span>6</span><span>12</span><span>18</span><span>23</span></div>
      <p class="pro-best">${bestTxt}</p>
      ${rows.length ? `<p class="pro-cap">Materias · desde siempre</p>
      <ul class="by-subject">${rows.map(({ s, m, t }) => `<li><span class="name"><span class="dot" style="background:${subColor(s.id)}"></span>${esc(s.name)}</span>
        <em>${hm(m)}${t.length ? ` · ${t.filter((x) => x.done).length}/${t.length} temas` : ''}</em>
        <span class="track-h"><i style="width:${(m / top) * 100}%;background:${subColor(s.id)}"></i></span></li>`).join('')}</ul>` : ''}`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-paywall]'); if (b) paywall(b.dataset.paywall); });

  // ---------- Pro y sincronización (los maneja account.js) ----------
  window.addEventListener('foco:pro', (e) => {
    const was = pro; pro = !!e.detail;
    if (was === pro) return;
    renderSounds(); renderStats(); if (el.subName.value) renderCatPick();
    if (!pro && wantsSound()) updateAmbient();
  });
  // Llegaron datos de otro dispositivo: volver a leer todo y redibujar
  window.__focoReload = () => {
    Object.keys(settings).forEach((k) => delete settings[k]);
    Object.assign(settings, DEFAULTS, store.get('settings', {}));
    log = store.get('log', []); notes = store.get('notes', []); subjects = store.get('subjects', []);
    if (!subjects.some((s) => s.id === currentSub)) currentSub = '';
    fillForm(); renderPresets(); renderSkins(); renderSounds(); renderNotes(); renderSubjects(); renderStats(); render();
    if (wantsSound()) updateAmbient();
  };

  // ---------- Diálogo propio (sin confirm()) ----------
  function ask(msg, yes = 'Confirmar') {
    return new Promise((res) => {
      const d = $('#dialog'); $('#dialog-msg').textContent = msg; $('#dialog-yes').textContent = yes; d.hidden = false;
      const done = (v) => { d.hidden = true; $('#dialog-yes').onclick = $('#dialog-no').onclick = null; res(v); };
      $('#dialog-yes').onclick = () => done(true);
      $('#dialog-no').onclick = () => done(false);
    });
  }
  $('#clear').addEventListener('click', async () => {
    if (await ask('¿Borrar todo el historial de pomodoros? No se puede deshacer.')) {
      log = []; store.set('log', log); renderStats();
    }
  });

  // ---------- PWA: instalación y uso offline ----------
  try {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      // Si ya había una versión instalada y llega una nueva, recargar una vez para mostrarla
      // (salvo que haya un pomodoro corriendo: en ese caso se aplica en la próxima apertura).
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloading || timer) return;
        reloading = true; location.reload();
      });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
        // Buscar actualizaciones cada vez que se vuelve a la app
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      }).catch(() => {});
    }
  } catch {}

  // ---------- Ruedita de opciones ----------
  // Todo lo que no es el reloj ni el plan de hoy vive en un panel con pestañas.
  const opts = $('#opts'), optsBtn = $('#opts-btn');
  const TABS = [...opts.querySelectorAll('[data-tab]')].map((b) => b.dataset.tab);
  let optsReturn = null;
  function showTab(tab) {
    if (!TABS.includes(tab)) tab = TABS[0];
    opts.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    opts.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('on', p.dataset.pane === tab));
    opts.querySelector('.opts-body').scrollTop = 0;
    opts.querySelector(`[data-tab="${tab}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    store.set('optsTab', tab);
  }
  function openOpts(tab) {
    optsReturn = document.activeElement;
    showTab(tab || store.get('optsTab', TABS[0]));
    opts.hidden = false; document.body.classList.add('opts-open');
    opts.querySelector('[aria-selected=true]')?.focus({ preventScroll: true });
  }
  function closeOpts() {
    if (opts.hidden) return;
    opts.hidden = true; document.body.classList.remove('opts-open');
    optsReturn?.focus?.({ preventScroll: true });
  }
  window.__focoOpts = (tab) => (tab === false ? closeOpts() : openOpts(tab));
  optsBtn.addEventListener('click', () => openOpts());
  opts.addEventListener('click', (e) => {
    if (e.target === opts || e.target.closest('[data-opts-close]')) return closeOpts();
    const t = e.target.closest('[data-tab]'); if (t) showTab(t.dataset.tab);
  });
  opts.querySelector('.opts-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const cur = TABS.indexOf(store.get('optsTab', TABS[0]));
    const next = TABS[(cur + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    showTab(next); opts.querySelector(`[data-tab="${next}"]`).focus();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !opts.hidden && $('#dialog').hidden && $('#sheet').hidden && !document.querySelector('.guide')) closeOpts(); });
  document.addEventListener('click', (e) => { const go = e.target.closest('[data-open-tab]'); if (go) openOpts(go.dataset.openTab); });
  // Link de invitación a una sala: abre directo la pestaña Amigos
  if (location.hash.includes('sala=')) setTimeout(() => openOpts('amigos'), 300);


  // ---------- Arranque: "¿Qué rendís y cuándo?" ----------
  // La primera vez (sin materias) te arma el plan en un paso. Después avisa a account.js para invitar a guardar en la cuenta.
  function onboarded() { store.set('onb', Date.now()); window.dispatchEvent(new CustomEvent('foco:onboarded')); }
  function showOnboarding() {
    const wrap = document.createElement('div');
    wrap.className = 'onb'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'onb-title');
    wrap.innerHTML = `<div class="onb-box">
        <span class="cat-badge">Empezá acá</span>
        <h2 id="onb-title">¿Qué rendís y cuándo?</h2>
        <p class="hint">Te armo el plan día por día con los temas del programa oficial. Gratis, sin registrarte.</p>
        <input id="onb-q" type="text" maxlength="40" autocomplete="off" placeholder="Ej: Física 03, Análisis 66, Álgebra UTN" aria-label="Materia">
        <div id="onb-res" class="onb-res" role="radiogroup" aria-label="Elegí tu materia"></div>
        <label class="date-field">Fecha del final o parcial<input id="onb-date" type="date" min="${isoToday()}"></label>
        <button id="onb-go" class="add wide" disabled>Armar mi plan</button>
        <button id="onb-skip" class="link onb-skip">Ahora no, solo quiero el reloj</button>
      </div>`;
    document.body.appendChild(wrap); document.body.classList.add('opts-open');
    const q = wrap.querySelector('#onb-q'), res = wrap.querySelector('#onb-res'), go = wrap.querySelector('#onb-go'), date = wrap.querySelector('#onb-date');
    let found = [], pick = -1;
    const draw = () => {
      const txt = q.value.trim();
      res.innerHTML = found.map(({ c }, k) => `<button type="button" role="radio" aria-checked="${k === pick}" data-k="${k}"><b>${esc(c.name)}</b><small>${esc(c.inst)} · ${c.units.length} unidades</small></button>`).join('')
        + (txt.length >= 2 ? `<button type="button" role="radio" aria-checked="${pick === -2}" data-k="-2"><b>${esc(txt)}</b><small>${found.length ? 'Otra materia: cargás tus temas a mano' : 'No está en el catálogo: cargás tus temas a mano'}</small></button>` : '');
      go.disabled = pick === -1;
      go.textContent = pick >= 0 ? `Armar mi plan con ${found[pick].c.units.reduce((n, u) => n + u.topics.length, 0)} temas` : 'Armar mi plan';
    };
    q.addEventListener('input', () => { found = searchCatalog(q.value); pick = found.length ? 0 : (q.value.trim().length >= 2 ? -2 : -1); draw(); });
    res.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { pick = Number(b.dataset.k); draw(); } });
    const close = () => { wrap.remove(); document.body.classList.remove('opts-open'); onboarded(); };
    wrap.querySelector('#onb-skip').addEventListener('click', close);
    go.addEventListener('click', () => {
      if (pick >= 0) {
        const c = found[pick].c;
        el.subDate.value = date.value;
        addFromCatalog(c, c.units.map((_, i) => i));
      } else if (pick === -2) {
        let id;
        do { id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } while (subById(id));
        subjects.push({ id, name: q.value.trim().slice(0, 40), exam: date.value || '' });
        openPlans.add(id); setSubject(id); renderStats();
      }
      close();
      setTimeout(() => document.getElementById('plan-sec').scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    });
    setTimeout(() => q.focus(), 300);
  }
  if (!store.get('onb', 0) && !subjects.length && !location.hash.includes('sala=') && !new URLSearchParams(location.search).has('pro')) setTimeout(showOnboarding, 400);
  else if (!store.get('onb', 0)) store.set('onb', Date.now());


  // ---------- Guía rápida ----------
  const GUIDE = [
    ['1', 'Cargá tu materia', 'Escribí la materia y la fecha del final o parcial. Si está en el catálogo (probá "Física 03"), Foco la separa en unidades y temas del programa oficial. Está en ⚙ › Materias.'],
    ['2', 'Mirá tu plan de hoy', 'Foco reparte los temas hasta tu próxima evaluación y te dice cuántos pomodoros hacer hoy. ¿Tenés parciales? Tocá «+ parcial» en la materia y elegí qué unidades entran.'],
    ['3', 'Elegí el tema y empezá', 'Tocá Estudiar en «Próximo tema», o elegí cualquier tema en el selector debajo del reloj (o con ▶ en la lista). Después tocá Empezar.'],
    ['4', 'Contá cómo te fue', 'Al terminar elegí Lo entendí (pasás al siguiente), Más o menos (avanzás pero vuelve a repaso) o Me cuesta (le das otro pomodoro). Lo flojo aparece en «Para repasar».'],
    ['5', 'Hacé flashcards', 'Tocá un cuadradito del panel de temas › Flashcards. Escribí pregunta y respuesta; Foco te las vuelve a mostrar cada vez más espaciadas según si las sabías.'],
    ['6', 'Descansá', 'Después de cada pomodoro viene un descanso corto, y cada 4 uno largo. Si necesitás más, tocá +5 min.'],
    ['7', 'Concentrate', 'En ⚙ › Sonidos elegí un fondo (lluvia, olas…), música para estudiar o frecuencias suaves. El botón de pantalla completa activa el modo zen.'],
    ['8', 'Estudiá con amigos', 'En ⚙ › Amigos creá una sala y pasales el código: ven en qué está cada uno y se mandan aplausos.'],
    ['9', 'Guardá todo en tu cuenta', 'Tocá «Foco» arriba a la izquierda para ver con qué cuenta de Google entraste. Con la misma cuenta tenés todo en el celu y en la compu.'],
    ['10', 'Instalala en el celu', 'Así la abrís desde el inicio como cualquier app. En Android aparece el aviso «Instalar»; en iPhone: Compartir › Agregar a inicio.']
  ];
  function openGuide() {
    document.querySelector('.guide')?.remove();
    const wrap = document.createElement('div');
    wrap.className = 'dialog sheet guide'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'guide-title');
    wrap.innerHTML = `<div class="box sheet-box">
        <button class="sheet-x" data-guide-close aria-label="Cerrar">×</button>
        <span class="cat-badge">Guía rápida</span>
        <h2 id="guide-title">Cómo usar Foco</h2>
        <ol class="guide-steps">${GUIDE.map(([n, t, d]) => `<li><b class="gs-n">${n}</b><div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ol>
        <p class="sheet-fine"><button class="link" data-how>Ver cómo funciona el repaso</button></p>
        <p class="sheet-fine">Atajos en la compu: <b>barra espaciadora</b> empieza o pausa · <b>Z</b> modo zen · <b>Esc</b> cierra.</p>
        <div class="sheet-actions"><button class="add" data-guide-close>¡Listo!</button></div>
      </div>`;
    document.body.appendChild(wrap); document.body.classList.add('sheet-open');
    const close = () => { wrap.remove(); if (!document.querySelector('#sheet:not([hidden])')) document.body.classList.remove('sheet-open'); };
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-guide-close]')) close(); });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    wrap.querySelector('.sheet-x').focus({ preventScroll: true });
  }

  // ---------- Cómo funciona el repaso ----------
  function openHow() {
    document.querySelector('.guide')?.remove();
    const wrap = document.createElement('div');
    wrap.className = 'dialog sheet guide'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'how-title');
    const row = (lv, t, d) => `<li><i class="how-dot lv-${lv}"></i><div><b>${t}</b><span>${d}</span></div></li>`;
    wrap.innerHTML = `<div class="box sheet-box">
        <button class="sheet-x" data-guide-close aria-label="Cerrar">×</button>
        <span class="cat-badge">Cómo funciona</span>
        <h2 id="how-title">Lo que te cuesta, vuelve</h2>
        <p class="sheet-sub">Cuando terminás un pomodoro de un tema, Foco te pregunta <b>¿cómo te fue?</b> Con tu respuesta decide qué hacés después:</p>
        <ol class="guide-steps how">
          ${row('ok', 'Lo entendí', 'El tema queda verde y tachado. El próximo pomodoro pasa solo al tema siguiente.')}
          ${row('meh', 'Más o menos', 'Se tacha igual para que avances, pero queda amarillo: aparece en «Para repasar» y le suma 1 pomodoro al plan.')}
          ${row('hard', 'Me cuesta', 'Queda naranja y sin tachar: el próximo pomodoro sigue en ese tema hasta que te salga.')}
          ${row('new', 'Sin ver', 'Gris: todavía no lo estudiaste.')}
        </ol>
        <h3>Para repasar</h3>
        <p class="how-p">Cada materia junta sus temas amarillos y naranjas, primero los que más te cuestan. Tocás <b>Repasar</b>, hacés el pomodoro y, si esta vez decís «Lo entendí», sale de la lista. Cuando terminás todos los temas, el plan pasa a <b>«Repasá los flojos»</b> hasta el final.</p>
        <h3>Vos elegís el tema</h3>
        <p class="how-p">No hace falta seguir el orden: elegí cualquier tema en el selector de abajo del reloj, o tocá ▶ al lado de un tema en la lista. Y si ya sabés cómo estás con un tema, tocá su puntito de color para cambiarlo a mano.</p>
        <div class="sheet-actions"><button class="add" data-guide-close>Entendido</button></div>
      </div>`;
    document.body.appendChild(wrap); document.body.classList.add('sheet-open');
    const close = () => { wrap.remove(); if (!document.querySelector('#sheet:not([hidden])')) document.body.classList.remove('sheet-open'); };
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-guide-close]')) close(); });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    wrap.querySelector('.sheet-x').focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-how]')) openHow(); });
  window.__focoGuide = openGuide;
  window.addEventListener('foco:guide', openGuide);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-guide]')) openGuide(); });

  // ---------- Retomar el pomodoro si cerraste la app ----------
  function showResumeNote() {
    const n = document.createElement('div');
    n.className = 'resume-note'; n.setAttribute('role', 'status');
    n.textContent = '✓ Terminaste un pomodoro mientras Foco estaba cerrado: ya quedó contado.';
    document.body.appendChild(n);
    requestAnimationFrame(() => n.classList.add('on'));
    setTimeout(() => { n.classList.remove('on'); setTimeout(() => n.remove(), 500); }, 6000);
  }

  // ---------- Instalá Foco ----------
  // Instalada vuelve mucho más gente. Se ofrece después del primer pomodoro (o en la 2.ª visita), nunca dentro de la app instalada.
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; window.dispatchEvent(new CustomEvent('foco:installable')); });
  window.addEventListener('appinstalled', () => { installEvt = null; store.set('installed', Date.now()); document.querySelector('.install')?.remove(); });
  const visits = (store.get('visits', 0) || 0) + 1; store.set('visits', visits);
  function canOfferInstall() {
    if (standalone() || store.get('installed', 0)) return false;
    const off = store.get('install-off', 0);
    if (off && Date.now() - off < 14 * 864e5) return false; // si dijo "ahora no", volvemos a preguntar en 2 semanas
    return !!installEvt || isIOS;
  }
  function offerInstall(force = false) {
    if (!force && !canOfferInstall()) return false;
    if (standalone() || document.querySelector('.install, .rate, .onb') || !document.querySelector('#sheet[hidden]')) return false;
    const ios = !installEvt && isIOS;
    const box = document.createElement('div');
    box.className = 'rate install'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Instalar Foco');
    box.innerHTML = `<button class="rate-x" aria-label="Cerrar">×</button>
      <div class="inst-head"><img src="icon-192.png" alt="" width="44" height="44"><div><b>Instalá Foco</b><span>Abrila desde el inicio como cualquier app, en pantalla completa y sin el navegador.</span></div></div>
      ${ios ? `<ol class="inst-ios"><li>Tocá <b>Compartir</b> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg> abajo en Safari</li><li>Elegí <b>Agregar a inicio</b></li></ol>
        <div class="inst-actions"><button class="add sm" data-inst="ok">Entendido</button></div>`
      : '<div class="inst-actions"><button class="ghost sm" data-inst="later">Ahora no</button><button class="add sm" data-inst="go">Instalar</button></div>'}`;
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('on'));
    const close = () => { box.classList.remove('on'); setTimeout(() => box.remove(), 350); };
    box.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-inst]')?.dataset.inst;
      if (e.target.closest('.rate-x') || act === 'later' || act === 'ok') { store.set('install-off', Date.now()); return close(); }
      if (act === 'go' && installEvt) {
        installEvt.prompt();
        const { outcome } = await installEvt.userChoice.catch(() => ({}));
        installEvt = null;
        if (outcome !== 'accepted') store.set('install-off', Date.now());
        close();
      }
    });
    return true;
  }
  window.__focoInstall = () => offerInstall(true);
  // 2.ª visita: ofrecer al rato de abrir. Primera visita: después del primer pomodoro (ver finish()).
  if (visits >= 2) {
    setTimeout(() => offerInstall(), 6000);
    window.addEventListener('foco:installable', () => setTimeout(() => offerInstall(), 6000), { once: true });
  }

  // ---------- Recordatorio diario ----------
  // Sin servidor: se agenda en el calendario del celu (Google o iPhone) que avisa aunque Foco esté cerrada.
  // Además, si Foco está abierta (o en otra pestaña) a esa hora y no estudiaste, avisa con una notificación.
  const remindInput = $('#remind-time');
  const RTXT = 'Estudiar con Foco 🔥';
  const RDESC = 'Abrí Foco y hacé los pomodoros de tu plan de hoy: https://focoestudio.app';
  const pad2 = (n) => String(n).padStart(2, '0');
  function remindStart() {
    const [hh, mm] = (remindInput.value || '19:00').split(':').map(Number);
    const d = new Date(); d.setHours(hh, mm, 0, 0);
    if (d < new Date()) d.setDate(d.getDate() + 1); // si ya pasó la hora, desde mañana
    return d;
  }
  const stamp = (d) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
  function updateRemindLinks() {
    store.set('remind', remindInput.value);
    const a = remindStart(), b = new Date(a.getTime() + 25 * 60000);
    const q = new URLSearchParams({ action: 'TEMPLATE', text: RTXT, details: RDESC, dates: stamp(a) + '/' + stamp(b), ctz: 'America/Argentina/Buenos_Aires', recur: 'RRULE:FREQ=DAILY' });
    $('#remind-gcal').href = 'https://calendar.google.com/calendar/render?' + q.toString();
  }
  remindInput.value = store.get('remind', '19:00');
  remindInput.addEventListener('change', updateRemindLinks);
  updateRemindLinks();
  $('#remind-ics').addEventListener('click', () => {
    const a = remindStart(), b = new Date(a.getTime() + 25 * 60000);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Foco//Recordatorio//ES', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:foco-recordatorio-' + Date.now() + '@focoestudio.app', 'DTSTAMP:' + stamp(new Date()),
      'DTSTART;TZID=America/Argentina/Buenos_Aires:' + stamp(a), 'DTEND;TZID=America/Argentina/Buenos_Aires:' + stamp(b),
      'RRULE:FREQ=DAILY', 'SUMMARY:' + RTXT, 'DESCRIPTION:' + RDESC, 'URL:https://focoestudio.app',
      'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + RTXT, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'recordatorio-foco.ics';
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    const note = $('#remind-note'); note.hidden = false;
    note.textContent = 'Abrí el archivo que se descargó y tocá «Agregar» (en iPhone: «Agregar todo»). Listo: te avisa todos los días.';
  });
  // Aviso dentro de la app si está abierta a esa hora y todavía no estudiaste hoy
  setInterval(() => {
    const t = store.get('remind', ''); if (!t) return;
    const now = new Date(); if (`${pad2(now.getHours())}:${pad2(now.getMinutes())}` !== t) return;
    const k = dayKey(now); if (store.get('remind-shown', '') === k) return;
    if (log.some((x) => dayKey(x.ts) === k)) return;
    store.set('remind-shown', k);
    const s = subById(currentSub);
    const msg = s ? `Es tu hora de estudiar ${s.name}. ¿Arrancamos un pomodoro?` : 'Es tu hora de estudiar. ¿Arrancamos un pomodoro?';
    toast('⏰ ' + msg);
    if ('Notification' in window && Notification.permission === 'granted') {
      navigator.serviceWorker?.getRegistration().then((reg) => reg ? reg.showNotification('Foco', { body: msg, icon: 'icon-192.png', tag: 'foco-remind' }) : new Notification('Foco', { body: msg })).catch(() => {});
    }
  }, 30000);

  // ---------- Tarjeta para compartir en historias ----------
  // Imagen 1080×1920 con la racha, el avance de una materia y su mapa de temas. Publicidad gratis entre compañeros.
  function shareData(subId) {
    const byDay = {}; for (const x of log) { const k = dayKey(x.ts); (byDay[k] ||= { n: 0, min: 0 }); byDay[k].n++; byDay[k].min += x.min; }
    const { streak } = streakOf(byDay);
    const today = byDay[dayKey(Date.now())] || { n: 0, min: 0 };
    const s = subById(subId) || subById(currentSub) || subjects.find((x) => topicsOf(x).length) || null;
    return { streak, today, s };
  }
  async function makeShareImage(subId) {
    const { streak, today, s } = shareData(subId);
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const css = getComputedStyle(document.body);
    const v = (n, d) => (css.getPropertyValue(n) || '').trim() || d;
    const bg = v('--bg', '#04141a'), a1 = v('--a1', '#1fcab5'), a2 = v('--a2', '#2a9fd8'), text = v('--text', '#e9f7f6'), muted = v('--muted', '#a3c5c6'), surf = v('--surface', '#0a2027');
    try { await document.fonts.load('800 80px Manrope'); await document.fonts.load('600 40px Manrope'); } catch {}
    const F = (w, px) => `${w} ${px}px Manrope, system-ui, sans-serif`;
    const rr = (x, y, w, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    // Fondo
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    let grd = g.createRadialGradient(W / 2, 360, 40, W / 2, 360, 1000); grd.addColorStop(0, a1 + '55'); grd.addColorStop(1, bg + '00');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // Marca
    g.lineWidth = 16; g.lineCap = 'round';
    const lg = g.createLinearGradient(380, 120, 480, 220); lg.addColorStop(0, a1); lg.addColorStop(1, a2);
    g.strokeStyle = lg; g.beginPath(); g.arc(W / 2 - 92, 180, 34, 0, Math.PI * 2); g.stroke();
    g.fillStyle = text; g.font = F(800, 76); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Foco', W / 2 - 40, 184);
    // Racha
    g.textAlign = 'center';
    g.font = F(800, 210); g.fillText(String(streak), W / 2, 430);
    g.font = F(700, 52); g.fillStyle = '#ffb067';
    g.fillText(streak === 1 ? '🔥 día seguido estudiando' : '🔥 días seguidos estudiando', W / 2, 580);
    g.fillStyle = muted; g.font = F(600, 38);
    g.fillText(today.n ? `Hoy: ${today.n} pomodoro${today.n > 1 ? 's' : ''} · ${today.min} min de foco` : 'Hoy también voy por más', W / 2, 650);
    // Materia
    let y = 760;
    if (s) {
      const all = topicsOf(s), done = all.filter((t) => t.done).length, pct = all.length ? Math.round((done / all.length) * 100) : 0;
      const d = daysUntil(s.exam);
      // Medidas del mapa antes de dibujar, para que la tarjeta crezca según la cantidad de temas
      const n = Math.min(all.length, 120), cols = Math.min(12, Math.ceil(Math.sqrt(n * 2.2))) || 1, gap = 14;
      const cell = Math.min(62, Math.floor((W - 280 - gap * (cols - 1)) / cols));
      const cardH = all.length ? 430 + Math.ceil(n / cols) * (cell + gap) + 90 : 360;
      g.fillStyle = surf + 'dd'; rr(80, y, W - 160, cardH, 48); g.fill();
      g.strokeStyle = a1 + '44'; g.lineWidth = 3; g.stroke();
      g.fillStyle = text; g.font = F(800, 64); g.textAlign = 'left';
      let name = s.name; while (g.measureText(name).width > W - 280 && name.length > 4) name = name.slice(0, -2);
      if (name !== s.name) name += '…';
      g.fillText(name, 140, y + 100);
      g.fillStyle = muted; g.font = F(600, 38);
      g.fillText(d === null || d < 0 ? 'Preparando la materia' : d === 0 ? '¡Hoy es el final!' : d === 1 ? 'El final es mañana' : `Faltan ${d} días para el final`, 140, y + 170);
      if (all.length) {
        g.fillStyle = text; g.font = F(800, 120); g.fillText(pct + '%', 140, y + 300); const pw = g.measureText(pct + '%').width;
        g.fillStyle = muted; g.font = F(600, 38); g.fillText(`${done} de ${all.length} temas listos`, 140 + pw + 30, y + 300);
        // barra
        g.fillStyle = '#ffffff1a'; rr(140, y + 350, W - 280, 26, 13); g.fill();
        const bw = Math.max(26, (W - 280) * pct / 100); const bg2 = g.createLinearGradient(140, 0, 140 + bw, 0); bg2.addColorStop(0, a1); bg2.addColorStop(1, a2);
        g.fillStyle = bg2; rr(140, y + 350, bw, 26, 13); g.fill();
        // mapa de temas
        const LV = { ok: '#4fd18b', meh: '#e8c170', hard: '#f08a5d', new: '#ffffff26' };
        let mx = 140, my = y + 430;
        all.slice(0, n).forEach((t, i) => {
          const cx = mx + (i % cols) * (cell + gap), cy = my + Math.floor(i / cols) * (cell + gap);
          g.fillStyle = LV[t.level || (t.done ? 'ok' : 'new')]; rr(cx, cy, cell, cell, 12); g.fill();
        });
        const rows = Math.ceil(n / cols), ly = my + rows * (cell + gap) + 30;
        g.font = F(600, 30); let lx = 140;
        for (const [k, lab] of [['ok', 'Lo tengo'], ['meh', 'Más o menos'], ['hard', 'Me cuesta']]) {
          g.fillStyle = LV[k]; rr(lx, ly - 14, 26, 26, 7); g.fill();
          g.fillStyle = muted; g.fillText(lab, lx + 38, ly); lx += 38 + g.measureText(lab).width + 40;
        }
      }
      y += cardH;
    }
    // Pie
    g.textAlign = 'center'; g.fillStyle = text; g.font = F(800, 50);
    g.fillText('Estudio con Foco', W / 2, H - 230);
    g.fillStyle = a1; g.font = F(800, 46); g.fillText('focoestudio.app', W / 2, H - 160);
    g.fillStyle = muted; g.font = F(600, 32); g.fillText('Gratis · plan, programa oficial y repaso', W / 2, H - 105);
    return new Promise((res) => c.toBlob((bl) => res(bl), 'image/png'));
  }
  async function shareProgress(subId) {
    const blob = await makeShareImage(subId); if (!blob) return;
    const file = new File([blob], 'mi-progreso-foco.png', { type: 'image/png' });
    const text = 'Estudio con Foco 🔥 focoestudio.app';
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    // Compu o navegador sin "compartir": se descarga la imagen
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = 'mi-progreso-foco.png'; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Se descargó tu imagen: subila a tu historia y etiquetá a tus compañeros 📲');
  }
  window.__focoShareImage = makeShareImage;
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-share]'); if (b) { e.preventDefault(); shareProgress(b.dataset.share || ''); } });

  // ---------- Flashcards por tema (repetición espaciada, tipo Leitner) ----------
  // Cada tema puede tener tarjetas pregunta/respuesta. Las que sabés vuelven cada vez más espaciadas (1, 2, 4, 7, 15 días);
  // las que no, vuelven mañana. Se guardan dentro de la materia, así se sincronizan con tu cuenta.
  const FC_INT = [0, 1, 2, 4, 7, 15];
  const cardsOf = (t) => (Array.isArray(t.cards) ? t.cards : (t.cards = []));
  const dueOf = (s) => { const today = isoToday(); const out = []; for (const t of topicsOf(s)) for (const c of t.cards || []) if (!c.due || c.due <= today) out.push({ t, c }); return out; };
  function fcDueLine(s) {
    const n = dueOf(s).length; if (!n) return '';
    return `<div class="fc-due"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="14" height="12" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v10"/></svg>
      <span><b>${n}</b> flashcard${n > 1 ? 's' : ''} para repasar hoy</span><button class="add sm" data-fc-review="${s.id}">Repasar</button></div>`;
  }
  function fcSheet(html, label) {
    document.querySelector('.fc-sheet')?.remove();
    const wrap = document.createElement('div');
    wrap.className = 'dialog sheet guide fc-sheet'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', label);
    wrap.innerHTML = `<div class="box sheet-box">${html}</div>`;
    document.body.appendChild(wrap); document.body.classList.add('sheet-open');
    const close = () => { wrap.remove(); if (!document.querySelector('#sheet:not([hidden]), .guide')) document.body.classList.remove('sheet-open'); renderPlan(); };
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-fc-close]')) close(); });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    return { wrap, box: wrap.querySelector('.sheet-box'), close };
  }
  // Editor: ver, agregar y borrar tarjetas de un tema
  function openCards(ref) {
    const { s, t } = findTopic(ref); if (!s || !t) return;
    const draw = () => {
      const cards = cardsOf(t), due = cards.filter((c) => !c.due || c.due <= isoToday()).length;
      ui.box.innerHTML = `<button class="sheet-x" data-fc-close aria-label="Cerrar">×</button>
        <span class="cat-badge">Flashcards</span>
        <h2>${esc(t.name)}</h2>
        <p class="sheet-sub">${cards.length ? `${cards.length} tarjeta${cards.length > 1 ? 's' : ''}${due ? ` · ${due} para hoy` : ' · al día ✓'}` : 'Armá tarjetas con lo que tenés que saber: una pregunta adelante y la respuesta atrás.'}</p>
        ${cards.length ? `<button class="add wide" data-fc-go ${cards.length ? '' : 'disabled'}>Repasar ${due ? 'las de hoy' : 'todas'}</button>` : ''}
        <form class="fc-form" data-fc-add>
          <textarea name="q" maxlength="300" rows="2" placeholder="Pregunta (ej: ¿Qué dice la 2.ª ley de Newton?)" required></textarea>
          <textarea name="a" maxlength="600" rows="2" placeholder="Respuesta (ej: F = m · a)" required></textarea>
          <button class="ghost sm" type="submit">+ Agregar tarjeta</button>
        </form>
        ${cards.length ? `<ul class="fc-list">${cards.map((c) => `<li><div><b>${esc(c.q)}</b><span>${esc(c.a)}</span></div>
          <small title="Nivel de la tarjeta">${'●'.repeat(c.box || 1)}${'○'.repeat(5 - (c.box || 1))}</small>
          <button class="del" data-fc-del="${c.id}" aria-label="Borrar tarjeta">×</button></li>`).join('')}</ul>` : ''}`;
      ui.box.querySelector('[data-fc-add] textarea')?.focus({ preventScroll: true });
    };
    const ui = fcSheet('', 'Flashcards de ' + t.name);
    ui.box.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-fc-add]'); if (!f) return;
      e.preventDefault();
      const q = f.elements.q.value.trim(), a = f.elements.a.value.trim(); if (!q || !a) return;
      if (cardsOf(t).length >= 60) { toast('Máximo 60 tarjetas por tema.'); return; }
      cardsOf(t).push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), q: q.slice(0, 300), a: a.slice(0, 600), box: 1, due: isoToday() });
      saveSubjects(); draw();
    });
    ui.box.addEventListener('click', (e) => {
      const del = e.target.closest('[data-fc-del]');
      if (del) { t.cards = cardsOf(t).filter((c) => c.id !== del.dataset.fcDel); saveSubjects(); draw(); return; }
      if (e.target.closest('[data-fc-go]')) {
        const today = isoToday(); const all = cardsOf(t).map((c) => ({ t, c }));
        const due = all.filter(({ c }) => !c.due || c.due <= today);
        ui.close(); reviewCards(due.length ? due : all, t.name);
      }
    });
    draw();
  }
  // Repaso: pregunta → mostrar respuesta → "La sabía" / "No la sabía"
  function reviewCards(list, title) {
    if (!list.length) return;
    const queue = list.slice().sort(() => Math.random() - 0.5);
    let i = 0, ok = 0, flipped = false;
    const ui = fcSheet('', 'Repaso de flashcards');
    const draw = () => {
      if (i >= queue.length) {
        ui.box.innerHTML = `<button class="sheet-x" data-fc-close aria-label="Cerrar">×</button>
          <span class="cat-badge">Flashcards</span><h2>¡Repaso listo!</h2>
          <p class="sheet-sub">Sabías <b>${ok} de ${queue.length}</b>. Las que no, vuelven mañana; las que sí, cada vez más espaciadas.</p>
          <div class="sheet-actions"><button class="add" data-fc-close>Listo</button></div>`;
        return;
      }
      const { t, c } = queue[i];
      ui.box.innerHTML = `<button class="sheet-x" data-fc-close aria-label="Cerrar">×</button>
        <div class="fc-top"><span class="cat-badge">${esc(title)}</span><small>${i + 1} / ${queue.length}</small></div>
        <span class="track-h fc-prog"><i style="width:${(i / queue.length) * 100}%"></i></span>
        <button class="fc-card${flipped ? ' flipped' : ''}" data-fc-flip aria-label="${flipped ? 'Respuesta' : 'Pregunta. Tocá para ver la respuesta'}">
          <small>${esc(t.name)}</small>
          <b>${esc(c.q)}</b>
          ${flipped ? `<span class="fc-ans">${esc(c.a)}</span>` : '<span class="fc-tap">Tocá para ver la respuesta</span>'}
        </button>
        ${flipped ? `<div class="fc-grade"><button class="ghost" data-fc-grade="0">No la sabía</button><button class="add" data-fc-grade="1">La sabía</button></div>` : ''}`;
    };
    ui.box.addEventListener('click', (e) => {
      if (e.target.closest('[data-fc-flip]') && !flipped) { flipped = true; draw(); return; }
      const g = e.target.closest('[data-fc-grade]'); if (!g) return;
      const { c } = queue[i];
      if (g.dataset.fcGrade === '1') { ok++; c.box = Math.min(5, (c.box || 1) + 1); c.due = addDaysIso(isoToday(), FC_INT[c.box]); }
      else { c.box = 1; c.due = addDaysIso(isoToday(), 1); }
      c.last = Date.now(); saveSubjects();
      i++; flipped = false; draw();
    });
    ui.wrap.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { if (!flipped && i < queue.length) { e.preventDefault(); flipped = true; draw(); } }
      else if (flipped && (e.key === '1' || e.key === '2')) ui.box.querySelector(`[data-fc-grade="${e.key === '2' ? 1 : 0}"]`)?.click();
    });
    draw(); ui.box.querySelector('[data-fc-flip]')?.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fc]'); if (b) { openCards(b.dataset.fc); return; }
    const rv = e.target.closest('[data-fc-review]');
    if (rv) { const s = subById(rv.dataset.fcReview); if (s) reviewCards(dueOf(s), s.name); }
  });

  // ---------- Estadísticas por tema ----------
  // Cuánto tiempo le dedicaste a cada tema y cuáles te llevan más pomodoros de lo previsto.
  const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
  function topicMinutes(s, t) {
    let m = 0; for (const x of log) if (x.topic === t.id && x.sub === s.id) m += x.min || 0;
    return m || (t.pomos || 0) * (settings.focus || 25); // pomodoros viejos sin registro de tema
  }
  let byTopicSub = '', byTopicAll = false;
  function renderByTopic() {
    const box = $('#by-topic'); if (!box) return;
    const withTopics = subjects.filter((x) => topicsOf(x).some((t) => t.pomos));
    if (!withTopics.length) { box.innerHTML = '<p class="hint">Cuando estudies un tema con «Estudiar» (o lo elijas debajo del reloj), acá vas a ver cuánto tiempo le dedicaste y cuáles te cuestan más.</p>'; return; }
    if (!withTopics.some((x) => x.id === byTopicSub)) byTopicSub = (withTopics.find((x) => x.id === currentSub) || withTopics[0]).id;
    const s = subById(byTopicSub), per = perTopicOf(s);
    const rows = topicsOf(s).filter((t) => t.pomos).map((t) => ({ t, m: topicMinutes(s, t) })).sort((a, b) => b.m - a.m);
    const total = rows.reduce((n, x) => n + x.m, 0), pomos = rows.reduce((n, x) => n + x.t.pomos, 0);
    const avg = pomos / rows.length;
    const over = rows.filter((x) => x.t.pomos > per * 1.5 || (x.t.level === 'hard' && x.t.pomos >= per)).slice(0, 4);
    const max = Math.max(1, ...rows.map((x) => x.m));
    const shown = byTopicAll ? rows : rows.slice(0, 6);
    const LVC = { ok: 'var(--lv-ok)', meh: 'var(--lv-meh)', hard: 'var(--lv-hard)' };
    box.innerHTML = `
      ${withTopics.length > 1 ? `<div class="bt-subs" role="group" aria-label="Materia">${withTopics.map((x) => `<button class="chip-sm${x.id === s.id ? ' on' : ''}" data-bt-sub="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
      <div class="bt-sum">
        <div><b>${fmtMin(total)}</b><span>en ${esc(s.name)}</span></div>
        <div><b>${rows.length}</b><span>temas estudiados</span></div>
        <div><b>${avg.toFixed(1).replace('.', ',')}</b><span>pomos por tema</span></div>
      </div>
      ${over.length ? `<div class="bt-over"><b>Te llevan más de lo previsto</b><span>Planeaste ${per} pomodoros por tema. Estos necesitaron más: dales un repaso extra o armales flashcards.</span>
        ${over.map(({ t }) => `<div class="bt-over-row"><i style="background:${LVC[t.level] || 'var(--lv-new)'}"></i><span>${esc(t.name)}</span><em>${t.pomos} pomos</em><button class="link" data-fc="${s.id}|${t.id}">Flashcards</button></div>`).join('')}</div>` : ''}
      <ul class="bt-list">${shown.map(({ t, m }) => `<li>
        <span class="bt-name"><i style="background:${LVC[t.level] || 'var(--lv-new)'}"></i>${esc(t.name)}</span><em>${fmtMin(m)}</em>
        <span class="track-h"><i style="width:${(m / max) * 100}%;background:${LVC[t.level] || 'var(--accent)'}"></i></span></li>`).join('')}</ul>
      ${rows.length > 6 ? `<button class="link bt-more" data-bt-all>${byTopicAll ? 'Ver menos' : `Ver los ${rows.length} temas`}</button>` : ''}`;
  }
  $('#by-topic').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bt-sub]'); if (b) { byTopicSub = b.dataset.btSub; byTopicAll = false; renderByTopic(); return; }
    if (e.target.closest('[data-bt-all]')) { byTopicAll = !byTopicAll; renderByTopic(); }
  });

  // ---------- Modo examen: repaso express ----------
  // La víspera (o el día) de un parcial/final: pasás por cada tema flojo con 5 minutos cada uno y decidís si ya lo tenés.
  function examBanner(s, p) {
    if (!p.ev || p.d === null || p.d < 0 || p.d > 1) return '';
    const n = p.weak.length, cards = dueOf(s).length;
    const when = p.d === 0 ? 'Hoy' : 'Mañana', name = p.ev.final ? 'el final' : 'el ' + esc(p.ev.name);
    return `<div class="exam-banner"><div><b>${when} es ${name}</b><span>${n ? `Repasá tus ${n} tema${n > 1 ? 's' : ''} flojo${n > 1 ? 's' : ''}: 5 minutos cada uno.` : cards ? 'No tenés temas flojos 🎉 Repasá tus flashcards.' : 'Tenés todo listo. Descansá bien 💪'}</span></div>
      ${n ? `<button class="add sm" data-exam="${s.id}">Modo examen</button>` : cards ? `<button class="add sm" data-fc-review="${s.id}">Flashcards</button>` : ''}</div>`;
  }
  function examMode(sid) {
    const s = subById(sid); if (!s) return;
    const p = planFor(s), list = p.weak.slice();
    if (!list.length) { toast('No tenés temas flojos para repasar 🎉'); return; }
    let i = 0, secs = 300, tick = null, fixed = 0;
    const ui = fcSheet('', 'Modo examen');
    const stop = () => { clearInterval(tick); tick = null; };
    const mmss = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
    const draw = () => {
      if (i >= list.length) {
        stop();
        const cards = dueOf(s).length;
        ui.box.innerHTML = `<button class="sheet-x" data-fc-close aria-label="Cerrar">×</button>
          <span class="cat-badge">Modo examen</span><h2>¡Repaso terminado!</h2>
          <p class="sheet-sub">Repasaste ${list.length} tema${list.length > 1 ? 's' : ''} y ${fixed} ya ${fixed === 1 ? 'quedó' : 'quedaron'} en verde. ${p.d === 1 ? 'Dormí bien esta noche: el descanso fija lo que estudiaste.' : '¡Éxitos!'}</p>
          <div class="sheet-actions">${cards ? `<button class="ghost" data-fc-review="${s.id}" data-fc-close>Repasar ${cards} flashcard${cards > 1 ? 's' : ''}</button>` : ''}<button class="add" data-fc-close>Listo</button></div>`;
        return;
      }
      const t = list[i], nc = (t.cards || []).length;
      ui.box.innerHTML = `<button class="sheet-x" data-fc-close aria-label="Cerrar">×</button>
        <div class="fc-top"><span class="cat-badge">Modo examen · ${esc(p.ev ? (p.ev.final ? 'Final' : p.ev.name) : s.name)}</span><small>${i + 1} / ${list.length}</small></div>
        <span class="track-h fc-prog"><i style="width:${(i / list.length) * 100}%"></i></span>
        <div class="ex-topic"><small>${esc(t.unit || s.name)}</small><b>${esc(t.name)}</b>
          <span class="ex-lv lv-${t.level}"><i></i>${LEVELS[t.level]}${t.pomos ? ` · ${t.pomos} pomos` : ''}</span></div>
        <div class="ex-timer"><b>${mmss(secs)}</b><button class="ghost sm" data-ex-timer>${tick ? 'Pausar' : secs < 300 ? 'Seguir' : 'Empezar 5 min'}</button></div>
        ${t.note ? `<details class="ex-note"><summary>Tus apuntes de este tema</summary><p>${esc(t.note)}</p></details>` : ""}
        <p class="ex-tip">Repasalo en voz alta o en una hoja, sin mirar: qué es, una fórmula o ejemplo clave y un error típico.${nc ? ' Después, pasá por sus flashcards.' : ''}</p>
        ${nc ? `<button class="link" data-ex-cards="${t.id}">Ver sus ${nc} flashcard${nc > 1 ? 's' : ''}</button>` : ''}
        <div class="fc-grade"><button class="ghost" data-ex-next="keep">Sigue flojo</button><button class="add" data-ex-next="ok">Ya lo tengo</button></div>`;
    };
    ui.box.addEventListener('click', (e) => {
      if (e.target.closest('[data-ex-timer]')) {
        if (tick) stop();
        else tick = setInterval(() => { secs = Math.max(0, secs - 1); const b = ui.box.querySelector('.ex-timer b'); if (b) b.textContent = mmss(secs); if (!secs) { stop(); playAlarm?.(settings.alarm); draw(); } }, 1000);
        draw(); return;
      }
      const c = e.target.closest('[data-ex-cards]');
      if (c) { const t = list[i]; const cs = (t.cards || []).map((x) => ({ t, c: x })); stop(); ui.close(); reviewCards(cs, t.name); return; }
      const nx = e.target.closest('[data-ex-next]'); if (!nx) return;
      const t = list[i];
      if (nx.dataset.exNext === 'ok') { t.level = 'ok'; t.done = true; t.rated = Date.now(); fixed++; saveSubjects(); }
      stop(); secs = 300; i++; draw();
    });
    const obs = new MutationObserver(() => { if (!ui.wrap.isConnected) { stop(); obs.disconnect(); } });
    obs.observe(document.body, { childList: true });
    draw();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-exam]'); if (b) examMode(b.dataset.exam); });

  // ---------- Apuntes por tema ----------
  // Un espacio corto por tema para fórmulas, definiciones o un resumen. Se guarda solo mientras escribís.
  function openNote(ref) {
    const { s, t } = findTopic(ref); if (!s || !t) return;
    const ui = fcSheet(`<button class="sheet-x" data-fc-close aria-label="Cerrar">×</button>
      <span class="cat-badge">Apuntes</span>
      <h2>${esc(t.name)}</h2>
      <p class="sheet-sub">${esc(t.unit || s.name)} · fórmulas, definiciones, un ejemplo o lo que te cuesta recordar.</p>
      <textarea class="note-area" maxlength="4000" rows="12" placeholder="Ej:&#10;• F = m · a&#10;• Si la fuerza neta es cero, la velocidad es constante.&#10;• Ojo: el peso no es la masa."></textarea>
      <div class="note-foot"><small class="note-status">${t.note ? 'Guardado' : 'Se guarda solo'}</small><small class="note-count"></small></div>
      <div class="sheet-actions"><button class="ghost" data-note-card>Pasar a flashcard</button><button class="add" data-fc-close>Listo</button></div>`, 'Apuntes de ' + t.name);
    const ta = ui.box.querySelector('.note-area'), st = ui.box.querySelector('.note-status'), cnt = ui.box.querySelector('.note-count');
    ta.value = t.note || '';
    const count = () => { cnt.textContent = `${ta.value.length}/4000`; };
    let tmr = null;
    ta.addEventListener('input', () => {
      st.textContent = 'Escribiendo…'; count();
      clearTimeout(tmr);
      tmr = setTimeout(() => { t.note = ta.value.slice(0, 4000); if (!t.note.trim()) delete t.note; saveSubjects(); st.textContent = 'Guardado ✓'; }, 400);
    });
    // Convierte la línea donde está el cursor en una flashcard ("pregunta: respuesta" o "pregunta = respuesta")
    ui.box.querySelector('[data-note-card]').addEventListener('click', () => {
      const pos = ta.selectionStart, txt = ta.value;
      const line = (ta.selectionEnd > pos ? txt.slice(pos, ta.selectionEnd) : txt.slice(txt.lastIndexOf('\n', pos - 1) + 1, (txt.indexOf('\n', pos) + 1 || txt.length + 1) - 1)).replace(/^[\s•*-]+/, '').trim();
      const m = line.match(/^(.{2,300}?)\s*(?::|=|→|->)\s*(.{1,600})$/);
      if (!m) { toast('Poné el cursor en una línea tipo «pregunta: respuesta» (o seleccionala) y tocá de nuevo.'); return; }
      cardsOf(t).push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), q: m[1].trim(), a: m[2].trim(), box: 1, due: isoToday() });
      clearTimeout(tmr); t.note = ta.value.slice(0, 4000); saveSubjects();
      toast('Flashcard creada ✓');
    });
    count(); setTimeout(() => ta.focus(), 150);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-note]'); if (b) openNote(b.dataset.note); });

  // ---------- Objetivo semanal ----------
  // "Esta semana: 20 pomodoros". La semana arranca el lunes. Se festeja al cumplirlo.
  function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
  const weekCount = () => { const w = weekStart(); return log.filter((x) => x.ts >= w).length; };
  let goalEdit = false;
  function renderGoal() {
    const goal = settings.weekGoal || 0, n = weekCount();
    const left = Math.max(0, 7 - ((new Date().getDay() + 6) % 7)); // días que quedan, contando hoy
    document.querySelectorAll('[data-goal-box]').forEach((box) => {
      const compact = box.classList.contains('compact');
      if (!goal || goalEdit) {
        if (compact) { box.innerHTML = goal ? '' : '<button class="link" data-open-tab="progreso">+ Poné un objetivo semanal</button>'; return; }
        box.innerHTML = `<div class="wg-head"><b>Objetivo semanal</b>${goal ? '<button class="link" data-goal-cancel>Cancelar</button>' : ''}</div>
          <p class="hint">¿Cuántos pomodoros querés hacer por semana? Con un objetivo chico y constante se avanza más que con maratones.</p>
          <div class="wg-opts">${[10, 15, 20, 30, 40].map((v) => `<button class="chip-sm${v === goal ? ' on' : ''}" data-goal="${v}">${v}</button>`).join('')}
            ${goal ? '<button class="chip-sm" data-goal="0">Sin objetivo</button>' : ''}</div>`;
        return;
      }
      const pct = Math.min(100, Math.round((n / goal) * 100)), done = n >= goal;
      const need = Math.max(0, goal - n), perDay = left ? Math.ceil(need / left) : need;
      box.innerHTML = `<div class="wg-head"><b>${done ? '🎯 ¡Objetivo cumplido!' : 'Esta semana'}</b>${compact ? '' : '<button class="link" data-goal-edit>Cambiar</button>'}</div>
        <div class="wg-row"><span class="wg-num"><b>${n}</b> / ${goal}</span><span class="wg-hint">${done ? `${n - goal ? `+${n - goal} extra` : 'justo'} 💪` : `${need} más · ~${perDay} por día`}</span></div>
        <span class="track-h wg-bar${done ? ' done' : ''}"><i style="width:${pct}%"></i></span>`;
    });
  }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goal]');
    if (g) { settings.weekGoal = Number(g.dataset.goal) || 0; store.set('settings', settings); goalEdit = false; renderGoal(); return; }
    if (e.target.closest('[data-goal-edit]')) { goalEdit = true; renderGoal(); return; }
    if (e.target.closest('[data-goal-cancel]')) { goalEdit = false; renderGoal(); }
  });
  function celebrateGoal() {
    const goal = settings.weekGoal || 0; if (!goal || weekCount() !== goal) return;
    setTimeout(() => toast(`🎯 ¡Cumpliste tu objetivo de ${goal} pomodoros esta semana!`, 'fire'), 1800);
  }

  // ---------- Tu espacio: personalización ----------
  // Nombre y saludo, frase propia, letra y color del reloj, foto de fondo propia y una plantita que crece con tu estudio.
  // Todo vive en settings (se sincroniza con tu cuenta) salvo la foto, que queda solo en este dispositivo.
  const FONTS = [['auto', 'Del estilo'], ['moderna', 'Moderna'], ['clasica', 'Clásica'], ['maquina', 'Máquina'], ['mano', 'A mano'], ['fina', 'Fina'], ['tubos', 'Tubos']];
  const RING = ['', '#1fcab5', '#5b7cfa', '#b585ff', '#ff7ab8', '#ff8f5e', '#f4c15d', '#4fe08a', '#e9edf2'];
  const myPhoto = () => { try { return localStorage.getItem('pf:myphoto') || ''; } catch { return ''; } };
  function applyMine() {
    const root = document.documentElement;
    root.dataset.clock = settings.clockFont || 'auto';
    let st = document.getElementById('mine-style'); if (!st) { st = document.createElement('style'); st.id = 'mine-style'; document.head.appendChild(st); }
    const c = settings.ringColor;
    st.textContent = c ? `body, body[data-mode] { --a1: ${c} !important; --a2: color-mix(in srgb, ${c} 62%, #ffffff) !important; --accent: color-mix(in srgb, ${c} 55%, #ffffff) !important; }` : '';
    const ph = myPhoto();
    root.style.setProperty('--myphoto', ph ? `url("${ph}")` : 'none');
    // Saludo
    const g = $('#greet'), name = (settings.myName || '').trim();
    if (g) {
      const hr = new Date().getHours(), hi = hr < 6 ? 'Buenas noches' : hr < 13 ? 'Buen día' : hr < 20 ? 'Buenas tardes' : 'Buenas noches';
      g.hidden = !name; g.textContent = name ? `${hi}, ${name}` : '';
    }
    const q = $('#my-quote'), quote = (settings.myQuote || '').trim();
    if (q) { q.hidden = !quote; q.textContent = quote ? `“${quote}”` : ''; }
    renderPlant();
    applyShow(); renderNixie();
  }
  // Plantita: crece con los pomodoros de la semana (se reinicia cada lunes, como un brote nuevo)
  const PLANT_STAGES = [[0, 'Semilla'], [1, 'Brote'], [4, 'Plantita'], [8, 'Planta'], [14, 'Con pimpollos'], [20, '¡En flor!']];
  function plantSvg(stage, kind) {
    const pot = '<path class="pl-pot" d="M18 44 h28 l-3 16 h-22 z"/><rect class="pl-rim" x="16" y="40" width="32" height="6" rx="2"/><ellipse class="pl-soil" cx="32" cy="42" rx="13" ry="2.2"/>';
    if (kind === 'cactus') {
      const hgt = [0, 6, 12, 18, 22, 24][stage];
      return `<svg viewBox="0 0 64 64">${stage ? `<rect class="pl-cac" x="27" y="${41 - hgt}" width="10" height="${hgt}" rx="5"/>` : '<ellipse class="pl-seed" cx="32" cy="40.5" rx="2.5" ry="1.6"/>'}
        ${stage >= 3 ? '<path class="pl-cac" d="M27 30 h-5 a3 3 0 0 1 -3 -3 v-5 a3 3 0 0 1 6 0 v2 h2"/>' : ''}${stage >= 4 ? '<path class="pl-cac" d="M37 26 h5 a3 3 0 0 0 3 -3 v-4 a3 3 0 0 0 -6 0 v1 h-2"/>' : ''}
        ${stage >= 5 ? '<circle class="pl-flower" cx="32" cy="16" r="3.5"/><circle class="pl-core" cx="32" cy="16" r="1.4"/>' : ''}${pot}</svg>`;
    }
    const stem = [0, 6, 14, 22, 26, 28][stage];
    let leaves = '';
    if (stage >= 1) leaves += '<path class="pl-leaf" d="M32 38 c-6 -1 -9 -5 -9 -8 c4 0 8 3 9 8z"/>';
    if (stage >= 2) leaves += '<path class="pl-leaf" d="M32 33 c6 -1 9 -5 9 -8 c-4 0 -8 3 -9 8z"/>';
    if (stage >= 3) leaves += '<path class="pl-leaf" d="M32 27 c-5 -1 -8 -4 -8 -7 c4 0 7 3 8 7z"/><path class="pl-leaf" d="M32 23 c5 -1 7 -4 7 -6 c-3 0 -6 2 -7 6z"/>';
    if (stage === 4) leaves += '<circle class="pl-bud" cx="32" cy="13" r="2.6"/>';
    if (stage >= 5) leaves += '<g class="pl-bloom">' + [0, 72, 144, 216, 288].map((a) => `<ellipse class="pl-flower" cx="32" cy="8.5" rx="2.6" ry="4" transform="rotate(${a} 32 13)"/>`).join('') + '<circle class="pl-core" cx="32" cy="13" r="2.2"/></g>';
    return `<svg viewBox="0 0 64 64">${stage ? `<path class="pl-stem" d="M32 41 V${41 - stem}"/>` : '<ellipse class="pl-seed" cx="32" cy="40.5" rx="2.5" ry="1.6"/>'}${leaves}${pot}</svg>`;
  }
  function renderPlant() {
    const b = $('#plant'); if (!b) return;
    const kind = settings.plant || 'planta';
    b.hidden = kind === 'off';
    if (kind === 'off') return;
    const n = weekCount();
    let stage = 0; PLANT_STAGES.forEach(([min], i) => { if (n >= min) stage = i; });
    const nxt = PLANT_STAGES[stage + 1];
    b.innerHTML = plantSvg(stage, kind);
    b.dataset.stage = stage;
    b.title = `${PLANT_STAGES[stage][1]} · ${n} pomodoro${n === 1 ? '' : 's'} esta semana${nxt ? ` · con ${nxt[0] - n} más crece` : ''}`;
    b.setAttribute('aria-label', b.title);
  }
  $('#plant')?.addEventListener('click', () => {
    const n = weekCount(); let stage = 0; PLANT_STAGES.forEach(([min], i) => { if (n >= min) stage = i; });
    const nxt = PLANT_STAGES[stage + 1];
    toast(nxt ? `🌱 ${PLANT_STAGES[stage][1]}: con ${nxt[0] - n} pomodoro${nxt[0] - n === 1 ? '' : 's'} más esta semana pasa a «${nxt[1]}».` : '🌸 ¡Tu plantita está en flor! Seguí así toda la semana.');
  });
  function renderMine() {
    const box = $('#mine'); if (!box) return;
    if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // no pisar lo que estás escribiendo
    const ph = myPhoto(), font = settings.clockFont || 'auto', ring = settings.ringColor || '', plant = settings.plant || 'planta';
    box.innerHTML = `
      <h3>Tu espacio</h3>
      <p class="hint">Hacelo tuyo: estos detalles se ven en la pantalla del reloj.</p>
      <div class="mine-grid">
        <label class="mine-f"><span>Tu nombre</span><input data-mine="myName" maxlength="20" placeholder="Para saludarte (ej: Vale)" value="${esc(settings.myName || '')}"></label>
        <label class="mine-f"><span>Tu frase</span><input data-mine="myQuote" maxlength="70" placeholder="Ej: Un tema a la vez." value="${esc(settings.myQuote || '')}"></label>
      </div>
      <p class="mine-l">Letra del reloj</p>
      <div class="mine-opts">${FONTS.map(([id, n]) => `<button class="mine-font${id === font ? ' on' : ''}" data-font="${id}"><b data-clock-preview="${id}">25:00</b><span>${n}</span></button>`).join('')}</div>
      <p class="mine-l">Color del reloj</p>
      <div class="mine-colors">${RING.map((c) => `<button class="mine-color${c === ring ? ' on' : ''}" data-ring="${c}" ${c ? `style="--c:${c}"` : ''} aria-label="${c ? 'Color ' + c : 'Del estilo'}">${c ? '' : 'Auto'}</button>`).join('')}
        <label class="mine-color pick${ring && !RING.includes(ring) ? ' on' : ''}" style="--c:${ring && !RING.includes(ring) ? ring : '#888'}" title="Elegí cualquier color"><input type="color" data-ring-pick value="${ring || '#1fcab5'}">+</label></div>
      <p class="mine-l">Tu foto de fondo</p>
      <div class="mine-photo">${ph ? `<span class="mine-thumb" style="background-image:url('${ph}')"></span><button class="ghost sm" data-photo-use>Usarla</button><button class="link" data-photo-del>Quitar</button>` : ''}
        <label class="ghost sm mine-up">${ph ? 'Cambiar foto' : 'Subir una foto'}<input id="my-photo-in" type="file" accept="image/*" hidden></label>
        <small>Se guarda solo en este dispositivo.</small></div>
      <p class="mine-l">Compañera de escritorio</p>
      <div class="mine-opts">${[['planta', '🌱 Plantita'], ['cactus', '🌵 Cactus'], ['off', 'Ninguna']].map(([id, n]) => `<button class="chip-sm${id === plant ? ' on' : ''}" data-plant="${id}">${n}</button>`).join('')}</div>
      <p class="hint sm">Crece con los pomodoros de la semana: con 20 florece. Cada lunes vuelve a ser semilla.</p>`;
  }
  const saveMine = () => { store.set('settings', settings); applyMine(); };
  $('#mine')?.addEventListener('input', (e) => {
    const k = e.target.dataset.mine; if (k) { settings[k] = e.target.value.slice(0, k === 'myName' ? 20 : 70); saveMine(); return; }
    if (e.target.matches('[data-ring-pick]')) { settings.ringColor = e.target.value; saveMine(); }
  });
  $('#mine')?.addEventListener('change', (e) => { if (e.target.matches('[data-ring-pick]')) renderMine(); });
  $('#mine')?.addEventListener('click', (e) => {
    const f = e.target.closest('[data-font]'); if (f) { settings.clockFont = f.dataset.font; saveMine(); renderMine(); return; }
    const c = e.target.closest('[data-ring]'); if (c) { settings.ringColor = c.dataset.ring || ''; saveMine(); renderMine(); return; }
    const p = e.target.closest('[data-plant]'); if (p) { settings.plant = p.dataset.plant; saveMine(); renderMine(); return; }
    if (e.target.closest('[data-photo-use]')) { settings.style = 'mifoto'; store.set('settings', settings); renderSkins(); return; }
    if (e.target.closest('[data-photo-del]')) {
      try { localStorage.removeItem('pf:myphoto'); } catch {}
      if (settings.style === 'mifoto') { settings.style = 'clasico'; store.set('settings', settings); renderSkins(); }
      applyMine(); renderMine();
    }
  });
  // Subir foto: se achica a 1600 px y se guarda comprimida
  document.addEventListener('change', async (e) => {
    if (e.target.id !== 'my-photo-in' || !e.target.files?.[0]) return;
    try {
      const img = await createImageBitmap(e.target.files[0]);
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.82, url = c.toDataURL('image/jpeg', q);
      while (url.length > 1400000 && q > 0.4) { q -= 0.12; url = c.toDataURL('image/jpeg', q); }
      localStorage.setItem('pf:myphoto', url);
      settings.style = 'mifoto'; store.set('settings', settings);
      renderSkins(); applyMine(); renderMine();
      toast('🖼 Listo: tu foto es el fondo de tu espacio.');
    } catch { toast('No se pudo usar esa imagen. Probá con otra (JPG o PNG).'); }
    e.target.value = '';
  });
  applyMine();
  setInterval(applyMine, 10 * 60000); // el saludo cambia según la hora

  // ---------- Reloj de tubos (Nixie) ----------
  // Cada dígito vive en un tubo de vidrio con el filamento naranja encendido; detrás se ve el "8" apagado.
  function renderNixie() {
    const box = document.getElementById('nixie'), t = document.getElementById('time'); if (!box || !t) return;
    const rt = document.documentElement; if (rt.dataset.clock !== 'tubos' && rt.dataset.style !== 'tubos') { if (box.innerHTML) box.innerHTML = ''; box.dataset.prev = ''; return; }
    const txt = t.textContent.trim(); const old = box.dataset.prev || ''; if (txt === old && box.innerHTML) return;
    box.dataset.prev = txt;
    box.innerHTML = [...txt].map((c, i) => /\d/.test(c)
      ? '<span class="tube' + (old && old[i] !== c ? ' chg' : '') + '"><i>8</i><b>' + c + '</b></span>'
      : '<span class="tube-sep"><i></i><i></i></span>').join('');
  }
  { const t = document.getElementById('time'); if (t) new MutationObserver(renderNixie).observe(t, { childList: true, characterData: true, subtree: true }); }
  // Medidor de LEDs del estilo Tubos: se van apagando a medida que corre el tiempo
  const nxMeter = document.createElement('div');
  nxMeter.className = 'nx-meter'; nxMeter.setAttribute('aria-hidden', 'true');
  nxMeter.innerHTML = '<i></i>'.repeat(24);
  document.getElementById('nixie')?.after(nxMeter);
  function renderMeter() {
    if (document.documentElement.dataset.style !== 'tubos') return;
    const p = document.getElementById('prog'); if (!p) return;
    const dash = parseFloat(p.style.strokeDasharray) || 1, off = parseFloat(p.style.strokeDashoffset) || 0;
    const lit = Math.round((1 - off / dash) * 24);
    nxMeter.querySelectorAll('i').forEach((n, i) => n.classList.toggle('on', i < lit));
  }
  { const p = document.getElementById('prog'); if (p) new MutationObserver(renderMeter).observe(p, { attributes: true, attributeFilter: ['style'] }); }
  new MutationObserver(() => { renderNixie(); renderMeter(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-style', 'data-clock'] });

  // ---------- Qué se ve en pantalla (normal y zen) ----------
  const SHOW_ITEMS = [['greet', 'Saludo'], ['quote', 'Tu frase'], ['card', 'Materia y tarea'], ['plant', 'Plantita'], ['gadgets', 'Gadgets'], ['motion', 'Fondo animado']];
  function showOf(m, k) {
    const def = { n: { greet: 1, quote: 1, card: 1, plant: 1, gadgets: 1, motion: 1 }, z: { greet: 0, quote: 1, card: 0, plant: 0, gadgets: 1, motion: 1 } };
    const v = settings.show && settings.show[m] ? settings.show[m][k] : undefined;
    return v === undefined ? !!def[m][k] : !!v;
  }
  function applyShow() {
    const b = document.body;
    ['greet', 'quote', 'card', 'plant', 'gadgets', 'motion'].forEach((k) => { b.classList.toggle('vn-off-' + k, !showOf('n', k)); b.classList.toggle('vz-on-' + k, showOf('z', k)); });
  }

  // ---------- Gadgets: tu escritorio ----------
  // Cositas que elegís de una galería, ponés en la pantalla del reloj y acomodás arrastrando. Quedan en este dispositivo.
  const GD = {
    reloj: ['Reloj', 'Analógico, con segundero'],
    fecha: ['Calendario', 'La hoja del día'],
    hoy: ['Hoy', 'Pomodoros del día y racha'],
    semana: ['Semana', 'Tus últimos 7 días'],
    examen: ['Próximo examen', 'Cuenta regresiva'],
    tareas: ['Tareas', 'Lista para tildar'],
    nota: ['Nota', 'Post-it para anotar'],
    agua: ['Agua', 'Vasos del día'],
    frase: ['Frase', 'Una distinta cada día']
  };
  const GD_MULTI = ['nota', 'tareas'];
  const NOTE_COLORS = ['amarillo', 'rosa', 'celeste', 'verde'];
  const FRASES = ['Un tema a la vez.', 'Hecho es mejor que perfecto.', 'Cada pomodoro cuenta.', 'Lo difícil hoy es fácil mañana.', 'Constancia le gana a intensidad.', 'No hace falta tener ganas, hace falta empezar.', 'Paso chico, paso firme.', 'Entender antes que memorizar.', 'Descansar también es parte de estudiar.', 'Tu yo del examen te lo va a agradecer.', 'Hoy sembrás, mañana cosechás.', 'Veinticinco minutos y después vemos.'];
  let gadgets = (() => { try { return JSON.parse(localStorage.getItem('pf:gadgets')) || []; } catch { return []; } })();
  gadgets = gadgets.filter((g) => GD[g.t]);
  const saveGd = () => { try { localStorage.setItem('pf:gadgets', JSON.stringify(gadgets)); } catch {} };
  const gdLayer = $('#gadgets');
  const wd = (d) => d.toLocaleDateString('es-AR', { weekday: 'long' });
  const hhmm = (d) => d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const todayN = () => { const t0 = new Date(); t0.setHours(0, 0, 0, 0); return log.filter((x) => x.ts >= t0.getTime()).length; };
  function gdBody(g) {
    const d = new Date();
    switch (g.t) {
      case 'reloj': {
        const sec = d.getSeconds(), min = d.getMinutes() * 60 + sec, hr = (d.getHours() % 12) * 3600 + min;
        const ticks = Array.from({ length: 12 }, (_, i) => '<line class="gc-t' + (i % 3 ? '' : ' b') + '" x1="50" y1="' + (i % 3 ? 9 : 7) + '" x2="50" y2="' + (i % 3 ? 13 : 16) + '" transform="rotate(' + i * 30 + ' 50 50)"/>').join('');
        return '<svg class="gd-clock" viewBox="0 0 100 100"><circle class="gc-face" cx="50" cy="50" r="46"/>' + ticks
          + '<line class="gc-h" x1="50" y1="54" x2="50" y2="29" style="animation-delay:-' + hr + 's"/>'
          + '<line class="gc-m" x1="50" y1="56" x2="50" y2="15" style="animation-delay:-' + min + 's"/>'
          + '<line class="gc-s" x1="50" y1="60" x2="50" y2="12" style="animation-delay:-' + sec + 's"/><circle class="gc-c" cx="50" cy="50" r="2.8"/></svg>'
          + '<small class="gd-cap">' + hhmm(d) + ' · ' + wd(d) + '</small>';
      }
      case 'fecha': return '<div class="gf-top"><i></i><i></i><span>' + d.toLocaleDateString('es-AR', { month: 'long' }) + '</span></div><b class="gf-day">' + d.getDate() + '</b><small class="gf-wd">' + wd(d) + '</small>';
      case 'hoy': {
        const byDay = {}; log.forEach((x) => { byDay[dayKey(x.ts)] = 1; });
        const n = todayN(), st = streakOf(byDay).streak, target = settings.weekGoal ? Math.max(1, Math.ceil(settings.weekGoal / 7)) : 4;
        const C = 2 * Math.PI * 32, f = Math.min(1, n / target);
        return '<div class="gh-ring"><svg viewBox="0 0 80 80"><circle class="gh-bg" cx="40" cy="40" r="32"/><circle class="gh-fg" cx="40" cy="40" r="32" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - f)).toFixed(1) + '" transform="rotate(-90 40 40)"/></svg>'
          + '<span><b>' + n + '</b><small>de ' + target + '</small></span></div>'
          + '<div class="gh-side"><b class="gd-t">Hoy</b><span class="gh-st' + (st ? ' lit' : '') + '">🔥 ' + st + ' ' + (st === 1 ? 'día' : 'días') + '</span><small>' + (n >= target ? '¡Meta del día! 🎉' : 'Faltan ' + (target - n) + ' 🍅') + '</small></div>';
      }
      case 'semana': {
        const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - 6 + i); return { k: dayKey(x), l: 'DLMMJVS'[x.getDay()], n: 0, t: i === 6 }; });
        log.forEach((x) => { const dd = days.find((y) => y.k === dayKey(x.ts)); if (dd) dd.n++; });
        const max = Math.max(1, ...days.map((x) => x.n)), tot = days.reduce((acc, x) => acc + x.n, 0);
        return '<div class="gd-head"><b class="gd-t">Semana</b><small>' + tot + ' 🍅</small></div><div class="gs-bars">'
          + days.map((x) => '<span class="' + (x.t ? 't' : '') + '" title="' + x.n + '"><i style="height:' + Math.max(6, Math.round(x.n / max * 100)) + '%"></i><em>' + x.l + '</em></span>').join('') + '</div>';
      }
      case 'examen': {
        let best = null;
        subjects.forEach((sj) => { const ev = nextEval(sj); if (ev && daysUntil(ev.date) >= 0 && (!best || ev.date < best.ev.date)) best = { sj, ev }; });
        if (g.id.startsWith('pv-') && !best) best = { sj: { name: 'Química General' }, ev: { name: 'Parcial 2', date: '', final: false }, demo: 12 };
        if (!best) return '<b class="gd-t">Próximo examen</b><small class="ge-empty">Cargá la fecha en Materias y acá ves cuánto falta.</small>';
        const n = best.demo ?? daysUntil(best.ev.date), name = best.ev.final ? 'Final' : esc(best.ev.name);
        return '<b class="gd-t">' + name + '</b><div class="ge-row ' + (n <= 3 ? 'hot' : n <= 7 ? 'warm' : '') + '"><b class="ge-n">' + (n === 0 ? '¡Hoy!' : n) + '</b>' + (n ? '<small>' + (n === 1 ? 'día' : 'días') + '</small>' : '') + '</div><small class="ge-sub">' + esc(best.sj.name) + '</small>';
      }
      case 'tareas': {
        const it = g.items || [], done = it.filter((x) => x.d).length;
        return '<div class="gd-head"><b class="gd-t">Para hoy</b>' + (it.length ? '<small>' + done + '/' + it.length + '</small>' : '') + '</div><ul>'
          + it.map((x, i) => '<li class="' + (x.d ? 'done' : '') + '"><button class="gd-ck" data-gd-check="' + i + '" aria-label="Marcar">' + (x.d ? '✓' : '') + '</button><span>' + esc(x.s) + '</span><button class="gd-x" data-gd-rm="' + i + '" aria-label="Quitar">×</button></li>').join('') + '</ul>'
          + (it.length < 6 ? '<input data-gd-add maxlength="40" placeholder="+ Agregar tarea" aria-label="Nueva tarea">' : '');
      }
      case 'nota': return '<span class="gn-tape"></span><textarea data-gd-note maxlength="220" placeholder="Escribí algo…" aria-label="Nota">' + esc(g.text || '') + '</textarea><button class="gn-color" data-gd-color aria-label="Cambiar color de la nota"></button>';
      case 'agua': {
        const n = g.day === dayKey(Date.now()) ? (g.n || 0) : 0, y = (74 - 66 * n / 8).toFixed(1);
        return '<button class="gw-glass" data-gd-water aria-label="Sumar un vaso"><svg viewBox="0 0 60 80"><defs><clipPath id="gwc-' + g.id + '"><path d="M9 6 H51 L45.5 74 H14.5 Z"/></clipPath></defs>'
          + '<g clip-path="url(#gwc-' + g.id + ')"><rect class="gw-water" x="0" y="' + y + '" width="60" height="80"/><path class="gw-wave" d="M-30 ' + y + ' q7.5 -3.5 15 0 t15 0 t15 0 t15 0 t15 0 t15 0 v5 h-90z"/></g>'
          + '<path class="gw-glass-o" d="M9 6 H51 L45.5 74 H14.5 Z"/><path class="gw-shine" d="M15 12 L18.5 66"/></svg></button>'
          + '<div class="gw-side"><b class="gd-t">Agua</b><b class="gd-big">' + n + '<small>/8</small></b><small>' + (n >= 8 ? '¡Bien hidratado!' : 'Tocá el vaso') + '</small>' + (n ? '<button class="gd-mini" data-gd-water-minus aria-label="Restar un vaso">−1</button>' : '') + '</div>';
      }
      case 'frase': {
        const i = (Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) + (g.qi || 0)) % FRASES.length;
        return '<span class="gq-mark">“</span><p class="gd-q">' + FRASES[i] + '</p><button class="gd-mini gq-next" data-gd-next aria-label="Otra frase">↻</button>';
      }
    }
    return '';
  }
  const gdCls = (g) => 'gd gd-' + g.t + (g.t === 'nota' ? ' c-' + (g.c || 'amarillo') : '');
  function clampGd() {
    if (!gdLayer) return;
    const W = gdLayer.clientWidth, H = gdLayer.clientHeight;
    gdLayer.querySelectorAll('.gd').forEach((n) => {
      if (n.offsetLeft + n.offsetWidth > W - 4) n.style.left = Math.max(4, W - n.offsetWidth - 4) + 'px';
      if (n.offsetTop + n.offsetHeight > H - 4) n.style.top = Math.max(4, H - n.offsetHeight - 4) + 'px';
    });
  }
  function renderGadgets() {
    if (!gdLayer) return;
    gdLayer.innerHTML = gadgets.map((g) => '<div class="' + gdCls(g) + '" data-gid="' + g.id + '" style="left:' + g.x + '%;top:' + g.y + '%"><button class="gd-del" data-gd-del aria-label="Quitar ' + GD[g.t][0] + '">×</button><div class="gd-in">' + gdBody(g) + '</div></div>').join('');
    requestAnimationFrame(clampGd);
  }
  const refreshGd = (g) => { const n = gdLayer?.querySelector('[data-gid="' + g.id + '"]'); if (n) { n.className = gdCls(g); n.querySelector('.gd-in').innerHTML = gdBody(g); } };
  function tickGadgets() {
    gadgets.forEach((g) => { if (['reloj', 'fecha', 'hoy', 'semana', 'examen', 'frase', 'agua'].includes(g.t)) refreshGd(g); });
  }
  setInterval(tickGadgets, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tickGadgets(); });
  function addGadget(t) {
    const spots = [[3, 2], [68, 2], [3, 80], [68, 80], [3, 40], [68, 40], [36, 2], [36, 88]];
    const free = spots.find(([x, y]) => !gadgets.some((g) => Math.abs(g.x - x) < 12 && Math.abs(g.y - y) < 12)) || [10 + Math.random() * 50, 10 + Math.random() * 50];
    const g = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t, x: free[0], y: free[1] };
    if (t === 'tareas') g.items = [];
    if (t === 'nota') g.c = NOTE_COLORS[gadgets.filter((x) => x.t === 'nota').length % NOTE_COLORS.length];
    gadgets.push(g); saveGd(); renderGadgets();
    return g;
  }
  // Galería para elegir: cada tarjeta muestra el gadget de verdad
  const gdSample = (t) => ({ id: 'pv-' + t, t, items: [{ s: 'Repasar el parcial', d: true }, { s: 'Resumen tema 3', d: false }], text: 'Llevar la calculadora 🧮', n: 5, day: dayKey(Date.now()), c: 'amarillo' });
  function galleryHtml(row) {
    return '<div class="gdg' + (row ? ' row' : '') + '">' + Object.entries(GD).map(([t, [n, desc]]) => {
      const c = gadgets.filter((g) => g.t === t).length, multi = GD_MULTI.includes(t);
      const state = c ? (multi ? 'En pantalla: ' + c + ' · tocá para sumar otra' : '✓ En pantalla · tocá para sacarlo') : desc;
      return '<div class="gdg-card' + (c ? ' on' : '') + '" role="button" tabindex="0" data-gd-pick="' + t + '" aria-pressed="' + !!c + '" aria-label="' + n + ': ' + state + '">'
        + '<div class="gdg-pv" inert><div class="' + gdCls(gdSample(t)) + '"><div class="gd-in">' + gdBody(gdSample(t)) + '</div></div></div>'
        + '<b>' + n + (c ? '<i class="gdg-ok">' + (multi ? c : '✓') + '</i>' : '') + '</b><small>' + state + '</small></div>';
    }).join('') + '</div>';
  }
  function pickGadget(t) {
    if (gadgets.some((g) => g.t === t) && !GD_MULTI.includes(t)) { gadgets = gadgets.filter((g) => g.t !== t); saveGd(); renderGadgets(); toast(GD[t][0] + ': lo sacaste de la pantalla'); }
    else { addGadget(t); if (gdBar.hidden) toast(GD[t][0] + ' en pantalla ✨ Usá «Acomodar» para moverlo'); }
    renderWorkspace(); if (!gdBar.hidden) renderGdBar(true);
  }
  const gdOf = (n) => gadgets.find((g) => g.id === n.closest('[data-gid]')?.dataset.gid);
  gdLayer?.addEventListener('click', (e) => {
    const box = e.target.closest('.gd'); if (!box) return;
    const g = gdOf(box); if (!g) return;
    if (e.target.closest('[data-gd-del]')) { gadgets = gadgets.filter((x) => x !== g); saveGd(); renderGadgets(); renderWorkspace(); if (!gdBar.hidden) renderGdBar(!!gdBar.querySelector('.gdg')); return; }
    if (document.body.classList.contains('gd-edit')) return;
    const ck = e.target.closest('[data-gd-check]'); if (ck) { const it = g.items[+ck.dataset.gdCheck]; it.d = !it.d; saveGd(); refreshGd(g); return; }
    const rm = e.target.closest('[data-gd-rm]'); if (rm) { g.items.splice(+rm.dataset.gdRm, 1); saveGd(); refreshGd(g); return; }
    if (e.target.closest('[data-gd-color]')) { g.c = NOTE_COLORS[(NOTE_COLORS.indexOf(g.c || 'amarillo') + 1) % NOTE_COLORS.length]; saveGd(); box.className = gdCls(g); return; }
    if (e.target.closest('[data-gd-next]')) { g.qi = (g.qi || 0) + 1; saveGd(); refreshGd(g); return; }
    const today = dayKey(Date.now());
    if (e.target.closest('[data-gd-water-minus]')) { g.n = g.day === today ? Math.max(0, (g.n || 0) - 1) : 0; g.day = today; saveGd(); refreshGd(g); return; }
    if (e.target.closest('[data-gd-water]')) {
      g.n = g.day === today ? Math.min(8, (g.n || 0) + 1) : 1; g.day = today; saveGd(); refreshGd(g);
      if (g.n === 8) toast('💧 ¡8 vasos! Bien hidratado.');
    }
  });
  gdLayer?.addEventListener('keydown', (e) => {
    const inp = e.target.closest('[data-gd-add]'); if (!inp || e.key !== 'Enter') return;
    const g = gdOf(inp), v = inp.value.trim(); if (!g || !v) return;
    g.items = g.items || []; g.items.push({ s: v.slice(0, 40), d: false }); saveGd();
    refreshGd(g); gdLayer.querySelector('[data-gid="' + g.id + '"] [data-gd-add]')?.focus();
  });
  gdLayer?.addEventListener('input', (e) => { const t = e.target.closest('[data-gd-note]'); if (t) { const g = gdOf(t); if (g) { g.text = t.value.slice(0, 220); saveGd(); } } });
  // Arrastrar (solo en modo acomodar)
  let drag = null;
  gdLayer?.addEventListener('pointerdown', (e) => {
    if (!document.body.classList.contains('gd-edit') || e.target.closest('[data-gd-del]')) return;
    const box = e.target.closest('.gd'); if (!box) return;
    e.preventDefault();
    drag = { box, id: box.dataset.gid, dx: e.clientX - box.offsetLeft, dy: e.clientY - box.offsetTop };
    box.classList.add('drag'); box.setPointerCapture?.(e.pointerId);
  });
  gdLayer?.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const W = gdLayer.clientWidth, H = gdLayer.clientHeight, bx = drag.box;
    bx.style.left = Math.max(0, Math.min(W - bx.offsetWidth, e.clientX - drag.dx)) + 'px';
    bx.style.top = Math.max(0, Math.min(H - bx.offsetHeight, e.clientY - drag.dy)) + 'px';
  });
  const endDrag = () => {
    if (!drag) return;
    const g = gadgets.find((x) => x.id === drag.id), bx = drag.box;
    if (g) { g.x = +(bx.offsetLeft / gdLayer.clientWidth * 100).toFixed(2); g.y = +(bx.offsetTop / gdLayer.clientHeight * 100).toFixed(2); saveGd(); }
    bx.classList.remove('drag'); drag = null;
  };
  gdLayer?.addEventListener('pointerup', endDrag);
  gdLayer?.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => { renderGadgets(); });

  // Modo acomodar: barra arriba con la galería, "Agregar" y "Listo"
  const gdBar = document.createElement('div');
  gdBar.className = 'gd-bar'; gdBar.hidden = true;
  document.body.appendChild(gdBar);
  function renderGdBar(menu) {
    gdBar.innerHTML = '<div class="gd-bar-row"><span>' + (menu ? 'Elegí qué gadgets querés' : 'Arrastrá los gadgets donde quieras') + '</span><button class="ghost sm" data-gdb-add>' + (menu ? 'Cerrar' : '+ Gadgets') + '</button><button class="add sm" data-gdb-done>Listo</button></div>'
      + (menu ? galleryHtml(true) : '');
  }
  function setGdEdit(on) {
    document.body.classList.toggle('gd-edit', on);
    gdBar.hidden = !on; if (on) renderGdBar(!gadgets.length);
    if (on) { window.__focoOpts?.(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }
  gdBar.addEventListener('click', (e) => {
    if (e.target.closest('[data-gdb-done]')) { setGdEdit(false); return; }
    if (e.target.closest('[data-gdb-add]')) { renderGdBar(!gdBar.querySelector('.gdg')); return; }
    const t = e.target.closest('[data-gd-pick]'); if (t) pickGadget(t.dataset.gdPick);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('gd-edit')) setGdEdit(false);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-gd-pick]')) { e.preventDefault(); e.target.click(); }
  });

  // Opciones › Temas: galería de gadgets y qué se ve
  function renderWorkspace() {
    const box = $('#mine-ws'); if (!box) return;
    box.innerHTML = '<h3>Gadgets</h3><p class="hint">Elegí los que quieras tener en tu escritorio. Tocá uno para ponerlo o sacarlo, y después acomodalos arrastrando.</p>'
      + galleryHtml(false)
      + '<div class="ws-acts"><button class="add sm" data-ws-edit>✋ Acomodar en pantalla</button>' + (gadgets.length ? '<button class="link" data-ws-clear>Quitar todos</button>' : '') + '</div>'
      + '<h3>Qué se ve en pantalla</h3><p class="hint">Elegí qué querés tener a la vista en la pantalla normal y en el modo zen.</p>'
      + '<div class="show-grid" role="group" aria-label="Qué se ve en pantalla"><span></span><b>Normal</b><b>Zen</b>'
      + SHOW_ITEMS.map(([k, n]) => '<span>' + n + '</span>' + ['n', 'z'].map((m) => '<button class="sw' + (showOf(m, k) ? ' on' : '') + '" data-show="' + m + ':' + k + '" role="switch" aria-checked="' + showOf(m, k) + '" aria-label="' + n + ' en modo ' + (m === 'n' ? 'normal' : 'zen') + '"><i></i></button>').join('')).join('')
      + '</div>';
  }
  $('#mine-ws')?.addEventListener('click', (e) => {
    const p = e.target.closest('[data-gd-pick]'); if (p) { pickGadget(p.dataset.gdPick); return; }
    if (e.target.closest('[data-ws-edit]')) { setGdEdit(true); return; }
    if (e.target.closest('[data-ws-clear]')) { gadgets = []; saveGd(); renderGadgets(); renderWorkspace(); return; }
    const sw = e.target.closest('[data-show]');
    if (sw) {
      const [m, k] = sw.dataset.show.split(':');
      settings.show = settings.show || {}; settings.show[m] = { ...(settings.show[m] || {}), [k]: showOf(m, k) ? 0 : 1 };
      store.set('settings', settings); applyShow(); renderWorkspace();
    }
  });
  applyShow(); renderNixie(); renderMeter(); renderGadgets(); renderWorkspace();
  fillForm(); renderPresets(); renderSkins(); renderSounds(); renderNotes(); renderSubjects(); renderStats(); render();
  if (saved.endAt) {
    if (saved.endAt > Date.now()) { remaining = saved.endAt - Date.now(); start(); }
    else { remaining = 0; finish(saved.endAt, true); }
  }
}
