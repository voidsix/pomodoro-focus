// Arte animado de los estilos visuales: una ilustración alrededor del reloj (#dial-deco) y un fondo (#style-art2).
// Se actualiza solo cuando cambia data-style en <html>. Todo es SVG con los colores del tema (var(--a1), var(--a2), var(--accent)).

const NS = 'http://www.w3.org/2000/svg';
const R = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
// Números "aleatorios" fijos (siempre el mismo dibujo)
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ---------- Alrededor del reloj (viewBox centrado: el anillo del reloj mide ~r 80) ----------
const ellipse = (rx, ry) => `M${-rx},0 a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0`;

function decoQuantum() {
  const orbits = [0, 60, 120].map((rot, i) => `
    <g transform="rotate(${rot})">
      <path class="dq-orbit" d="${ellipse(122, 36)}"/>
      <circle class="dq-e" r="4.2"><animateMotion dur="${6 + i * 2.5}s" repeatCount="indefinite" path="${ellipse(122, 36)}" ${i % 2 ? 'keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ''}/></circle>
    </g>`).join('');
  return `<g class="dq">${orbits}</g>`;
}
function decoFisica() {
  let lines = '';
  for (const h of [70, 130, 180, 230]) {
    lines += `<path class="df-line" d="M-128,0 C-70,${-h} 70,${-h} 128,0"/><path class="df-line" d="M-128,0 C-70,${h} 70,${h} 128,0"/>`;
  }
  const arrows = [-1, 1].map((s) => [98, 135].map((y) => `<path class="df-arrow" d="M-4,${s * y - 4} L4,${s * y} L-4,${s * y + 4}"/>`).join('')).join('');
  return `<g class="df">${lines}${arrows}
    <circle class="df-pole" cx="-128" cy="0" r="9"/><text class="df-t" x="-128" y="3.5">N</text>
    <circle class="df-pole s" cx="128" cy="0" r="9"/><text class="df-t" x="128" y="3.5">S</text></g>`;
}
function decoMate() {
  let ticks = '';
  for (let v = -120; v <= 120; v += 20) if (v) ticks += `<path class="dm-tick" d="M${v},-3 V3 M-3,${v} H3"/>`;
  let curve = 'M-128,' + R(-34 * Math.sin(-128 / 22));
  for (let x = -124; x <= 128; x += 4) curve += ` L${x},${R(-34 * Math.sin(x / 22))}`;
  return `<g class="dm"><path class="dm-axis" d="M-130,0 H130 M0,130 V-130 M126,-4 L130,0 L126,4 M-4,-126 L0,-130 L4,-126"/>${ticks}
    <path class="dm-curve" d="${curve}"/><text class="dm-t" x="124" y="-8">x</text><text class="dm-t" x="10" y="-122">y</text>
    <text class="dm-f" x="-122" y="-104">f(x) = sen x</text></g>`;
}
function helix(cx, phase) {
  let a = '', b = '', rungs = '';
  for (let y = -132; y <= 132; y += 3) {
    const dx = 15 * Math.sin(y / 13 + phase);
    a += `${y === -132 ? 'M' : 'L'}${R(cx + dx)},${y} `; b += `${y === -132 ? 'M' : 'L'}${R(cx - dx)},${y} `;
  }
  for (let y = -128; y <= 128; y += 10) { const dx = 15 * Math.sin(y / 13 + phase); rungs += `M${R(cx + dx)},${y} L${R(cx - dx)},${y} `; }
  return `<path class="db-rung" d="${rungs}"/><path class="db-s" d="${a}"/><path class="db-s b" d="${b}"/>`;
}
const decoBio = () => `<g class="db"><g class="db-l">${helix(-116, 0)}</g><g class="db-r">${helix(116, 1.6)}</g></g>`;
function hexRing(x, y, r, rot) {
  const pts = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + rot; return `${R(x + r * Math.cos(a))},${R(y + r * Math.sin(a))}`; });
  return `<polygon class="dc-hex" points="${pts.join(' ')}"/><circle class="dc-in" cx="${x}" cy="${y}" r="${R(r * 0.55)}"/>`;
}
function decoQuimica() {
  const rings = [[-112, -70, 0.2], [112, 64, 0.5], [-96, 96, 0.9], [100, -92, 1.3]].map(([x, y, rot]) => hexRing(x, y, 17, rot)).join('');
  const bonds = `<path class="dc-bond" d="M-95,-62 L-70,-40 M95,56 L70,38 M-80,86 L-60,66 M84,-84 L62,-62"/>`;
  const atoms = [[-66, -37], [66, 35], [-57, 63], [59, -59]].map(([x, y]) => `<circle class="dc-atom" cx="${x}" cy="${y}" r="3.4"/>`).join('');
  return `<g class="dc">${rings}${bonds}${atoms}</g>`;
}
const decoEspacio = () => `<g class="de"><g transform="rotate(-16)"><path class="de-ring" d="${ellipse(126, 24)}"/><path class="de-ring b" d="${ellipse(112, 20)}"/>
  <circle class="de-moon" r="6"><animateMotion dur="14s" repeatCount="indefinite" path="${ellipse(126, 24)}"/></circle></g></g>`;
function decoLluvia() {
  seed = 11;
  return `<g class="dl">${Array.from({ length: 16 }, () => { const a = rnd() * Math.PI * 2, d = 84 + rnd() * 40, r = 2 + rnd() * 3.5;
    return `<g class="dl-drop" transform="translate(${R(Math.cos(a) * d)},${R(Math.sin(a) * d)})"><circle r="${R(r)}"/><circle class="hi" cx="${R(-r / 3)}" cy="${R(-r / 3)}" r="${R(r / 3)}"/></g>`; }).join('')}</g>`;
}
function decoMedieval() {
  const nums = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const t = nums.map((n, i) => { const a = (Math.PI * 2 * i) / 12 - Math.PI / 2; return `<text class="dmv-n" x="${R(Math.cos(a) * 104)}" y="${R(Math.sin(a) * 104 + 3.5)}">${n}</text>`; }).join('');
  const dots = Array.from({ length: 48 }, (_, i) => { const a = (Math.PI * 2 * i) / 48; return `<circle class="dmv-d" cx="${R(Math.cos(a) * 118)}" cy="${R(Math.sin(a) * 118)}" r="${i % 4 ? 0.8 : 1.6}"/>`; }).join('');
  return `<g class="dmv"><circle class="dmv-c" r="92"/><circle class="dmv-c" r="114"/>${dots}${t}</g>`;
}
const decoProg = () => `<g class="dp"><text class="dp-b" x="-122" y="20">{</text><text class="dp-b" x="122" y="20">}</text>
  <text class="dp-c" x="-104" y="-98">// foco</text><text class="dp-c" x="60" y="112">return true;</text></g>`;

const DECO = { quantum: decoQuantum, fisica: decoFisica, matematica: decoMate, biologia: decoBio, quimica: decoQuimica, espacio: decoEspacio, lluvia: decoLluvia, medieval: decoMedieval, programacion: decoProg };

// ---------- Fondo de pantalla (viewBox 400×800, se recorta para llenar) ----------
function bgStars(n, cls = 'bs') {
  seed = 3;
  return Array.from({ length: n }, (_, i) => `<circle class="${cls}${i % 5 ? '' : ' tw'}" cx="${R(rnd() * 400)}" cy="${R(rnd() * 800)}" r="${R(0.6 + rnd() * 1.4)}" style="animation-delay:${R(rnd() * 4)}s"/>`).join('');
}
// Ambientes con foto: partículas animadas que le dan vida a la escena
function particles(n, cls, s0) {
  seed = s0;
  return Array.from({ length: n }, () => `<circle class="${cls}" cx="${R(rnd() * 400)}" cy="${R(rnd() * 800)}" r="${R(0.8 + rnd() * 2.2)}" style="animation-delay:${R(-rnd() * 12)}s;animation-duration:${R(8 + rnd() * 10)}s"/>`).join('');
}
const BG = {
  bosque: () => `<defs><linearGradient id="ray" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs>
    <g class="fo-rays"><polygon points="60,-20 130,-20 330,800 190,800" fill="url(#ray)"/><polygon points="170,-20 210,-20 380,800 300,800" fill="url(#ray)"/><polygon points="-40,-20 10,-20 150,800 60,800" fill="url(#ray)"/></g>
    <g class="fo-mist"><ellipse cx="120" cy="690" rx="260" ry="70"/><ellipse cx="330" cy="740" rx="230" ry="60"/></g>
    ${particles(26, 'fo-fly', 21)}`,
  biblioteca: () => `<defs><radialGradient id="lamp" cx=".22" cy=".12" r=".7"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".42"/><stop offset=".5" stop-color="#ff9d4a" stop-opacity=".1"/><stop offset="1" stop-color="#ff9d4a" stop-opacity="0"/></radialGradient></defs>
    <rect class="bi-lamp" width="400" height="800" fill="url(#lamp)"/>
    ${particles(46, 'bi-dust', 33)}`,
  quantum: () => `${bgStars(70)}<g class="bq" transform="translate(200 330)">${[0, 60, 120].map((r) => `<path transform="rotate(${r})" d="${ellipse(200, 66)}"/>`).join('')}</g>`,
  fisica: () => {
    let s = '';
    for (let x = 20; x < 400; x += 40) for (let y = 20; y < 800; y += 40) {
      const a = Math.atan2(y - 330, x - 200) + Math.PI / 2;
      s += `<path class="bf" d="M${R(x - 7 * Math.cos(a))},${R(y - 7 * Math.sin(a))} L${R(x + 7 * Math.cos(a))},${R(y + 7 * Math.sin(a))}" transform="rotate(0)"/><circle class="bf-h" cx="${R(x + 7 * Math.cos(a))}" cy="${R(y + 7 * Math.sin(a))}" r="1.6"/>`;
    }
    return s;
  },
  matematica: () => { let s = ''; for (let x = 0; x <= 400; x += 20) s += `<path class="bm${x % 100 ? '' : ' mj'}" d="M${x},0 V800"/>`; for (let y = 0; y <= 800; y += 20) s += `<path class="bm${y % 100 ? '' : ' mj'}" d="M0,${y} H400"/>`; return s; },
  biologia: () => { seed = 5; return Array.from({ length: 14 }, () => { const x = R(rnd() * 400), y = R(rnd() * 800), r = R(14 + rnd() * 26); return `<circle class="bb" cx="${x}" cy="${y}" r="${r}"/><circle class="bb-n" cx="${R(x + r * 0.2)}" cy="${R(y - r * 0.15)}" r="${R(r * 0.32)}"/>`; }).join(''); },
  quimica: () => { let s = ''; const r = 24, w = r * Math.sqrt(3); for (let row = 0, y = 0; y < 840; row++, y += r * 1.5) for (let x = row % 2 ? w / 2 : 0; x < 440; x += w) s += `<polygon class="bc" points="${Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return `${R(x + r * Math.cos(a))},${R(y + r * Math.sin(a))}`; }).join(' ')}"/>`; return s; },
  espacio: () => `${bgStars(140)}<circle class="be-planet" cx="330" cy="120" r="34"/><path class="be-pr" d="M286,128 Q330,108 374,112"/>`,
  lluvia: () => { seed = 9; return Array.from({ length: 70 }, () => `<path class="br" d="M${R(rnd() * 420)},${R(rnd() * 800)} l-6,22" style="animation-duration:${R(0.7 + rnd() * 0.8)}s;animation-delay:${R(-rnd() * 2)}s"/>`).join(''); }
};


// ---------- Movimiento sobre las fotos (capa #style-motion) ----------
const rr = (a, b) => R(a + rnd() * (b - a));
const MOTION = {
  espacio: () => { seed = 41; let s = '<g class="mo-drift">';
    for (let i = 0; i < 110; i++) s += `<circle class="mo-star${i % 4 ? '' : ' tw'}" cx="${rr(0, 400)}" cy="${rr(0, 800)}" r="${rr(.5, 1.6)}" style="animation-delay:${rr(-5, 0)}s"/>`;
    s += '</g>';
    for (let i = 0; i < 3; i++) s += `<path class="mo-shoot" d="M${rr(40, 360)},${rr(40, 300)} l-90,45" style="animation-delay:${i * 4 + rr(0, 2)}s"/>`;
    return s; },
  lluvia: () => { seed = 43; let s = '';
    for (let i = 0; i < 90; i++) s += `<path class="mo-rain" d="M${rr(-20, 420)},${rr(-40, 800)} l-5,24" style="animation-duration:${rr(.6, 1.2)}s;animation-delay:${rr(-2, 0)}s"/>`;
    for (let i = 0; i < 16; i++) { const x = rr(10, 390), r0 = rr(2.5, 6); s += `<g class="mo-slide" style="animation-duration:${rr(7, 16)}s;animation-delay:${rr(-16, 0)}s"><path class="mo-trail" d="M${x},${-40} V${-4}"/><circle class="mo-drop" cx="${x}" cy="0" r="${r0}"/><circle class="mo-drop-hi" cx="${R(x - r0 / 3)}" cy="${R(-r0 / 3)}" r="${R(r0 / 3)}"/></g>`; }
    return s; },
  fisica: () => `<defs><radialGradient id="au1"><stop offset="0" stop-color="#6dffb0" stop-opacity=".55"/><stop offset="1" stop-color="#6dffb0" stop-opacity="0"/></radialGradient>
      <radialGradient id="au2"><stop offset="0" stop-color="#b67dff" stop-opacity=".5"/><stop offset="1" stop-color="#b67dff" stop-opacity="0"/></radialGradient></defs>
    <ellipse class="mo-au a" cx="120" cy="260" rx="260" ry="90" fill="url(#au1)"/><ellipse class="mo-au b" cx="300" cy="200" rx="240" ry="80" fill="url(#au2)"/><ellipse class="mo-au c" cx="200" cy="360" rx="300" ry="70" fill="url(#au1)"/>`,
  quimica: () => { seed = 47; let s = '';
    for (let i = 0; i < 36; i++) s += `<circle class="mo-bub" cx="${rr(0, 400)}" cy="${rr(820, 900)}" r="${rr(2, 9)}" style="animation-duration:${rr(9, 20)}s;animation-delay:${rr(-20, 0)}s"/>`;
    return s; },
  quantum: () => { let s = '<g class="mo-beams" transform="translate(200 330)">';
    const cols = ['#6ee7ff', '#c86bff', '#ffd36b', '#6dffb0', '#ff7ab8', '#7aa0ff'];
    cols.forEach((c, i) => { s += `<polygon class="mo-beam" points="0,0 -6,-520 6,-520" fill="${c}" transform="rotate(${i * 60})" style="animation-delay:${i * .7}s"/>`; });
    return s + '</g>'; },
  programacion: () => { seed = 53; let s = ''; const g = '01{}<>/=;()[]λ#$*+'.split('');
    for (let c = 0; c < 22; c++) { const x = R(c * 19 + rr(0, 6)); let col = '';
      for (let k = 0; k < 14; k++) col += `<tspan x="${x}" dy="20">${g[Math.floor(rnd() * g.length)]}</tspan>`;
      s += `<text class="mo-code" y="${rr(-300, 0)}" style="animation-duration:${rr(8, 18)}s;animation-delay:${rr(-18, 0)}s">${col}</text>`; }
    return s; },
  matematica: () => { seed = 59; const f = ['∫ f(x) dx', 'π', '∑', '√2', 'e^{iπ}+1=0', 'dy/dx', '∞', 'lim', 'a²+b²=c²', 'Δx', 'θ', 'f′(x)', 'log x', '∂/∂x'];
    return f.map((t) => `<text class="mo-chalk" x="${rr(10, 360)}" y="${rr(80, 800)}" style="font-size:${rr(12, 26)}px;animation-duration:${rr(18, 34)}s;animation-delay:${rr(-34, 0)}s">${t}</text>`).join(''); },
  biologia: () => { seed = 61; let s = '';
    for (let i = 0; i < 22; i++) { const x = rr(0, 400), y = rr(0, 800), rad = rr(6, 22);
      s += `<g class="mo-cell" style="animation-duration:${rr(14, 28)}s;animation-delay:${rr(-28, 0)}s"><circle class="mo-cell-m" cx="${x}" cy="${y}" r="${rad}"/><circle class="mo-cell-n" cx="${R(x + rad * .2)}" cy="${R(y - rad * .15)}" r="${R(rad * .35)}"/></g>`; }
    return s; },
  medieval: () => { seed = 67; let s = `<defs><radialGradient id="cdl"><stop offset="0" stop-color="#ffc56b" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
      <circle class="mo-candle" cx="70" cy="690" r="150" fill="url(#cdl)"/><circle class="mo-candle b" cx="340" cy="720" r="130" fill="url(#cdl)"/>`;
    for (let i = 0; i < 40; i++) s += `<circle class="mo-dust" cx="${rr(0, 400)}" cy="${rr(300, 800)}" r="${rr(.7, 1.8)}" style="animation-duration:${rr(10, 18)}s;animation-delay:${rr(-18, 0)}s"/>`;
    return s; }
};

function traces() {
  seed = 71; const out = [];
  for (let i = 0; i < 18; i++) {
    let x = R(rnd() * 400), y = R(rnd() * 800); let d = `M${x},${y}`;
    for (let k = 0; k < 4; k++) {
      if (k % 2) x = R(Math.max(0, Math.min(400, x + (rnd() - 0.5) * 220))); else y = R(Math.max(0, Math.min(800, y + (rnd() - 0.5) * 300)));
      d += ` L${x},${y}`;
    }
    out.push([d, x, y]);
  }
  return out;
}
BG.tubos = () => traces().map(([d, x, y]) => `<path class="bt" d="${d}"/><circle class="bt-pad" cx="${x}" cy="${y}" r="3.2"/>`).join('');
MOTION.tubos = () => {
  let s = '<defs><radialGradient id="bk"><stop offset="0" stop-color="#ffab5c" stop-opacity=".55"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient></defs>';
  s += traces().map(([d], i) => `<path class="mo-pulse" d="${d}" style="animation-delay:${R(-i * 1.3)}s;animation-duration:${R(6 + (i % 5))}s"/>`).join('');
  seed = 73;
  for (let i = 0; i < 16; i++) s += `<circle class="mo-bokeh" cx="${R(rnd() * 400)}" cy="${R(rnd() * 800)}" r="${R(12 + rnd() * 34)}" style="animation-delay:${R(-rnd() * 6)}s;animation-duration:${R(4 + rnd() * 5)}s"/>`;
  return s;
};
function build(tag, cls, viewBox, inner) {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('class', cls); el.setAttribute('viewBox', viewBox); el.setAttribute('aria-hidden', 'true');
  if (tag === 'bg') el.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  el.innerHTML = inner;
  return el;
}
let current = null;
function render() {
  const id = document.documentElement.dataset.style || 'clasico';
  if (id === current) return; current = id;
  const dial = document.querySelector('.dial');
  let deco = document.getElementById('dial-deco');
  if (dial && !deco) { deco = document.createElement('div'); deco.id = 'dial-deco'; deco.className = 'dial-deco'; dial.prepend(deco); }
  let bg = document.getElementById('style-art2');
  if (!bg) { bg = document.createElement('div'); bg.id = 'style-art2'; bg.className = 'style-art2'; document.body.prepend(bg); }
  deco && (deco.innerHTML = '');
  bg.innerHTML = '';
  if (DECO[id] && deco) deco.appendChild(build('deco', 'deco-svg', '-140 -140 280 280', DECO[id]()));
  if (BG[id]) bg.appendChild(build('bg', 'bg-svg', '0 0 400 800', BG[id]()));
  let mo = document.getElementById('style-motion');
  if (!mo) { mo = document.createElement('div'); mo.id = 'style-motion'; mo.className = 'style-motion'; mo.setAttribute('aria-hidden', 'true'); document.body.prepend(mo); }
  mo.innerHTML = '';
  if (MOTION[id]) mo.appendChild(build('bg', 'bg-svg', '0 0 400 800', MOTION[id]()));
}
new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-style'] });
render();
