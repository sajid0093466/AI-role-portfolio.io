// A web view of the interface. Every value here comes from the small simulation below, never from a recording.
const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- The simulated session: one person, 36 seconds ---------- */
const LENGTH = 36, WIDE = 3.6, DEEP = 3.0, HOME = [1.55, 1.75];
const PARTS = [[0, 'Walking'], [14, 'Standing'], [19, 'Sitting'], [26, 'Standing'], [29, 'Falling']];
const partAt = t => PARTS.reduce((k, p, i) => (t >= p[0] ? i : k), 0);

function place(t) {
  const u = t >= 14 ? 1 : t / 14, k = u + Math.sin(TAU * u) * -0.02;
  return [HOME[0] + 1.3 * Math.sin(TAU * 2 * k), HOME[1] + 0.9 * Math.sin(TAU * k)];
}
// Body points: [sideways, height] in metres, seen from the camera.
const STAND = { head: [0, 1.6], neck: [0, 1.38], hip: [0, 0.9], k1: [-0.05, 0.47], f1: [-0.09, 0], k2: [0.05, 0.47], f2: [0.09, 0], h1: [-0.2, 0.82], h2: [0.2, 0.82] };
const SIT = { head: [-0.3, 1.22], neck: [-0.33, 1.0], hip: [-0.36, 0.5], k1: [0.04, 0.5], f1: [0.0, 0], k2: [0.1, 0.48], f2: [0.1, 0], h1: [0.0, 0.58], h2: [0.04, 0.56] };
const LIE = { head: [1.5, 0.12], neck: [1.28, 0.11], hip: [0.8, 0.12], k1: [0.4, 0.16], f1: [0, 0.05], k2: [0.42, 0.08], f2: [0.04, 0.04], h1: [1.0, 0.05], h2: [1.62, 0.05] };

function person(t) {
  const [x, y] = place(t), [bx, by] = place(Math.max(0, t - 0.05)), vx = (x - bx) * 20, vy = (y - by) * 20;
  const speed = t < 14 && t > 0.05 ? Math.hypot(vx, vy) : 0;
  const sit = ease(t, 19, 20) * (1 - ease(t, 26, 27)), lie = ease(t, 29.4, 30.2), swing = Math.sin(t * 6.2) * clamp(speed * 1.6), body = {};
  const side = clamp(Math.abs(vx) + 0.25) * (vx < 0 ? -1 : 1);
  for (const k in STAND) {
    let p = STAND[k];
    if (speed) {
      const m = { f1: 0.3, k1: 0.15, f2: -0.3, k2: -0.15, h1: -0.24, h2: 0.24 }[k];
      if (m) p = [p[0] * (1 - Math.abs(swing) * 0.5) + m * swing * side, p[1] + (k[0] == 'f' ? Math.max(0, -m * Math.cos(t * 6.2)) * 0.25 : 0)];
    }
    body[k] = [0, 1].map(i => mix(mix(p[i], SIT[k][i], sit), LIE[k][i], lie));
  }
  const move = speed + 1.2 * (pulse(t, 19.5) + pulse(t, 26.5)) + 3 * pulse(t, 29.9);
  return { x, y, body, sit, lie, move, step: Math.sin(t * 6.2), vx, vy, speed };
}
const pulse = (t, at) => Math.exp(-(((t - at) / 0.45) ** 2));

function presses(p) {        // where the body presses on the floor: x, y, weight, size
  const w = 1 - p.lie, n = p.speed || 1, dx = p.speed ? p.vx / n * 0.22 * p.step : 0.1, dy = p.speed ? p.vy / n * 0.22 * p.step : 0;
  const left = p.speed ? 0.5 + 0.5 * p.step : 0.5, seat = p.sit * 0.55, list = [];
  if (w > 0.02) {
    list.push([p.x + dx, p.y + dy, w * left * (1 - seat) * 1.5, 0.13], [p.x - dx, p.y - dy, w * (1 - left) * (1 - seat) * 1.5, 0.13]);
    if (seat > 0.02) for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) list.push([p.x - 0.36 + a, p.y + b, w * seat * 0.8, 0.08]);
  }
  if (p.lie > 0.02) for (const [k, m] of [['head', 0.6], ['neck', 0.9], ['hip', 1], ['k1', 0.5], ['f1', 0.4], ['h1', 0.35]]) list.push([p.x + p.body[k][0], p.y, p.lie * m, 0.17]);
  return list;
}
function floorAt(t, before) {      // 30 x 25 pads
  const list = presses(person(Math.floor(t * 4) / 4)), out = new Float32Array(750);
  for (let i = 0; i < 750; i++) {
    const px = (i % 30 + 0.5) * 0.12, py = (Math.floor(i / 30) + 0.5) * 0.12;
    let v = before ? 0.1 + 0.5 * rnd(i) * rnd(i + 900) : 0;
    for (const [x, y, w, s] of list) v += w * Math.exp(-((px - x) ** 2 + (py - y) ** 2) / (2 * s * s));
    out[i] = v;
  }
  return out;
}
function heatAt(t, s) {            // 8 x 8 picture of thermopile s
  const p = person(Math.floor(t * 5) / 5), cx = 3.5 + (p.x + p.body.hip[0] - (s + 0.5) * 0.6) * 1.5, cy = 1.4 + p.y * 1.5, out = [];
  for (let i = 0; i < 64; i++) out.push(clamp(0.08 + 0.1 * rnd(i + s * 70 + Math.floor(t * 5)) + 0.8 * Math.exp(-((i % 8 - cx) ** 2 / (4 + p.lie * 7) + (Math.floor(i / 8) - cy) ** 2 / 4))));
  return out;
}
const pirAt = (t, s) => { const p = person(clamp(t, 0, LENGTH)); return clamp(p.move, 0, 1.6) * Math.sin(t * (3.1 + s * 0.5) + s * 2) * (0.35 + 0.65 * Math.exp(-((p.x - 0.5 - s * 0.85) ** 2))) + (rnd(t * 9 + s) - 0.5) * 0.06; };
const csiAt = (t, link, c) => { const p = person(clamp(t, 0, LENGTH)); return clamp(0.5 + 0.22 * Math.sin(c * 0.23 + link) + 0.26 * Math.sin(c * 0.1 + p.x * 2.4 + p.y * 1.7 + link * 1.3 + p.lie * 2 + p.sit) + 0.05 * (rnd(c + Math.floor(t * 5) * 64) - 0.5)); };

/* ---------- Drawing ---------- */
const ramp = list => { const c = list.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))); return v => { const k = clamp(v, 0, 0.9999) * (c.length - 1), i = Math.floor(k); return `rgb(${[0, 1, 2].map(j => Math.round(mix(c[i][j], c[i + 1][j], k - i)))})`; }; };
const HEAT = ramp(['#10092d', '#420a68', '#721a6e', '#a32c61', '#d04545', '#f06f20', '#fca50a', '#f4e156']);
const FLOOR = ramp(['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e']);
const INK = '#16202a', QUIET = '#4f5c69', LINE = '#d5dce3', BLUE = '#1b64be';
const mono = size => `600 ${size}px "IBM Plex Mono", Consolas, monospace`, sans = size => `500 ${size}px "IBM Plex Sans", "Segoe UI", sans-serif`;

function fit(c) {
  const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d);
  if (c.width != W || c.height != H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  return [g, w, h];
}
function drawCamera(c, t) {
  const [g, W, H] = fit(c), h = Math.min(H, W * 9 / 16), w = h * 16 / 9, ox = (W - w) / 2, oy = (H - h) / 2, p = person(t);
  g.fillStyle = '#16202a'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a3540'; g.fillRect(ox, oy, w, h);
  const at = (x, y) => { const k = (y / DEEP) ** 1.15; return [ox + w * (0.5 + (x / WIDE - 0.5) * mix(0.46, 0.84, k)), oy + h * mix(0.47, 0.95, k), h * mix(0.2, 0.31, k)]; };
  g.fillStyle = '#42515e'; g.beginPath(); [[0, 0], [WIDE, 0], [WIDE, DEEP], [0, DEEP]].forEach(q => g.lineTo(...at(...q).slice(0, 2))); g.fill();
  g.strokeStyle = '#5d6f7d'; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i <= 6; i++) { g.moveTo(...at(i * 0.6, 0).slice(0, 2)); g.lineTo(...at(i * 0.6, DEEP).slice(0, 2)); }
  for (let i = 0; i <= 5; i++) { g.moveTo(...at(0, i * 0.6).slice(0, 2)); g.lineTo(...at(WIDE, i * 0.6).slice(0, 2)); }
  g.stroke();
  const chair = () => {
    const [x, y, m] = at(HOME[0] - 0.36, HOME[1]); g.strokeStyle = g.fillStyle = '#8fa1b0'; g.lineWidth = m * 0.045; g.lineCap = 'round';
    g.fillRect(x - m * 0.22, y - m * 0.47, m * 0.44, m * 0.06); g.beginPath();
    for (const s of [-0.19, 0.19]) { g.moveTo(x + s * m, y - m * 0.42); g.lineTo(x + s * m, y); }
    g.moveTo(x - 0.21 * m, y - m * 0.45); g.lineTo(x - 0.23 * m, y - m * 0.95); g.stroke();
  };
  if (p.y >= HOME[1] - 0.001) chair();
  const [x, y, m] = at(p.x, p.y), b = p.body, pt = k => [x + b[k][0] * m, y - b[k][1] * m];
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + b.hip[0] * m * 0.9, y + 2, m * mix(0.24, 0.85, p.lie), m * 0.07, 0, 0, TAU); g.fill();
  g.strokeStyle = g.fillStyle = '#dde6ed'; g.lineCap = g.lineJoin = 'round';
  const limb = (width, ...k) => { g.lineWidth = m * width; g.beginPath(); k.forEach(q => g.lineTo(...pt(q))); g.stroke(); };
  limb(0.12, 'hip', 'k1', 'f1'); limb(0.12, 'hip', 'k2', 'f2'); limb(0.25, 'neck', 'hip'); limb(0.085, 'neck', 'h1'); limb(0.085, 'neck', 'h2');
  g.beginPath(); g.arc(...pt('head'), m * 0.125, 0, TAU); g.fill();
  if (p.y < HOME[1] - 0.001) chair();
  g.fillStyle = '#dde6ed'; g.font = sans(Math.max(12, w * 0.021)); g.textBaseline = 'top'; g.fillText('simulated picture', ox + w * 0.02, oy + h * 0.03);
}
function drawFloor(c, t, before) {
  const [g, w, h] = fit(c), s = Math.min(w / 30, (h - 20) / 25), ox = (w - s * 30) / 2, pads = floorAt(t, before), p = person(t);
  g.fillStyle = '#fff'; g.fillRect(ox, 0, s * 30, s * 25);
  pads.forEach((v, i) => { if (v > 0.12) { g.fillStyle = FLOOR(v / 1.5); g.fillRect(ox + i % 30 * s, Math.floor(i / 30) * s, s + 0.5, s + 0.5); } });
  for (const [n, col] of [[1, '#e6eaee'], [5, '#8fa0b0']]) {
    g.strokeStyle = col; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= 30; i += n) { g.moveTo(ox + i * s, 0); g.lineTo(ox + i * s, s * 25); }
    for (let i = 0; i <= 25; i += n) { g.moveTo(ox, i * s); g.lineTo(ox + s * 30, i * s); }
    g.stroke();
  }
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(ox + 1, 1, s * 30 - 2, s * 25 - 2);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(ox + (p.x + p.body.head[0]) / 0.12 * s, p.y / 0.12 * s, Math.max(6, s * 0.9), 0, TAU); g.fill(); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(ox + (p.x + p.body.head[0]) / 0.12 * s, p.y / 0.12 * s, 2, 0, TAU); g.fill();
  g.fillStyle = QUIET; g.font = mono(clamp(s, 10, 13)); g.textAlign = 'center'; g.textBaseline = 'top';
  for (let i = 0; i < 6; i++) g.fillText('COM' + (i + 1), ox + (i * 5 + 2.5) * s, s * 25 + 5);
}
function drawHeat(c, t, s) { if (c.width != 8) c.width = c.height = 8; const g = c.getContext('2d'); heatAt(t, s).forEach((v, i) => { g.fillStyle = HEAT(v); g.fillRect(i % 8, Math.floor(i / 8), 1, 1); }); }
function drawPir(c, t) {
  const [g, w, h] = fit(c), n = h / 4; g.textBaseline = 'middle'; g.font = mono(13);
  for (let s = 0; s < 4; s++) {
    const y = n * (s + 0.5); g.fillStyle = INK; g.fillText('COM' + (23 + s), 0, y); g.strokeStyle = LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(58, n * (s + 1) - 1); g.lineTo(w, n * (s + 1) - 1); g.stroke();
    g.strokeStyle = BLUE; g.lineWidth = 1.6; g.beginPath(); for (let x = 58; x <= w; x += 3) g.lineTo(x, y - pirAt(t - (w - x) / (w - 58) * 6, s) * n * 0.34); g.stroke();
  }
}

/* ---------- Pages built from lists ---------- */
const KINDS = [['F', 'Sensor floor', 6, 'Where a person stands and steps. 25 pads in every tile, 5 tiles on every cable.'], ['T', 'Thermopiles', 6, 'Heat, as a small 8 × 8 picture from each sensor.'], ['P', 'PIR', 4, 'Movement of a warm body.'], ['W', 'WiFi CSI', 10, 'How a person changes the WiFi signal between the nodes.'], ['V', 'HTC Vive', 0, 'The position of the tracker, in metres.'], ['C', 'Camera', 0, 'Video of the session, to check the activity later.']];
const ROLE = ['STA', 'PASS', 'STA', 'PASS', 'STA', 'STA', 'PASS', 'AP', 'PASS', 'STA'];
let picked = null;
$('sensors').innerHTML = KINDS.map(([k, n, c, w]) => `<button data-kind="${k}" aria-pressed="false"><span class="key">${k}</span><b>${n}</b><span class="q">${c ? `${c} of ${c} ports` : k == 'V' ? '1 tracker' : 'recorded'}</span><small>${w}</small></button>`).join('');
$('sensors').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; picked = picked == b.dataset.kind ? null : b.dataset.kind; for (const x of $('sensors').children) x.setAttribute('aria-pressed', x.dataset.kind == picked); draw(true); });
$('choose').insertAdjacentHTML('beforeend', KINDS.map(k => `<label class="tick"><input type="checkbox" checked data-v>${k[1]}</label>`).join('') + '<button data-v style="margin-left:auto">Choose single ports</button>');
$('labels').innerHTML = ['Walking', 'Standing', 'Sitting', 'Falling'].map(n => `<button data-v data-label="${n}">${n}</button>`).join('') + '<button class="wide" data-v>No label</button>';
const heats = small => Array.from({ length: 6 }, (_, i) => `<div><canvas role="img" aria-label="Thermopile COM${7 + i}"></canvas><b>COM${7 + i}</b></div>`).join('');
$('heat').innerHTML = heats();
$('csi').innerHTML = ROLE.map((r, i) => `<div><b>COM${13 + i}</b>${r}<canvas aria-hidden="true"></canvas></div>`).join('');
const portName = i => i < 6 ? 'SmartFloor' : i < 12 ? 'Thermopile' : i < 22 ? `CSI (${ROLE[i - 12]})` : 'PIR';
$('ports').innerHTML = Array.from({ length: 26 }, (_, i) => `<tr><td><input type="checkbox" checked data-v aria-label="Record COM${i + 1}"></td><td class="mono"><strong>COM${i + 1}</strong></td><td>${portName(i)}</td><td>receiving</td><td><input type="checkbox" ${portName(i) == 'CSI (STA)' ? 'checked' : ''} data-v aria-label="Show COM${i + 1} in the log"></td></tr>`).join('');

const LINES = [];
function log(t) {
  const n = Math.floor(t * 2), links = [12, 14, 16, 17, 21], link = links[n % 5];
  if (log.last === n) return; log.last = n;
  LINES.push(`COM${link + 1} (CSI (STA)): CSI_DATA,STA,simulated,[${Array.from({ length: 24 }, (_, c) => Math.round(csiAt(t, link, c) * 30 - 18)).join(' ')} ...`);
  if (LINES.length > 9) LINES.shift(); $('lines').textContent = LINES.join('\n');
}
function drawRoom(t) {
  const [g, w, h] = fit($('room')), m = 30, fw = Math.min(w - 170, (h - 130) * 1.2), fh = fw / 1.2, fx = (w - fw) / 2, fy = (h - fh) / 2, L = m, R = w - m, T = m - 6, B = h - m + 6, p = person(t), small = w < 520;
  g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3bfca'; g.lineWidth = 2; g.strokeRect(L, T, R - L, B - T);
  g.fillStyle = picked == 'F' ? '#e3eefb' : '#fff'; g.fillRect(fx, fy, fw, fh); const s = fw / 30;
  floorAt(t).forEach((v, i) => { if (v > 0.12) { g.fillStyle = FLOOR(v / 1.5); g.fillRect(fx + i % 30 * s, fy + Math.floor(i / 30) * s, s + 0.5, s + 0.5); } });
  g.strokeStyle = '#8fa0b0'; g.lineWidth = 1; g.beginPath();
  for (let i = 1; i < 6; i++) { g.moveTo(fx + i * fw / 6, fy); g.lineTo(fx + i * fw / 6, fy + fh); } for (let i = 1; i < 5; i++) { g.moveTo(fx, fy + i * fh / 5); g.lineTo(fx + fw, fy + i * fh / 5); } g.stroke();
  g.strokeStyle = picked == 'F' ? BLUE : INK; g.lineWidth = picked == 'F' ? 4 : 2; g.strokeRect(fx, fy, fw, fh);
  const X = fx + p.x / WIDE * fw, Y = fy + p.y / DEEP * fh, HX = X + p.body.head[0] / WIDE * fw; g.fillStyle = picked == 'V' ? BLUE : '#fff'; g.beginPath(); g.arc(HX, Y, picked == 'V' ? 12 : 9, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  g.fillStyle = QUIET; g.font = sans(13); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3.6 m', fx + fw / 2, fy + fh + 14); g.fillText('3.0 m', fx - 24, fy + fh / 2);
  const signs = [['C', 'C', L, mix(T, B, 0.13)]];
  for (let i = 0; i < 6; i++) signs.push(['T', 'T' + (7 + i), mix(L, R, (i + 0.6) / 6.2), T]);
  for (let i = 0; i < 4; i++) signs.push(['W', 'W' + (13 + i), R, mix(T, B, 0.12 + i * 0.21)], ['P', 'P' + (26 - i), L, mix(T, B, 0.34 + i * 0.2)]);
  for (let i = 0; i < 6; i++) signs.push(['W', 'W' + (22 - i), mix(L, R, (i + 0.7) / 5.7), B]);
  g.font = mono(small ? 11 : 13); const sw = small ? 34 : 46, sh = small ? 22 : 28;
  for (const [k, n, x, y] of signs) {
    const on = picked == k; if (on) { g.strokeStyle = 'rgba(27,100,190,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); }
    g.beginPath(); g.roundRect(clamp(x - sw / 2, 2, w - sw - 2), clamp(y - sh / 2, 2, h - sh - 2), sw, sh, k == 'P' ? sh / 2 : 4); g.fillStyle = on ? BLUE : '#fff'; g.fill(); g.strokeStyle = on ? BLUE : INK; g.lineWidth = 1.6; g.stroke();
    g.fillStyle = on ? '#fff' : INK; g.fillText(n, clamp(x, sw / 2 + 2, w - sw / 2 - 2), clamp(y, sh / 2 + 2, h - sh / 2 - 2) + 1);
  }
}

/* ---------- Player, used by Review and by the AI window ---------- */
const ROWS = [['', '', 22], ['Activity labels', '', 28], ['AI results', '', 26], ['Sensor floor', 'all pads added up', 42], ['Thermopiles', 'warmest point, one row each', 56], ['PIR', 'COM23 to COM26', 68], ['WiFi CSI', 'choose the link above', 48], ['HTC Vive', 'x blue, y dark', 48]];
const SIDE = {
  review: `<div class="card2"><h3>1. Is the activity correct?</h3><p class="q">Watch the video. Pick a part to go to it.</p><ul class="parts"></ul><div class="stack"><div class="add"><button class="field" data-v>Activity or pose</button><button data-v>Change</button></div><div class="labels" style="margin:0"><button data-v>New part here</button><button data-v>Delete part</button></div></div></div>
    <div class="card2 stack"><h3>2. Remove the floor background</h3><p class="q">Done, with 1 minute of empty floor.</p><div class="line"><button data-v>Choose</button></div></div>
    <div class="card2 stack"><h3>3. Decide</h3><button class="blue" data-v>Correct, add to the clean dataset</button><button data-v>Do not use this recording</button></div>`,
  ai: `<div class="card2 dashed"><h3 style="margin-bottom:8px">AI decision</h3><p class="q">Checked label</p><strong class="now"></strong><p class="q">AI says</p><strong>no model yet</strong></div>
    <div class="card2"><h3>Parts of this recording</h3><ul class="parts"></ul></div>
    <div class="card2 stack"><h3>AI models</h3><p class="q">No model is added yet. Later, each model can predict any human activity or pose, a number, or an alert, and gets its own line here.</p></div>`
};
const clockText = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

function makePlayer(kind) {
  const root = $('p-' + kind), ai = kind == 'ai', q = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)];
  root.innerHTML = `<div class="card2 line"><button class="blue" data-v>${ai ? 'Open a clean dataset' : 'Open a recording'}</button><div><strong>walk1${ai ? '' : '.csv'} (simulated data)</strong><p class="q">Participant P00, 36 seconds, with video and activity labels</p></div></div>
  <div class="review"><div>
    <div class="two"><div class="card2"><div class="head"><span class="key">C</span><h3>Video</h3></div><canvas class="cam" role="img" aria-label="Simulated camera picture"></canvas></div>
    <div class="card2"><div class="head"><span class="key">F</span><h3>Sensor floor</h3>${ai ? '<span class="q">background removed</span>' : '<button class="before" aria-pressed="false">Show the values before</button>'}</div><canvas class="map" role="img" aria-label="Floor map at this moment"></canvas></div></div>
    <div class="card2"><div class="head"><span class="key">T</span><h3>Thermopiles</h3></div><div class="heat small">${heats()}</div></div>
    <div class="card2 player"><div class="line"><button data-jump="-5">Back 5 s</button><button class="dark play">Pause</button><button data-jump="5">Ahead 5 s</button><b></b><strong class="now"></strong>
      <span class="line" style="margin-left:auto;gap:8px"><select aria-label="WiFi link">${[13, 15, 17, 18, 22].map(n => `<option value="${n}">WiFi link COM${n}</option>`).join('')}</select><span class="q">Speed</span>${[0.5, 1, 2].map(v => `<button data-speed="${v}" aria-pressed="${v == 1}">${v}×</button>`).join('')}</span></div>
      <div class="tracks"><div class="names">${ROWS.map(r => `<div style="height:${r[2]}px">${r[0]}<small>${r[1]}</small></div>`).join('')}</div><canvas role="slider" tabindex="0" aria-label="Time in the recording" aria-valuemin="0" aria-valuemax="${LENGTH}"></canvas></div></div>
  </div><div class="side">${SIDE[kind]}</div></div>`;
  const me = { t: 0, on: !calm, speed: 1, before: false, link: 13 }, line = q('.tracks canvas'), still = document.createElement('canvas'); let made = '';
  q('.parts').innerHTML = PARTS.map(([a, n]) => `<li><button data-go="${a}"><span class="mono">${Math.floor(a / 60)}:${String(a).padStart(2, '0')}</span>&nbsp; ${n}</button></li>`).join('');
  const go = t => { me.t = clamp(t, 0, LENGTH - 0.05); me.draw(); };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.v != null) return;
    if (b.dataset.jump) go(me.t + +b.dataset.jump);
    else if (b.dataset.go) go(+b.dataset.go + 0.01);
    else if (b.dataset.speed) { me.speed = +b.dataset.speed; all('[data-speed]').forEach(x => x.setAttribute('aria-pressed', x == b)); }
    else if (b.matches('.before')) { me.before = !me.before; b.setAttribute('aria-pressed', me.before); me.draw(); }
    else if (b.matches('.play')) { me.on = !me.on; me.draw(); }
  });
  q('select').addEventListener('change', e => { me.link = +e.target.value; me.draw(); });
  const drag = e => { const r = line.getBoundingClientRect(); go((e.clientX - r.left) / r.width * LENGTH); };
  line.addEventListener('pointerdown', e => { line.setPointerCapture(e.pointerId); drag(e); });
  line.addEventListener('pointermove', e => { if (line.hasPointerCapture(e.pointerId)) drag(e); });
  line.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -5, PageUp: 5, Home: -99, End: 99 }[e.key]; if (d) { e.preventDefault(); go(me.t + d); } });

  function tracks() {       // the signals of the whole recording, drawn once for each size and link
    const [g, w, h] = fit(line), key = [line.width, line.height, me.link].join();
    if (made != key) {
      made = key; still.width = line.width; still.height = line.height; const s = still.getContext('2d'), d = line.width / w; s.setTransform(d, 0, 0, d, 0, 0);
      const X = t => t / LENGTH * w; let y = 0; s.textBaseline = 'middle';
      ROWS.forEach(([name, , size], r) => {
        const mid = y + size / 2;
        if (r == 0) { s.fillStyle = QUIET; s.font = mono(11); const gap = w < 420 ? 10 : 5; for (let t = 0; t <= LENGTH; t += gap) { s.textAlign = t ? 'center' : 'left'; s.fillText(`0:${String(t).padStart(2, '0')}`, X(t), mid); } s.textAlign = 'left'; }
        if (r == 1) { s.font = sans(13); PARTS.forEach(([a, n], i) => { const b = i + 1 < PARTS.length ? PARTS[i + 1][0] : LENGTH, bw = X(b) - X(a) - 2; s.fillStyle = i % 2 ? '#c5dcf6' : '#e3eefb'; s.fillRect(X(a), y + 3, bw, size - 6); s.fillStyle = INK; s.save(); s.beginPath(); s.rect(X(a), y, bw, size); s.clip(); s.fillText(n, X(a) + 5, mid + 1); s.restore(); }); }
        if (r == 2) { s.setLineDash([4, 3]); s.strokeStyle = QUIET; s.lineWidth = 1; s.strokeRect(0.5, y + 4, w - 1, size - 8); s.setLineDash([]); s.fillStyle = QUIET; s.font = sans(12); s.fillText('no model yet', 6, mid); }
        const curve = (f, col, a = 0) => { s.strokeStyle = col; s.lineWidth = 1.5; s.beginPath(); for (let x = 0; x <= w; x += 2) s.lineTo(x, f(x / w * LENGTH)); s.stroke(); };
        if (r == 3) curve(t => { const v = floorAt(t).reduce((a, q) => a + (q > 0.12 ? q : 0), 0); return y + size - 5 - clamp(v / 60) * (size - 10); }, BLUE);
        if (r == 4) for (let k = 0; k < 6; k++) for (let x = 0; x < w; x += 4) { s.fillStyle = HEAT(Math.max(...heatAt(x / w * LENGTH, k))); s.fillRect(x, y + 3 + k * (size - 6) / 6, 4.5, (size - 6) / 6); }
        if (r == 5) for (let k = 0; k < 4; k++) curve(t => y + (k + 0.5) * size / 4 - pirAt(t, k) * size / 13, BLUE);
        if (r == 6) for (let c = 0; c < 32; c++) for (let x = 0; x < w; x += 3) { s.fillStyle = FLOOR(csiAt(x / w * LENGTH, me.link, c * 2)); s.fillRect(x, y + 3 + c * (size - 6) / 32, 3.5, (size - 6) / 32 + 0.5); }
        if (r == 7) { curve(t => { const p = person(t); return y + size - 5 - (p.x + p.body.head[0]) / WIDE * (size - 10); }, BLUE); curve(t => y + size - 5 - person(t).y / DEEP * (size - 10), INK); }
        y += size; s.strokeStyle = LINE; s.lineWidth = 1; s.beginPath(); s.moveTo(0, y - 0.5); s.lineTo(w, y - 0.5); s.stroke();
      });
    }
    g.drawImage(still, 0, 0, w, h); const x = clamp(me.t / LENGTH * w, 1, w - 1);
    g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 16); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(x - 7, 12); g.lineTo(x + 7, 12); g.lineTo(x, 21); g.fill();
  }
  me.draw = () => {
    const k = partAt(me.t); drawCamera(q('.cam'), me.t); drawFloor(q('.map'), me.t, me.before); all('.heat canvas').forEach((c, i) => drawHeat(c, me.t, i)); tracks();
    put(q('.play'), me.on ? 'Pause' : 'Play'); put(q('.player b'), clockText(me.t)); all('.now').forEach(n => put(n, PARTS[k][1]));
    all('.parts button').forEach((b, i) => i == k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    line.setAttribute('aria-valuenow', me.t.toFixed(0)); line.setAttribute('aria-valuetext', `${me.t.toFixed(0)} seconds, ${PARTS[k][1]}`);
  };
  return me;
}
const put = (el, words) => { if (el.textContent != words) el.textContent = words; };

/* ---------- Pages and time ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, players = {}, live = { t: 3, on: !calm };
const WORDS = {
  overview: 'The room, the sensors, what each one measures, and the files that one recording saves.',
  collection: 'Choose the sensors, record the empty floor, label the activity with any name, and record all sensors together with the video.',
  review: 'Check each recording against its video, correct the activity, remove the background from the floor data, and add the recording to the clean dataset. Drag the timeline to move through the recording.',
  setup: 'Choose the ports to record, calibrate the floor and start the HTC Vive trackers.',
  ai: 'Opens the clean dataset and shows the checked label beside the decision of an AI model. No model is included yet.'
};
let page = 'collection';

function drawCollection(t) {
  const p = person(t), k = partAt(t), s = Math.floor(t);
  put($('clock'), `00:00:${String(s).padStart(2, '0')}`); const r = $('rec'); if (r) put(r, `REC 00:00:${String(s).padStart(2, '0')}`);
  drawCamera($('cam'), t); drawFloor($('map'), t); drawPir($('pir'), t);
  [...$('heat').querySelectorAll('canvas')].forEach((c, i) => drawHeat(c, t, i));
  [...$('csi').querySelectorAll('canvas')].forEach((c, i) => { const [g, w, h] = fit(c); for (let x = 0; x < w; x += 2) { g.fillStyle = FLOOR(csiAt(Math.floor(t * 5) / 5, i, x)); g.fillRect(x, 0, 2.5, h); } });
  put($('vive'), `x ${(p.x + p.body.head[0]).toFixed(2)} m\ny ${p.y.toFixed(2)} m\nheight ${p.body.head[1].toFixed(2)} m`);
  for (const b of $('labels').children) b.setAttribute('aria-pressed', b.dataset.label == PARTS[k][1]);
  if ($('log').dataset.k != k) { $('log').dataset.k = k; $('log').innerHTML = PARTS.slice(0, k + 1).map(([a, n]) => `<li><span>00:00:${String(a).padStart(2, '0')}</span>${n}</li>`).join(''); }
}
function draw() {
  if (page == 'collection') drawCollection(live.t); else if (page == 'overview') drawRoom(live.t); else if (page == 'setup') log(live.t); else players[page].draw();
}
function show() {
  const wish = location.hash.slice(1); page = WORDS[wish] ? wish : 'collection'; const ai = page == 'ai';
  for (const k in WORDS) $('p-' + k).hidden = k != page;
  if ((ai || page == 'review') && !players[page]) players[page] = makePlayer(page);
  document.querySelectorAll('#pages a').forEach(a => a.hash == '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.querySelectorAll('[data-window]').forEach(a => (a.dataset.window == 'ai') == ai ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('pages').hidden = ai; $('name').textContent = ai ? 'SmartHome AI' : 'SmartHome Recording';
  $('state').innerHTML = ai ? 'Works on the clean dataset. It never changes a recording.' : `<i class="dot"></i>26 of 26 ports receiving ${page == 'collection' ? '<b class="rec"><i></i><span id="rec"></span></b>' : '&nbsp; Not recording'}`;
  $('words').textContent = WORDS[page] + ' Look around freely. The buttons that control the program are view only.';
  draw();
}
let toastTimer;
document.addEventListener('click', e => {
  if (!e.target.closest('[data-v]')) return;
  e.preventDefault(); $('toast').textContent = 'View only. This control works in the program itself.'; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2200);
});
$('moving').checked = live.on; $('moving').addEventListener('change', e => { live.on = e.target.checked; });
document.querySelectorAll('.windows a, #pages a').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', a.hash); show(); }));
addEventListener('hashchange', show); addEventListener('resize', () => draw());
let last = 0;
requestAnimationFrame(function tick(now) {
  requestAnimationFrame(tick); const d = (now - last) / 1000; if (d < 0.032) return; last = now;
  const who = players[page] || live; if (!who.on) return; who.t = (who.t + Math.min(d, 0.2) * (who.speed || 1)) % LENGTH; draw();
});
document.fonts?.ready.then(() => draw());
show();
