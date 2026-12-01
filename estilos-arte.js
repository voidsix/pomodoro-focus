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
}
new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-style'] });
render();
