/* 하린이의 캔버스 — 그림 그리기 PWA (프레임워크·빌드 없음) */
'use strict';
const VERSION = '0.4.1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const PI2 = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* =========================================================
   설정 (localStorage)
   ========================================================= */
const PREF_KEY = 'harin_prefs_v1';
const DEF = {
  tool: 'marker', lastPen: 'marker', size: 14, eraserSize: 30, opacity: 100, color: '#ff4081', recent: [],
  penOnly: true, pressure: true, sym: 0, shape: 'circle', shapeFill: false, stamp: '⭐', paper: 'white',
};
const P = Object.assign({}, DEF, (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } })());
let prefTimer;
function savePrefs() { clearTimeout(prefTimer); prefTimer = setTimeout(() => localStorage.setItem(PREF_KEY, JSON.stringify(P)), 300); }

/* =========================================================
   색 유틸
   ========================================================= */
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }
function toHex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function lighten(hex, k = .55) { const [r, g, b] = rgb(hex); return toHex(r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k); }
function hsvToHex(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return toHex(f(5) * 255, f(3) * 255, f(1) * 255);
}
function hexToHsv(hex) {
  let [r, g, b] = rgb(hex).map(v => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return [h, mx ? d / mx : 0, mx];
}

const PALETTE = [
  '#d50000', '#ff1744', '#ff4081', '#f50057', '#d500f9', '#9c27b0', '#651fff', '#3d5afe', '#2979ff', '#00b0ff', '#00e5ff', '#1de9b6',
  '#00c853', '#64dd17', '#aeea00', '#ffea00', '#ffc400', '#ff9100', '#ff3d00', '#8d6e63', '#5d4037', '#212121', '#757575', '#ffffff',
  '#ff8a80', '#ffb3c1', '#ff9ecf', '#ffc6e5', '#e1a6ff', '#d1c4e9', '#b39ddb', '#9fa8da', '#90caf9', '#b3e5fc', '#a7ffeb', '#b9f6ca',
  '#ccff90', '#a5d6a7', '#e6ee9c', '#fff59d', '#ffe0b2', '#ffcc80', '#ffab91', '#d7ccc8', '#bcaaa4', '#f5e6d3', '#bdbdbd', '#000000',
];

/* =========================================================
   종이
   ========================================================= */
const PAPERS = [
  { id: 'white', name: '하얀 종이', bg: '#ffffff' },
  { id: 'cream', name: '크림 종이', bg: '#fff8e7' },
  { id: 'pink', name: '분홍 종이', bg: '#ffeaf3' },
  { id: 'sky', name: '하늘 종이', bg: '#e6f4ff' },
  { id: 'mint', name: '민트 종이', bg: '#e3f9ee' },
  { id: 'yellow', name: '노랑 종이', bg: '#fff6c9' },
  { id: 'kraft', name: '갈색 종이', bg: '#e9d4ae' },
  { id: 'night', name: '까만 종이', bg: '#1d1b2e' },
  { id: 'lines', name: '줄 공책', bg: '#fffef8', pat: 'lines' },
  { id: 'grid', name: '모눈 종이', bg: '#ffffff', pat: 'grid' },
  { id: 'dots', name: '점 종이', bg: '#ffffff', pat: 'dots' },
];
function drawPaper(ctx, W, H, id) {
  const pp = PAPERS.find(p => p.id === id) || PAPERS[0];
  ctx.fillStyle = pp.bg; ctx.fillRect(0, 0, W, H);
  const g = Math.max(W, H) / 32;
  ctx.save();
  if (pp.pat === 'lines') {
    ctx.strokeStyle = '#b9d7f2'; ctx.lineWidth = Math.max(1, g * .05);
    for (let y = g * 2; y < H; y += g * 1.3) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = '#f4a3b8'; ctx.beginPath(); ctx.moveTo(g * 2.2, 0); ctx.lineTo(g * 2.2, H); ctx.stroke();
  } else if (pp.pat === 'grid') {
    ctx.strokeStyle = '#d8e8f5'; ctx.lineWidth = Math.max(1, g * .04);
    for (let x = g; x < W; x += g) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = g; y < H; y += g) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  } else if (pp.pat === 'dots') {
    ctx.fillStyle = '#c9cfe0';
    for (let x = g; x < W; x += g) for (let y = g; y < H; y += g) { ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, g * .07), 0, PI2); ctx.fill(); }
  }
  ctx.restore();
}

/* =========================================================
   캔버스 / 문서 상태
   ========================================================= */
const board = $('#board'), wrap = $('#canvas-wrap');
const cvBg = $('#cv-bg'), cvGuide = $('#cv-guide'), cvPaint = $('#cv-paint'), cvStroke = $('#cv-stroke'), cvLine = $('#cv-line');
const base = mk(1, 1); // 마지막으로 확정된 그림(되돌리기용)
const bgx = cvBg.getContext('2d'), gx = cvGuide.getContext('2d'), px = cvPaint.getContext('2d'),
  sx = cvStroke.getContext('2d'), lx = cvLine.getContext('2d', { willReadFrequently: true }),
  bx = base.getContext('2d', { willReadFrequently: true });

let doc = null;            // {id,w,h,paper,tpl,created,updated} + photo(Blob)
const V = { base: 1, zoom: 1, px: 0, py: 0, ox: 0, oy: 0 };
const docScale = () => Math.max(doc.w, doc.h) / 1280; // 굵기 숫자 → 종이 픽셀
const isPortrait = () => innerHeight > innerWidth;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function setupDoc(m) {
  doc = { ...m };
  for (const cv of [cvBg, cvGuide, cvPaint, cvStroke, cvLine, base]) { cv.width = m.w; cv.height = m.h; }
  drawPaper(bgx, m.w, m.h, m.paper);
  U.undo = []; U.redo = []; U.bytes = 0;
  dirty = false;
  fitBoard(true); updateUndoBtns(); updateStepbar(); updateSizePreview();
}

function fitBoard(reset) {
  if (!doc) return;
  const r = wrap.getBoundingClientRect();
  const s = Math.min((r.width - 16) / doc.w, (r.height - 16) / doc.h);
  V.base = s;
  board.style.width = doc.w * s + 'px'; board.style.height = doc.h * s + 'px';
  V.ox = (r.width - doc.w * s) / 2; V.oy = (r.height - doc.h * s) / 2;
  if (reset) { V.zoom = 1; V.px = 0; V.py = 0; }
  applyView();
}
function applyView() {
  board.style.transform = `translate(${V.ox + V.px}px,${V.oy + V.py}px) scale(${V.zoom})`;
  updateSizePreview();
}
function toDoc(e) {
  const r = cvPaint.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * doc.w, y: (e.clientY - r.top) / r.height * doc.h, pr: e.pressure };
}

/* =========================================================
   되돌리기 (바뀐 영역만 저장)
   ========================================================= */
const U = { undo: [], redo: [], bytes: 0 };
function finishChange(bb) {
  const x0 = clamp(Math.floor(bb[0]), 0, doc.w), y0 = clamp(Math.floor(bb[1]), 0, doc.h);
  const x1 = clamp(Math.ceil(bb[2]), 0, doc.w), y1 = clamp(Math.ceil(bb[3]), 0, doc.h);
  if (x1 <= x0 || y1 <= y0) return;
  const w = x1 - x0, h = y1 - y0;
  const before = bx.getImageData(x0, y0, w, h);
  const after = px.getImageData(x0, y0, w, h);
  bx.putImageData(after, x0, y0);
  U.redo = [];
  U.undo.push({ x: x0, y: y0, before, after });
  U.bytes = U.undo.reduce((s, o) => s + o.before.data.length * 2, 0);
  while (U.undo.length > 60 || (U.bytes > 180e6 && U.undo.length > 1)) {
    const o = U.undo.shift(); U.bytes -= o.before.data.length * 2;
  }
  updateUndoBtns(); markDirty();
}
function undo() {
  const o = U.undo.pop(); if (!o) return;
  px.putImageData(o.before, o.x, o.y); bx.putImageData(o.before, o.x, o.y);
  U.redo.push(o); updateUndoBtns(); markDirty();
}
function redo() {
  const o = U.redo.pop(); if (!o) return;
  px.putImageData(o.after, o.x, o.y); bx.putImageData(o.after, o.x, o.y);
  U.undo.push(o); updateUndoBtns(); markDirty();
}
function updateUndoBtns() { $('#b-undo').disabled = !U.undo.length; $('#b-redo').disabled = !U.redo.length; }

/* =========================================================
   붓 엔진
   ========================================================= */
const texCache = new Map();
function texPat(ctx, kind, color) {
  const key = kind + color;
  let cv = texCache.get(key);
  if (!cv) {
    if (texCache.size > 80) texCache.clear();
    cv = mk(128, 128);
    const c = cv.getContext('2d'), id = c.createImageData(128, 128), d = id.data, [r, g, b] = rgb(color);
    for (let i = 0; i < d.length; i += 4) {
      const n = Math.random();
      let a;
      if (kind === 'crayon') a = n < .74 ? 190 + 65 * Math.random() : 0;
      else if (kind === 'cpencil') a = n < .55 ? 150 + 105 * Math.random() : 0;
      else a = n < .85 ? 170 + 85 * Math.random() : 30;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
    }
    c.putImageData(id, 0, 0);
    texCache.set(key, cv);
  }
  return ctx.createPattern(cv, 'repeat');
}
function lineStyle(ctx, style, w, cap = 'round') { ctx.strokeStyle = style; ctx.lineWidth = Math.max(.5, w); ctx.lineCap = cap; ctx.lineJoin = 'round'; }
function quad(ctx, a, c, b) {
  ctx.beginPath(); ctx.moveTo(a.x, a.y);
  if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < .01 && Math.abs(a.x - c.x) + Math.abs(a.y - c.y) < .01) ctx.lineTo(a.x + .01, a.y);
  else ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
  ctx.stroke();
}
/* a→b 사이를 일정 간격(step)으로 찍기. st.carry로 다음 점까지 남은 거리 유지 */
function walk(a, b, step, st, fn) {
  step = Math.max(.8, step);
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len < .001) { if (st.first) { st.first = false; st.carry = step; fn(a.x, a.y, 0); } return; }
  st.first = false;
  let t = st.carry || 0;
  const ang = Math.atan2(dy, dx);
  while (t <= len) { fn(a.x + dx * t / len, a.y + dy * t / len, ang); t += step; }
  st.carry = t - len;
}
function heartAt(ctx, x, y, s, ang = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang * .3); ctx.scale(s / 20, s / 20);
  ctx.beginPath(); ctx.moveTo(0, 17);
  ctx.bezierCurveTo(-32, -4, -12, -26, 0, -9); ctx.bezierCurveTo(12, -26, 32, -4, 0, 17);
  ctx.fill(); ctx.restore();
}
function starPath(ctx, x, y, R, r, rotA = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r : R, t = -Math.PI / 2 + rotA + i * Math.PI / 5;
    ctx[i ? 'lineTo' : 'moveTo'](x + rr * Math.cos(t), y + rr * Math.sin(t));
  }
  ctx.closePath();
}
function sparkleAt(ctx, x, y, s, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
}
function softStamp(st, col) {
  if (!st.soft) {
    const cv = mk(64, 64), c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgba(col, 1)); g.addColorStop(.55, rgba(col, .55)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); st.soft = cv;
  }
  return st.soft;
}

const PENS = [
  { id: 'pencil', name: '연필', alpha: .92, draw(x, a, c, b, w, st, col) { lineStyle(x, texPat(x, 'pencil', col), Math.max(1.6, w * .35)); quad(x, a, c, b); } },
  { id: 'marker', name: '사인펜', alpha: 1, draw(x, a, c, b, w, st, col) { lineStyle(x, col, w); quad(x, a, c, b); } },
  { id: 'cpencil', name: '색연필', alpha: 1, draw(x, a, c, b, w, st, col) { lineStyle(x, texPat(x, 'cpencil', col), Math.max(2, w * .6)); quad(x, a, c, b); } },
  { id: 'crayon', name: '크레용', alpha: 1, draw(x, a, c, b, w, st, col) { lineStyle(x, texPat(x, 'crayon', col), w * 1.15); quad(x, a, c, b); } },
  {
    id: 'water', name: '물감 붓', alpha: .85, draw(x, a, c, b, w, st, col) {
      const s = softStamp(st, col); x.globalAlpha = .16;
      walk(a, b, w * .12, st, (X, Y) => x.drawImage(s, X - w, Y - w, w * 2, w * 2));
      x.globalAlpha = 1;
    },
  },
  {
    id: 'calli', name: '붓펜', alpha: 1, draw(x, a, c, b, w, st, col) {
      const nx = Math.cos(-.75) * w * .55, ny = Math.sin(-.75) * w * .55;
      const m = { x: (a.x + 2 * c.x + b.x) / 4, y: (a.y + 2 * c.y + b.y) / 4 };
      x.fillStyle = col;
      for (const [p, q] of [[a, m], [m, b]]) {
        x.beginPath(); x.moveTo(p.x + nx, p.y + ny); x.lineTo(q.x + nx, q.y + ny); x.lineTo(q.x - nx, q.y - ny); x.lineTo(p.x - nx, p.y - ny); x.closePath(); x.fill();
      }
      lineStyle(x, col, Math.max(1, w * .12)); x.beginPath(); x.moveTo(a.x + nx, a.y + ny); x.lineTo(a.x - nx, a.y - ny); x.stroke();
    },
  },
  { id: 'hilite', name: '형광펜', alpha: .45, blend: 'multiply', draw(x, a, c, b, w, st, col) { lineStyle(x, col, w * 1.8, 'round'); quad(x, a, c, b); } },
  {
    id: 'spray', name: '스프레이', alpha: 1, draw(x, a, c, b, w, st, col) {
      // 굵기 = 분사 면적. 입자 크기는 늘 작게, 면적에 비례해 입자 수만 늘림
      const R = w * 1.3, len = Math.hypot(b.x - a.x, b.y - a.y), k = doc ? docScale() : 1;
      const n = Math.min(900, Math.ceil(6 + R * R / (k * k) * .012 + len * R / (k * k) * .03));
      x.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const t = Math.random(), ang = Math.random() * PI2, rr = R * Math.sqrt(Math.random());
        const s = k * (1.1 + Math.random() * 1.1);
        x.fillRect(a.x + (b.x - a.x) * t + Math.cos(ang) * rr - s / 2, a.y + (b.y - a.y) * t + Math.sin(ang) * rr - s / 2, s, s);
      }
    },
  },
  {
    id: 'neon', name: '네온펜', alpha: 1, draw(x, a, c, b, w, st, col) {
      x.save(); x.shadowColor = col; x.shadowBlur = w * 1.3; lineStyle(x, col, w * .7); quad(x, a, c, b); x.restore();
      lineStyle(x, 'rgba(255,255,255,.88)', Math.max(1, w * .22)); quad(x, a, c, b);
    },
  },
  { id: 'rainbow', name: '무지개펜', alpha: 1, draw(x, a, c, b, w, st) { lineStyle(x, `hsl(${(st.hue0 + st.dist * .35) % 360},92%,58%)`, w); quad(x, a, c, b); } },
  {
    id: 'glitter', name: '반짝이펜', alpha: 1, draw(x, a, c, b, w, st, col) {
      lineStyle(x, col, w * .8); quad(x, a, c, b);
      const cols = ['#ffffff', '#fff6a8', '#ffe1f1', lighten(col, .7)];
      walk(a, b, w * .55, st, (X, Y) => {
        if (Math.random() < .7) sparkleAt(x, X + (Math.random() - .5) * w * 1.5, Y + (Math.random() - .5) * w * 1.5, w * (.18 + Math.random() * .28), cols[(Math.random() * 4) | 0]);
      });
    },
  },
  { id: 'dots', name: '점선펜', alpha: 1, draw(x, a, c, b, w, st, col) { x.fillStyle = col; walk(a, b, w * 1.9, st, (X, Y) => { x.beginPath(); x.arc(X, Y, w * .45, 0, PI2); x.fill(); }); } },
  {
    id: 'pattern', name: '하트별펜', alpha: 1, draw(x, a, c, b, w, st, col) {
      x.fillStyle = col;
      walk(a, b, w * 2.4, st, (X, Y, ang) => {
        st.k = (st.k || 0) + 1;
        if (st.k % 2) heartAt(x, X, Y, w * 1.05, ang); else { starPath(x, X, Y, w * .95, w * .45, ang * .3); x.fill(); }
      });
    },
  },
  {
    id: 'bubble', name: '비눗방울', alpha: .9, draw(x, a, c, b, w, st, col) {
      walk(a, b, w * .9, st, (X, Y) => {
        const r = w * (.35 + Math.random() * .7), ox = (Math.random() - .5) * w, oy = (Math.random() - .5) * w;
        x.strokeStyle = col; x.lineWidth = Math.max(1.5, w * .09);
        x.beginPath(); x.arc(X + ox, Y + oy, r, 0, PI2); x.stroke();
        x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(X + ox - r * .35, Y + oy - r * .35, r * .2, 0, PI2); x.fill();
      });
    },
  },
];
const PEN = Object.fromEntries(PENS.map(p => [p.id, p]));
const TOOLS = [
  { id: 'eraser', name: '지우개', ico: '🧽' },
  { id: 'fill', name: '채우기', ico: '🪣' },
  { id: 'stamp', name: '스티커', ico: '⭐' },
  { id: 'shape', name: '도형', ico: '🔷' },
  { id: 'picker', name: '스포이드', ico: '💧' },
];
const STAMPS = ['⭐', '🌟', '❤️', '💖', '💕', '🌸', '🌷', '🌻', '🌈', '🦋', '🐰', '🐱', '🐶', '🐻', '🐼', '🦄', '🐥', '🐧', '🐳', '🐠',
  '🍓', '🍒', '🍰', '🧁', '🍭', '🍦', '🎀', '👑', '💎', '🎈', '☁️', '🌙', '☀️', '🍀', '🏠', '🚗'];
const SHAPES = [['line', '선', '／'], ['circle', '동그라미', '⚪'], ['rect', '네모', '⬜'], ['tri', '세모', '🔺'], ['star', '별', '⭐'], ['heart', '하트', '💗']];

/* 대칭 */
function symMaps() {
  const W = doc.w, H = doc.h, id = p => p, mx = p => ({ x: W - p.x, y: p.y });
  if (P.sym === 1) return [id, mx];
  if (P.sym === 2) return [id, mx, p => ({ x: p.x, y: H - p.y }), p => ({ x: W - p.x, y: H - p.y })];
  return [id];
}

/* =========================================================
   입력 처리 (S펜 / 손가락 / 마우스)
   ========================================================= */
let S = null;          // 지금 그리는 획
let G = null;          // 두 손가락 확대·이동
const touches = new Map();

function brushSize(erase) { return (erase ? P.eraserSize : P.size) * docScale(); }
function newState() { return { dist: 0, carry: 0, first: true, hue0: Math.random() * 360, k: 0 }; }

wrap.addEventListener('pointerdown', onDown);
wrap.addEventListener('pointermove', onMove);
wrap.addEventListener('pointerup', onUp);
wrap.addEventListener('pointercancel', onCancel);
wrap.addEventListener('lostpointercapture', e => { if (S && e.pointerId === S.id) endInput(); });
wrap.addEventListener('pointerleave', e => { if (S && e.pointerId === S.id && !e.buttons) endInput(); });
// 캔버스 밖(슬라이더·버튼)을 누르면 남아 있던 획을 먼저 끝냄
document.addEventListener('pointerdown', e => { if (S && !wrap.contains(e.target)) endInput(); }, true);
wrap.addEventListener('contextmenu', e => e.preventDefault());

function onDown(e) {
  if (!doc || e.target.closest('#stepbar')) return;
  closeSubopts();
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (S && S.touch && touches.size >= 2) cancelStroke();
    if (S && !S.touch) return;                 // 펜으로 그리는 중 손바닥 무시
    if (touches.size === 2) { startGesture(); return; }
    if (P.penOnly || touches.size > 1) return;
  }
  if (S && (S.id === e.pointerId || !S.touch)) endInput();   // 끝나지 않은 획이 남아 있으면 정리
  if (S) return;
  try { wrap.setPointerCapture(e.pointerId); } catch { }
  startInput(e);
}
function onMove(e) {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (G) { moveGesture(); return; }
  }
  if (!S || e.pointerId !== S.id) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of (evs.length ? evs : [e])) moveInput(ev);
}
function onUp(e) {
  if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (G && touches.size < 2) G = null; }
  if (S && e.pointerId === S.id) endInput();
}
function onCancel(e) {
  if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (G && touches.size < 2) G = null; }
  if (S && e.pointerId === S.id) cancelStroke();
}

function startGesture() {
  const [a, b] = [...touches.values()], r = wrap.getBoundingClientRect();
  const mid = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
  G = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: V.zoom, local: { x: (mid.x - V.ox - V.px) / V.zoom, y: (mid.y - V.oy - V.py) / V.zoom } };
}
function moveGesture() {
  const [a, b] = [...touches.values()]; if (!b) return;
  const r = wrap.getBoundingClientRect();
  const mid = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
  V.zoom = clamp(G.z0 * Math.hypot(a.x - b.x, a.y - b.y) / G.d0, 1, 6);
  V.px = mid.x - V.ox - G.local.x * V.zoom; V.py = mid.y - V.oy - G.local.y * V.zoom;
  applyView();
}
wrap.addEventListener('wheel', e => {          // PC 확인용: 휠로 확대
  e.preventDefault();
  const r = wrap.getBoundingClientRect(), m = { x: e.clientX - r.left, y: e.clientY - r.top };
  const local = { x: (m.x - V.ox - V.px) / V.zoom, y: (m.y - V.oy - V.py) / V.zoom };
  V.zoom = clamp(V.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), 1, 6);
  V.px = m.x - V.ox - local.x * V.zoom; V.py = m.y - V.oy - local.y * V.zoom; applyView();
}, { passive: false });

function startInput(e) {
  const pt = toDoc(e);
  let tool = P.tool;
  // S펜 버튼을 누른 채로 그리면 지우개
  if (e.pointerType === 'pen' && (e.button === 5 || e.button === 2 || (e.buttons & 32) || (e.buttons & 2))) tool = 'eraser';
  if (tool === 'fill') { doFill(pt); return; }
  if (tool === 'picker') { pickColor(pt); return; }
  if (tool === 'stamp') { placeStamp(pt); return; }
  const isPen = e.pointerType === 'pen';
  if (tool === 'shape') {
    S = { kind: 'shape', id: e.pointerId, touch: e.pointerType === 'touch', a: pt, b: pt, w: Math.max(3, brushSize() * .6) };
    prepStrokeLayer(1, null);
    return;
  }
  const erase = tool === 'eraser';
  const pen = erase ? null : PEN[tool] || PEN.marker;
  S = {
    kind: 'brush', id: e.pointerId, touch: e.pointerType === 'touch', isPen, erase, pen, color: P.color,
    pts: [], lastMid: null, w: null, st: newState(), bb: [Infinity, Infinity, -Infinity, -Infinity],
  };
  if (!erase) prepStrokeLayer(pen.alpha * P.opacity / 100, pen.blend);
  if (pen && pen.id === 'spray') {
    S.timer = setInterval(() => { if (S && S.pts.length) { const l = S.pts[S.pts.length - 1]; drawSeg(l, l, l); } }, 45);
  }
  addPt(pt);
}
function prepStrokeLayer(alpha, blend) {
  sx.clearRect(0, 0, doc.w, doc.h);
  cvStroke.style.opacity = alpha;
  cvStroke.style.mixBlendMode = blend === 'multiply' ? 'multiply' : 'normal';
}
function moveInput(e) {
  const pt = toDoc(e);
  if (S.kind === 'shape') { S.b = pt; drawShapePreview(); return; }
  const l = S.pts[S.pts.length - 1];
  if (Math.hypot(pt.x - l.x, pt.y - l.y) < .7) return;
  addPt(pt);
}
function addPt(p) {
  let f = 1;
  if (S.isPen && P.pressure && p.pr > 0) f = clamp(.22 + p.pr * 1.25, .22, 1.5);
  const target = brushSize(S.erase) * f;
  S.w = S.w == null ? target : S.w * .6 + target * .4;
  S.pts.push(p);
  const n = S.pts.length;
  if (n === 1) { S.lastMid = p; drawSeg(p, p, p); return; }
  const prev = S.pts[n - 2], mid = { x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 };
  drawSeg(S.lastMid, prev, mid);
  S.lastMid = mid;
}
function drawSeg(a, c, b) {
  const maps = symMaps(), snap = { ...S.st }, pad = S.w * 2 + 30;
  maps.forEach((m, i) => {
    const A = m(a), C = m(c), B = m(b), st = i === 0 ? S.st : { ...snap };
    if (S.erase) {
      px.save(); px.globalCompositeOperation = 'destination-out';
      lineStyle(px, '#000', S.w * 1.3); quad(px, A, C, B); px.restore();
    } else {
      sx.save(); S.pen.draw(sx, A, C, B, S.w, st, S.color); sx.restore();
    }
    for (const q of [A, B, C]) {
      S.bb[0] = Math.min(S.bb[0], q.x - pad); S.bb[1] = Math.min(S.bb[1], q.y - pad);
      S.bb[2] = Math.max(S.bb[2], q.x + pad); S.bb[3] = Math.max(S.bb[3], q.y + pad);
    }
  });
  S.st.dist += Math.hypot(b.x - a.x, b.y - a.y);
}
function endInput() {
  const s = S;
  if (s.kind === 'shape') {
    S = null;
    if (Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) < 4) { sx.clearRect(0, 0, doc.w, doc.h); return; }
    commitStrokeLayer(1, null);
    finishChange(s.bb);
    return;
  }
  clearInterval(s.timer);
  if (s.pts.length > 1) { const l = s.pts[s.pts.length - 1]; drawSeg(s.lastMid, l, l); }
  S = null;
  if (!s.erase) commitStrokeLayer(s.pen.alpha * P.opacity / 100, s.pen.blend);
  finishChange(s.bb);
}
function commitStrokeLayer(alpha, blend) {
  px.save(); px.globalAlpha = alpha; px.globalCompositeOperation = blend || 'source-over';
  px.drawImage(cvStroke, 0, 0); px.restore();
  sx.clearRect(0, 0, doc.w, doc.h);
  cvStroke.style.opacity = 1; cvStroke.style.mixBlendMode = 'normal';
}
function cancelStroke() {
  if (!S) return;
  clearInterval(S.timer);
  sx.clearRect(0, 0, doc.w, doc.h);
  if (S.erase && isFinite(S.bb[0])) {        // 지운 부분 되살리기
    const x0 = clamp(Math.floor(S.bb[0]), 0, doc.w), y0 = clamp(Math.floor(S.bb[1]), 0, doc.h);
    const x1 = clamp(Math.ceil(S.bb[2]), 0, doc.w), y1 = clamp(Math.ceil(S.bb[3]), 0, doc.h);
    if (x1 > x0 && y1 > y0) px.putImageData(bx.getImageData(x0, y0, x1 - x0, y1 - y0), x0, y0);
  }
  S = null;
}

/* ---- 도형 ---- */
function shapePath(ctx, a, b, kind) {
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y), cx = x0 + w / 2, cy = y0 + h / 2;
  ctx.beginPath();
  if (kind === 'line') { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  else if (kind === 'circle') ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, PI2);
  else if (kind === 'rect') ctx.roundRect(x0, y0, w, h, Math.min(w, h) * .12);
  else if (kind === 'tri') { ctx.moveTo(cx, y0); ctx.lineTo(x0 + w, y0 + h); ctx.lineTo(x0, y0 + h); ctx.closePath(); }
  else if (kind === 'star') {
    for (let i = 0; i < 10; i++) {
      const k = i % 2 ? .45 : 1, t = -Math.PI / 2 + i * Math.PI / 5;
      ctx[i ? 'lineTo' : 'moveTo'](cx + w / 2 * k * Math.cos(t), cy + h / 2 * k * Math.sin(t) + h * .05);
    }
    ctx.closePath();
  } else if (kind === 'heart') {
    const sx_ = w / 2, sy_ = h / 1.9, X = cx, Y = y0 + sy_;
    ctx.moveTo(X, Y + sy_ * .9);
    ctx.bezierCurveTo(X - sx_ * 1.6 / 1.05, Y - sy_ * .2, X - sx_ * .6 / 1.05, Y - sy_ * 1.3 / 1.3, X, Y - sy_ * .45);
    ctx.bezierCurveTo(X + sx_ * .6 / 1.05, Y - sy_ * 1.3 / 1.3, X + sx_ * 1.6 / 1.05, Y - sy_ * .2, X, Y + sy_ * .9);
    ctx.closePath();
  }
}
function drawShapePreview() {
  sx.clearRect(0, 0, doc.w, doc.h);
  const pad = S.w + 10;
  S.bb = [Infinity, Infinity, -Infinity, -Infinity];
  for (const m of symMaps()) {
    const A = m(S.a), B = m(S.b);
    sx.save();
    sx.globalAlpha = P.opacity / 100;
    shapePath(sx, A, B, P.shape);
    if (P.shapeFill && P.shape !== 'line') { sx.fillStyle = P.color; sx.fill(); }
    else { lineStyle(sx, P.color, S.w); sx.stroke(); }
    sx.restore();
    S.bb[0] = Math.min(S.bb[0], A.x - pad, B.x - pad); S.bb[1] = Math.min(S.bb[1], A.y - pad, B.y - pad);
    S.bb[2] = Math.max(S.bb[2], A.x + pad, B.x + pad); S.bb[3] = Math.max(S.bb[3], A.y + pad, B.y + pad);
  }
}

/* ---- 스티커 ---- */
function placeStamp(pt) {
  const fs = P.size * docScale() * 3 + 24, bb = [Infinity, Infinity, -Infinity, -Infinity];
  px.save();
  px.globalAlpha = P.opacity / 100;
  px.font = `${fs}px "Noto Color Emoji","Segoe UI Emoji","Apple Color Emoji",sans-serif`;
  px.textAlign = 'center'; px.textBaseline = 'middle';
  for (const m of symMaps()) {
    const q = m(pt); px.fillText(P.stamp, q.x, q.y);
    bb[0] = Math.min(bb[0], q.x - fs); bb[1] = Math.min(bb[1], q.y - fs); bb[2] = Math.max(bb[2], q.x + fs); bb[3] = Math.max(bb[3], q.y + fs);
  }
  px.restore();
  finishChange(bb);
  sound('pop');
}

/* ---- 스포이드 ---- */
function pickColor(pt) {
  const c = mk(1, 1).getContext('2d', { willReadFrequently: true }), X = pt.x | 0, Y = pt.y | 0;
  for (const cv of [cvBg, cvPaint, cvLine]) c.drawImage(cv, X, Y, 1, 1, 0, 0, 1, 1);
  const d = c.getImageData(0, 0, 1, 1).data;
  setColor(toHex(d[0], d[1], d[2]));
  selectTool(P.lastPen);
  toast('색을 골랐어요!');
}

/* ---- 채우기 (도안 선을 벽으로 사용) ---- */
function doFill(pt) {
  const W = doc.w, H = doc.h, X = pt.x | 0, Y = pt.y | 0;
  if (X < 0 || Y < 0 || X >= W || Y >= H) return;
  const img = px.getImageData(0, 0, W, H), d = img.data;
  const useLine = doc.tpl && doc.tpl.mode === 'color';
  const L = useLine ? lx.getImageData(0, 0, W, H).data : null;
  const i0 = (Y * W + X) * 4;
  if (L && L[i0 + 3] > 110) { toast('선 안쪽을 눌러 주세요'); return; }
  const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2], ta = d[i0 + 3];
  const clear = ta < 40;
  const diff = j => Math.abs(d[j] - tr) + Math.abs(d[j + 1] - tg) + Math.abs(d[j + 2] - tb) + Math.abs(d[j + 3] - ta);
  const match = i => {
    const j = i * 4;
    if (L && L[j + 3] > 110) return false;
    return clear ? d[j + 3] < 60 : diff(j) < 100;
  };
  const mask = new Uint8Array(W * H), stack = [X, Y];
  let minX = X, maxX = X, minY = Y, maxY = Y;
  while (stack.length) {
    const y = stack.pop(); let x = stack.pop(); let i = y * W + x;
    while (x >= 0 && !mask[i] && match(i)) { x--; i--; }
    x++; i++;
    let up = false, dn = false;
    while (x < W && !mask[i] && match(i)) {
      mask[i] = 1;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (y > 0) { const u = i - W; if (!mask[u] && match(u)) { if (!up) { stack.push(x, y - 1); up = true; } } else up = false; }
      if (y < H - 1) { const v = i + W; if (!mask[v] && match(v)) { if (!dn) { stack.push(x, y + 1); dn = true; } } else dn = false; }
      x++; i++;
    }
  }
  // 선 밑과 테두리 틈까지 살짝 넓히기(2px)
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (let y = Math.max(1, minY - 1); y <= Math.min(H - 2, maxY + 1); y++) {
      for (let x = Math.max(1, minX - 1); x <= Math.min(W - 2, maxX + 1); x++) {
        const i = y * W + x; if (mask[i]) continue;
        if (!(mask[i - 1] || mask[i + 1] || mask[i - W] || mask[i + W])) continue;
        const j = i * 4;
        const onLine = L && L[j + 3] > 8;
        if (onLine || (pass === 0 && (clear ? d[j + 3] < 200 : diff(j) < 260))) add.push(i);
      }
    }
    for (const i of add) mask[i] = 1;
    minX = Math.max(0, minX - 1); minY = Math.max(0, minY - 1); maxX = Math.min(W - 1, maxX + 1); maxY = Math.min(H - 1, maxY + 1);
  }
  const [fr, fg, fb] = rgb(P.color), sa = P.opacity / 100;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const i = y * W + x; if (!mask[i]) continue;
    const j = i * 4, da = d[j + 3] / 255, oa = sa + da * (1 - sa);
    d[j] = (fr * sa + d[j] * da * (1 - sa)) / oa; d[j + 1] = (fg * sa + d[j + 1] * da * (1 - sa)) / oa;
    d[j + 2] = (fb * sa + d[j + 2] * da * (1 - sa)) / oa; d[j + 3] = oa * 255;
  }
  px.putImageData(img, 0, 0, minX, minY, maxX - minX + 1, maxY - minY + 1);
  finishChange([minX, minY, maxX + 1, maxY + 1]);
  sound('pop');
}

/* =========================================================
   도안
   ========================================================= */
const tplById = id => TEMPLATES.find(t => t.id === id);
function tplSVG(t, upto, only) {
  const order = t.order || t.steps.map((_, i) => i);
  let body = '';
  for (const i of order) if (only != null ? i === only : i <= upto) body += t.steps[i][1];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 600 600"><g fill="#fff" stroke="#000" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
}
const svgURL = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
function loadImg(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }
async function blobImg(blob) { const u = URL.createObjectURL(blob); try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } }
/* 흰 바탕 + 검은 선 그림 → 선만 남은 투명 마스크 */
function lumToAlpha(cv) {
  const c = cv.getContext('2d', { willReadFrequently: true }), id = c.getImageData(0, 0, cv.width, cv.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = 255 - (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11);
    d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = a;
  }
  c.putImageData(id, 0, 0); return cv;
}
async function svgMask(svg, W, H) {
  const im = await loadImg(svgURL(svg));
  const cv = mk(W, H), c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const s = Math.min(W, H) * .92; c.drawImage(im, (W - s) / 2, (H - s) / 2, s, s);
  return lumToAlpha(cv);
}
function tint(cv, color) { const c = cv.getContext('2d'); c.save(); c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height); c.restore(); return cv; }
function containRect(iw, ih, W, H, k = .95) { const s = Math.min(W / iw, H / ih) * k; return [(W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s]; }

/* 사진 → 색칠공부 선 그림 */
function photoLines(im, W, H) {
  const cv = mk(W, H), c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.drawImage(im, ...containRect(im.width, im.height, W, H));
  const id = c.getImageData(0, 0, W, H), d = id.data, N = W * H;
  // 이미 선 그림(색칠공부 도안)이면 진한 부분을 그대로 선으로 사용 → 깔끔한 한 줄 선
  let white = 0;
  for (let i = 0; i < N; i += 7) if (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11 > 225) white++;
  if (white / (N / 7) > .55) {
    for (let i = 0; i < N; i++) {
      const l = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 30; d[i * 4 + 3] = clamp((238 - l) * 2.1, 0, 255);
    }
    c.putImageData(id, 0, 0);
    return cv;
  }
  let g = new Float32Array(N);
  for (let i = 0; i < N; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  for (let pass = 0; pass < 2; pass++) {             // 흐리게 해서 잡티 줄이기
    const o = new Float32Array(N);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      o[i] = (g[i - W - 1] + g[i - W] + g[i - W + 1] + g[i - 1] + g[i] + g[i + 1] + g[i + W - 1] + g[i + W] + g[i + W + 1]) / 9;
    }
    g = o;
  }
  const m = new Float32Array(N), hist = new Uint32Array(256);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const gx_ = -g[i - W - 1] - 2 * g[i - 1] - g[i + W - 1] + g[i - W + 1] + 2 * g[i + 1] + g[i + W + 1];
    const gy_ = -g[i - W - 1] - 2 * g[i - W] - g[i - W + 1] + g[i + W - 1] + 2 * g[i + W] + g[i + W + 1];
    const v = Math.min(255, Math.hypot(gx_, gy_) / 4); m[i] = v; hist[v | 0]++;
  }
  let acc = 0, th = 255; const want = N * .085;      // 가장 진한 8.5%만 선으로
  for (let v = 255; v > 0; v--) { acc += hist[v]; if (acc >= want) { th = Math.max(8, v); break; } }
  for (let i = 0; i < N; i++) {
    const a = m[i] > th ? Math.min(255, 140 + (m[i] - th) * 6) : 0;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 30; d[i * 4 + 3] = a;
  }
  c.putImageData(id, 0, 0);
  return cv;
}

let tplToken = 0;
async function renderTemplate() {
  const my = ++tplToken, W = doc.w, H = doc.h, t = doc.tpl;
  const layers = { line: null, guide: [] };
  if (t && t.kind === 'builtin') {
    const T = tplById(t.id);
    if (T) {
      if (t.mode === 'color') layers.line = tint(await svgMask(tplSVG(T, T.steps.length - 1), W, H), '#2a2230');
      else {
        const k = clamp(t.step, 0, T.steps.length - 1);
        const all = await svgMask(tplSVG(T, k), W, H);
        const cur = mk(W, H), cc = cur.getContext('2d');
        cc.drawImage(all, 0, 0);
        if (k > 0) { cc.globalCompositeOperation = 'destination-out'; cc.drawImage(await svgMask(tplSVG(T, k - 1), W, H), 0, 0); }
        layers.guide = [tint(all, '#9aa3b8'), tint(cur, '#ff3d8b')];
      }
    }
  } else if (t && t.kind === 'photo' && doc.photo) {
    const im = await blobImg(doc.photo);
    if (t.mode === 'color') layers.line = photoLines(im, W, H);
    else { const cv = mk(W, H); cv.getContext('2d').drawImage(im, ...containRect(im.width, im.height, W, H)); layers.guide = [cv]; }
  } else if (t && t.kind === 'mine' && doc.photo) {      // 따라 그린 내 선 → 색칠공부 선
    const im = await blobImg(doc.photo), cv = mk(W, H);
    cv.getContext('2d').drawImage(im, 0, 0, W, H); layers.line = cv;
  }
  if (my !== tplToken) return;
  lx.clearRect(0, 0, W, H); gx.clearRect(0, 0, W, H);
  if (layers.line) lx.drawImage(layers.line, 0, 0);
  for (const g of layers.guide) gx.drawImage(g, 0, 0);
  applyGuideOpacity();
  updateStepbar();
}
const guideOp = t => t.op != null ? t.op : (t.kind === 'photo' ? .38 : .65);
function applyGuideOpacity() { const t = doc.tpl; cvGuide.style.opacity = !t || t.hidden ? 0 : guideOp(t); }

function updateStepbar() {
  const sb = $('#stepbar'), t = doc && doc.tpl;
  if (!t) { sb.classList.add('hidden'); return; }
  let h = '';
  if (t.kind === 'builtin' && t.mode === 'trace') {
    const T = tplById(t.id), n = T.steps.length;
    h += `<button data-a="prev" ${t.step <= 0 ? 'disabled' : ''}>◀</button>`;
    h += `<div class="stxt"><b>${t.step + 1} / ${n}</b>${T.steps[t.step][0]}</div>`;
    h += t.step < n - 1 ? `<button data-a="next" class="pink">다음 ▶</button>` : `<button data-a="done" class="pink">다 했어요! 🎉</button>`;
  } else if (t.mode === 'trace') h += `<div class="stxt">✏️ 흐린 그림을 따라 그려요</div>`;
  else if (t.kind === 'mine') h += `<div class="stxt">🖍️ 내가 그린 선 안에 색칠해요</div>`;
  else h += `<div class="stxt">🖍️ 색칠해요 · 🪣 채우기도 써 봐요</div>`;
  if (t.mode === 'trace') {
    h += `<label class="opwrap" title="도안 진하기"><span>흐리게</span><input type="range" id="guide-op" min="8" max="95" value="${Math.round(guideOp(t) * 100)}"><span>진하게</span></label>`;
    h += `<button data-a="eye">${t.hidden ? '👀 보기' : '🙈 숨기기'}</button>`;
    h += `<button data-a="tocolor" class="pink">🖍️ 색칠하기로</button>`;
  }
  h += `<button data-a="remove" title="도안 빼기">✕</button>`;
  sb.innerHTML = h; sb.classList.remove('hidden');
}
$('#stepbar').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const t = doc.tpl, a = b.dataset.a;
  if (a === 'prev') t.step = Math.max(0, t.step - 1);
  else if (a === 'next') { t.step++; t.hidden = false; sound('pop'); }
  else if (a === 'done') { t.hidden = true; sound('yay'); toast('와! 정말 잘 그렸어요 🎉'); }
  else if (a === 'eye') t.hidden = !t.hidden;
  else if (a === 'tocolor') { await traceToColor(); return; }
  else if (a === 'remove') {
    const ok = await modal('<h2>도안을 뺄까요?</h2><p>내가 그린 그림은 그대로 남아요.</p>', [{ label: '아니요', value: null, cls: 'gray' }, { label: '뺄래요', value: 1, cls: 'pink' }]);
    if (!ok) return;
    if (t.kind === 'mine') {                     // 내가 그린 선은 그림으로 되돌려 놓기
      px.save(); px.globalCompositeOperation = 'destination-over'; px.drawImage(cvLine, 0, 0); px.restore();
      finishChange([0, 0, doc.w, doc.h]);
    }
    doc.tpl = null;
  }
  markDirty(); await renderTemplate();
});

$('#stepbar').addEventListener('input', e => {
  if (e.target.id !== 'guide-op' || !doc.tpl) return;
  doc.tpl.op = e.target.value / 100; doc.tpl.hidden = false;
  applyGuideOpacity(); markDirty();
  const eye = $('#stepbar [data-a="eye"]'); if (eye) eye.textContent = '🙈 숨기기';
});

/* 따라 그리기 → 색칠하기: 아이가 그린 선을 맨 위 '선' 층으로 올려서 채우기 벽으로 사용 */
async function traceToColor() {
  const d = px.getImageData(0, 0, doc.w, doc.h).data;
  let ink = 0;
  for (let i = 3; i < d.length; i += 64) if (d[i] > 100 && ++ink > 40) break;
  if (ink <= 40) { toast('먼저 흐린 선을 따라 그려 주세요 ✏️'); return; }
  const ok = await modal('<h2>🖍️ 색칠하기로 바꿀까요?</h2><p>하린이가 그린 선이 맨 위로 올라가서<br>색칠해도 선이 가려지지 않아요.<br>흐린 도안은 사라져요.</p>',
    [{ label: '아니요', value: null, cls: 'gray' }, { label: '바꿀래요', value: 1, cls: 'pink' }]);
  if (!ok) return;
  doc.photo = await toBlob(cvPaint);
  doc.tpl = { kind: 'mine', mode: 'color', step: 0, hidden: false };
  px.clearRect(0, 0, doc.w, doc.h); bx.clearRect(0, 0, doc.w, doc.h);
  U.undo = []; U.redo = []; U.bytes = 0; updateUndoBtns();
  await renderTemplate();
  selectTool('fill'); markDirty(); sound('yay');
  toast('🪣 선 안쪽을 눌러서 색칠해 봐요');
}

/* =========================================================
   저장 (IndexedDB: meta = 목록/썸네일, data = 그림 원본)
   ========================================================= */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('harin-canvas', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const n of ['meta', 'data', 'mytpl']) if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      if (!this.db) return rej(new Error('no db'));
      const t = this.db.transaction(store, mode), s = t.objectStore(store), q = fn(s);
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
    });
  },
  put(store, v) { return this.tx(store, 'readwrite', s => s.put(v)); },
  get(store, id) { return this.tx(store, 'readonly', s => s.get(id)); },
  del(store, id) { return this.tx(store, 'readwrite', s => s.delete(id)); },
  async allMeta() { const a = (await this.tx('meta', 'readonly', s => s.getAll())) || []; return a.sort((x, y) => y.updated - x.updated); },
};
let dirty = false, saveTimer = null, saving = Promise.resolve();
function markDirty() { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 1500); }
const toBlob = (cv, type = 'image/png', q) => new Promise(res => cv.toBlob(res, type, q));
function composite(withLine = true) {
  const cv = mk(doc.w, doc.h), c = cv.getContext('2d');
  c.drawImage(cvBg, 0, 0); c.drawImage(cvPaint, 0, 0); if (withLine) c.drawImage(cvLine, 0, 0);
  return cv;
}
function saveNow() {
  clearTimeout(saveTimer);
  if (!dirty || !doc || !DB.db) return saving;
  dirty = false;
  const d = doc, meta = { id: d.id, w: d.w, h: d.h, paper: d.paper, tpl: d.tpl, created: d.created, updated: Date.now() };
  const full = composite(), tw = 360, th = Math.round(tw * d.h / d.w), tc = mk(tw, th);
  tc.getContext('2d').drawImage(full, 0, 0, tw, th);
  const pPaint = toBlob(cvPaint), pThumb = toBlob(tc, 'image/jpeg', .82);
  saving = saving.then(async () => {
    try {
      const [paint, thumb] = await Promise.all([pPaint, pThumb]);
      await DB.put('data', { id: d.id, paint, photo: d.photo || null });
      await DB.put('meta', { ...meta, thumb });
      localStorage.setItem('harin_last', d.id);
    } catch (err) { console.warn('save failed', err); }
  });
  return saving;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', () => saveNow());

async function openDoc(id) {
  await saveNow();
  const meta = await DB.get('meta', id), data = await DB.get('data', id);
  if (!meta) return false;
  setupDoc(meta);
  doc.photo = data && data.photo || null;
  if (data && data.paint) { const im = await blobImg(data.paint); px.drawImage(im, 0, 0); bx.drawImage(im, 0, 0); }
  localStorage.setItem('harin_last', id);
  await renderTemplate();
  return true;
}
async function createDoc(o) {
  await saveNow();
  const land = o.orient !== 'p', now = Date.now();
  setupDoc({ id: uid(), w: land ? 1920 : 1200, h: land ? 1200 : 1920, paper: o.paper || 'white', tpl: o.tpl || null, created: now, updated: now });
  doc.photo = o.photo || null;
  await renderTemplate();
  if (o.tpl) markDirty();
}

/* =========================================================
   UI: 도구 / 팔레트 / 슬라이더
   ========================================================= */
function buildTools() {
  let h = '';
  for (const p of PENS) h += `<button class="tool" data-tool="${p.id}"><canvas width="140" height="64"></canvas><span>${p.name}</span></button>`;
  h += '<div class="tools-sep"></div>';
  for (const t of TOOLS) h += `<button class="tool" data-tool="${t.id}"><div class="ico">${t.id === 'stamp' ? P.stamp : t.ico}</div><span>${t.name}</span></button>`;
  $('#tools').innerHTML = h;
  $('#tools').addEventListener('click', e => {
    const b = e.target.closest('.tool'); if (!b) return;
    const id = b.dataset.tool;
    const again = P.tool === id;
    selectTool(id);
    if (id === 'stamp' || id === 'shape') { if (again && !$('#subopts').classList.contains('hidden')) closeSubopts(); else openSubopts(id); }
    else closeSubopts();
  });
  renderPenPreviews();
}
function selectTool(id) {
  P.tool = id; if (PEN[id]) P.lastPen = id; savePrefs();
  $$('#tools .tool').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
  syncSliders(); updateSizePreview();
}
function runStroke(ctx, pen, pts, w, color) {
  const st = newState(); let last = pts[0];
  pen.draw(ctx, last, last, last, w, st, color);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1], p = pts[i], mid = { x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 };
    ctx.save(); pen.draw(ctx, last, prev, mid, w, st, color); ctx.restore();
    st.dist += Math.hypot(mid.x - last.x, mid.y - last.y) * 4; last = mid;
  }
}
function renderPenPreviews() {
  $$('#tools .tool canvas').forEach(cv => {
    const pen = PEN[cv.parentElement.dataset.tool], x = cv.getContext('2d');
    x.clearRect(0, 0, cv.width, cv.height);
    const pts = [];
    for (let i = 0; i <= 28; i++) { const t = i / 28; pts.push({ x: 16 + t * (cv.width - 32), y: cv.height / 2 + Math.sin(t * PI2) * cv.height * .2 }); }
    const tmp = mk(cv.width, cv.height), tc = tmp.getContext('2d');
    const col = P.color.toLowerCase() === '#ffffff' ? '#dddddd' : P.color;
    runStroke(tc, pen, pts, pen.id === 'pattern' || pen.id === 'bubble' ? 9 : 12, col);
    x.globalAlpha = pen.alpha; x.drawImage(tmp, 0, 0); x.globalAlpha = 1;
  });
}

function openSubopts(id) {
  const box = $('#subopts');
  if (id === 'stamp') {
    box.innerHTML = '<h3>스티커 고르기</h3>' + STAMPS.map(s => `<button data-stamp="${s}" class="${s === P.stamp ? 'on' : ''}">${s}</button>`).join('');
  } else {
    box.innerHTML = '<h3>도형 고르기</h3>' + SHAPES.map(([k, n, ico]) => `<button class="txt ${k === P.shape ? 'on' : ''}" data-shape="${k}">${ico} ${n}</button>`).join('') +
      `<button class="txt ${P.shapeFill ? '' : 'on'}" data-fill="0">○ 선만</button><button class="txt ${P.shapeFill ? 'on' : ''}" data-fill="1">● 꽉 채우기</button>`;
  }
  box.classList.remove('hidden');
}
function closeSubopts() { $('#subopts').classList.add('hidden'); }
$('#subopts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.stamp) { P.stamp = b.dataset.stamp; $('#tools [data-tool="stamp"] .ico').textContent = P.stamp; closeSubopts(); }
  if (b.dataset.shape) { P.shape = b.dataset.shape; closeSubopts(); }
  if (b.dataset.fill) { P.shapeFill = b.dataset.fill === '1'; openSubopts('shape'); }
  savePrefs();
});

function buildPalette() {
  $('#swatches').innerHTML = PALETTE.map(c => `<button class="sw" data-c="${c}" style="background:${c}"></button>`).join('');
  $('#swatches').addEventListener('click', e => { const b = e.target.closest('.sw'); if (b) setColor(b.dataset.c); });
  $('#recent').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setColor(b.dataset.c); });
  $('#b-more-color').addEventListener('click', colorPicker);
  $('#cur-color').addEventListener('click', colorPicker);
  syncColorUI();
}
function setColor(c) {
  c = c.toLowerCase();
  P.color = c;
  P.recent = [c, ...P.recent.filter(x => x !== c)].slice(0, 8);
  savePrefs(); syncColorUI(); renderPenPreviews(); updateSizePreview();
  if (!PEN[P.tool] && !['fill', 'shape', 'stamp'].includes(P.tool)) selectTool(P.lastPen);
}
function syncColorUI() {
  $('#cur-color').style.background = P.color;
  $$('#swatches .sw').forEach(b => b.classList.toggle('on', b.dataset.c === P.color));
  const rc = P.recent.slice(0, isPortrait() ? 4 : 8);
  $('#recent').innerHTML = rc.map(c => `<button data-c="${c}" style="background:${c}" class="${c === P.color ? 'on' : ''}"></button>`).join('');
}

/* 드래그 슬라이더 (가로/세로 자동) */
const SL = {
  size: { el: $('#sl-size'), get: () => P.tool === 'eraser' ? P.eraserSize : P.size, set: v => { if (P.tool === 'eraser') P.eraserSize = v; else P.size = v; }, toT: v => Math.sqrt((v - 1) / 99), fromT: t => Math.round(1 + 99 * t * t) },
  op: { el: $('#sl-op'), get: () => P.opacity, set: v => { P.opacity = v; }, toT: v => (v - 10) / 90, fromT: t => Math.round(10 + 90 * t) },
};
function syncSliders() {
  for (const s of Object.values(SL)) {
    const r = s.el.getBoundingClientRect();
    s.el.classList.toggle('v', r.height > r.width); s.el.classList.toggle('h', !(r.height > r.width));
    s.el.style.setProperty('--t', clamp(s.toT(s.get()), 0, 1));
  }
}
for (const s of Object.values(SL)) {
  const upd = e => {
    const r = s.el.getBoundingClientRect(), vert = r.height > r.width;
    const t = vert ? 1 - (e.clientY - r.top - 20) / (r.height - 40) : (e.clientX - r.left - 20) / (r.width - 40);
    s.set(s.fromT(clamp(t, 0, 1))); syncSliders(); updateSizePreview(); savePrefs();
  };
  s.el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    try { wrap.releasePointerCapture(e.pointerId); } catch { }
    try { s.el.setPointerCapture(e.pointerId); } catch { }
    s.drag = true; upd(e);
  });
  s.el.addEventListener('pointermove', e => { if (s.drag && e.buttons) upd(e); else s.drag = false; });
  s.el.addEventListener('lostpointercapture', () => { s.drag = false; });
  s.el.addEventListener('pointerup', () => { s.drag = false; });
  s.el.addEventListener('pointercancel', () => { s.drag = false; });
}
function updateSizePreview() {
  const cv = $('#size-prev'), x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height);
  if (!doc) return;
  const erase = P.tool === 'eraser';
  const screenPx = brushSize(erase) * V.base * V.zoom * (erase ? 1.3 : 1);
  const cssW = cv.getBoundingClientRect().width || 80, k = cv.width / cssW;
  const r = clamp(screenPx * k / 2, 1.5, cv.width / 2 - 6);
  x.beginPath(); x.arc(cv.width / 2, cv.height / 2, r, 0, PI2);
  if (erase) { x.setLineDash([8, 6]); x.lineWidth = 4; x.strokeStyle = '#999'; x.stroke(); }
  else { x.globalAlpha = P.opacity / 100; x.fillStyle = P.color; x.fill(); x.globalAlpha = 1; if (P.color === '#ffffff') { x.lineWidth = 2; x.strokeStyle = '#ccc'; x.stroke(); } }
  x.fillStyle = '#4a3b52'; x.font = 'bold 26px sans-serif'; x.textAlign = 'right'; x.textBaseline = 'bottom';
  x.fillText(erase ? P.eraserSize : P.size, cv.width - 8, cv.height - 4);
}

/* =========================================================
   모달 / 토스트 / 소리
   ========================================================= */
function modal(html, buttons = []) {
  return new Promise(res => {
    const m = $('#modal'), box = $('.box', m);
    box.innerHTML = html + (buttons.length ? '<div class="mbtns">' + buttons.map((b, i) => `<button class="mbtn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('') + '</div>' : '');
    m.classList.remove('hidden');
    const close = v => { m.classList.add('hidden'); box.onclick = null; m.onclick = null; res(v); };
    box.onclick = ev => { const bt = ev.target.closest('.mbtn'); if (bt) close(buttons[+bt.dataset.i].value); };
    m.onclick = ev => { if (ev.target === m) close(null); };
  });
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }
let actx;
function sound(kind) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'yay' ? [523, 659, 784, 1047] : [660];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * .09;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.18, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .18);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + .2);
    });
  } catch { }
}

/* =========================================================
   화면: 새 그림 / 내 그림 / 도안 / 색 만들기 / 저장 / 설정
   ========================================================= */
async function newDrawingFlow() {
  let sel = P.paper, orient = isPortrait() ? 'p' : 'l';
  const pr = modal(`<h2>새 그림 ✨</h2><div class="papers">${PAPERS.map(p => `<button class="paper ${p.id === sel ? 'on' : ''}" data-id="${p.id}"><canvas width="200" height="132"></canvas><span>${p.name}</span></button>`).join('')}</div>
    <div class="orients"><button data-o="l" class="${orient === 'l' ? 'on' : ''}">▭ 가로</button><button data-o="p" class="${orient === 'p' ? 'on' : ''}">▯ 세로</button></div>`,
    [{ label: '취소', value: null, cls: 'gray' }, { label: '시작! ✨', value: 1, cls: 'pink' }]);
  const box = $('#modal .box');
  $$('.paper', box).forEach(b => drawPaper($('canvas', b).getContext('2d'), 200, 132, b.dataset.id));
  $('.papers', box).onclick = e => { const b = e.target.closest('.paper'); if (!b) return; sel = b.dataset.id; $$('.paper', box).forEach(x => x.classList.toggle('on', x === b)); };
  $('.orients', box).onclick = e => { const b = e.target.closest('button'); if (!b) return; orient = b.dataset.o; $$('.orients button', box).forEach(x => x.classList.toggle('on', x === b)); };
  if (!await pr) return;
  P.paper = sel; savePrefs();
  await createDoc({ paper: sel, orient });
}

const ov = $('#overlay');
let ovURLs = [];
function closeOverlay() { ov.classList.add('hidden'); ov.innerHTML = ''; ovURLs.forEach(u => URL.revokeObjectURL(u)); ovURLs = []; }

async function openGallery() {
  await saveNow();
  let list = [];
  try { list = await DB.allMeta(); } catch { }
  ovURLs.forEach(u => URL.revokeObjectURL(u)); ovURLs = [];
  const fmt = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  ov.innerHTML = `<div class="ov-head"><h2>📁 내 그림 (${list.length})</h2><button class="ov-close" data-a="close">✕</button></div>
    <div class="grid"><button class="card new" data-a="new">＋<span class="nm">새 그림</span></button>
    ${list.map(m => { const u = m.thumb ? URL.createObjectURL(m.thumb) : ''; if (u) ovURLs.push(u); return `<div class="card thumb" data-id="${m.id}"><img src="${u}" alt=""><span class="sub">${fmt(m.updated)}${m.id === doc.id ? ' · 지금 그림' : ''}</span><button class="del" data-del="${m.id}">🗑</button></div>`; }).join('')}
    ${list.length ? '' : '<div class="empty">아직 그림이 없어요. 첫 그림을 그려 볼까요?</div>'}</div>`;
  ov.classList.remove('hidden');
  ov.onclick = async e => {
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      const ok = await modal('<h2>이 그림을 지울까요?</h2><p>지우면 다시 볼 수 없어요.</p>', [{ label: '아니요', value: null, cls: 'gray' }, { label: '지울래요', value: 1, cls: 'pink' }]);
      if (!ok) return;
      const id = del.dataset.del;
      await DB.del('meta', id); await DB.del('data', id);
      if (id === doc.id) { dirty = false; await createDoc({ paper: P.paper, orient: isPortrait() ? 'p' : 'l' }); }
      openGallery(); return;
    }
    const a = e.target.closest('[data-a]');
    if (a && a.dataset.a === 'close') { closeOverlay(); return; }
    if (a && a.dataset.a === 'new') { closeOverlay(); newDrawingFlow(); return; }
    const card = e.target.closest('.card[data-id]');
    if (card) { closeOverlay(); if (card.dataset.id !== doc.id) await openDoc(card.dataset.id); }
  };
}

/* ---- 내 도안함: 태블릿 안(IndexedDB)에만 저장되는 개인 도안. 저장소(GitHub)에는 올라가지 않음 ---- */
const MY = '⭐ 내 도안';
let tplCat = null;
async function myTplList() { try { return ((await DB.tx('mytpl', 'readonly', s => s.getAll())) || []).sort((a, b) => a.created - b.created); } catch { return []; } }

/* 흰 여백 잘라내고 최대 1600px로 줄이기 */
function trimToBlob(src, sw, sh) {
  const k = Math.min(1, 1600 / Math.max(sw, sh));
  const cv = mk(Math.round(sw * k), Math.round(sh * k)), c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(src, 0, 0, cv.width, cv.height);
  const d = c.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const j = (y * W + x) * 4;
    if (d[j] * .3 + d[j + 1] * .59 + d[j + 2] * .11 < 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return toBlob(cv, 'image/jpeg', .9);
  const pad = Math.round(Math.max(W, H) * .02);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad); y1 = Math.min(H, y1 + pad);
  const out = mk(x1 - x0, y1 - y0); out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return toBlob(out, 'image/jpeg', .9);
}
let pdfjs = null;
async function loadPdfJs() {
  if (!pdfjs) {
    pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url ?? location.href).href;
  }
  return pdfjs;
}
async function importFiles(files) {
  let n = 0;
  const save = async (blob, name) => { await DB.put('mytpl', { id: uid(), name, img: blob, created: Date.now() + n }); n++; };
  for (const f of files) {
    const base = f.name.replace(/\.[^.]+$/, '');
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        const lib = await loadPdfJs();
        const pdf = await lib.getDocument({ data: await f.arrayBuffer() }).promise;
        for (let i = 1; i <= pdf.numPages; i++) {
          toast(`📄 ${i} / ${pdf.numPages} 쪽 가져오는 중…`);
          const page = await pdf.getPage(i), vp0 = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: 1800 / Math.max(vp0.width, vp0.height) });
          const cv = mk(Math.ceil(vp.width), Math.ceil(vp.height)), c = cv.getContext('2d');
          c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
          await page.render({ canvasContext: c, viewport: vp }).promise;
          await save(await trimToBlob(cv, cv.width, cv.height), `${base} ${i}`);
        }
      } else {
        const im = await blobImg(f);
        await save(await trimToBlob(im, im.width, im.height), base);
      }
    } catch (err) { console.warn(err); toast(`${f.name} 은(는) 열 수 없어요`); }
  }
  return n;
}
async function useImageTemplate(blob, title) {
  const url = URL.createObjectURL(blob), im = await blobImg(blob);
  const mode = await modal(`<h2>${title}</h2><img class="exp" src="${url}"><p>어떻게 할까요?</p>`,
    [{ label: '🖍️ 색칠하기', value: 'color', cls: 'pink' }, { label: '✏️ 흐리게 깔고 따라 그리기', value: 'trace', cls: 'pink' }, { label: '취소', value: null, cls: 'gray' }]);
  URL.revokeObjectURL(url);
  if (!mode) return;
  closeOverlay();
  toast('도안을 펼치고 있어요…');
  await createDoc({ paper: 'white', orient: im.width >= im.height ? 'l' : 'p', tpl: { kind: 'photo', mode, step: 0, hidden: false }, photo: blob });
  selectTool(mode === 'color' ? 'fill' : P.lastPen);
  if (mode === 'color') toast('🪣 채우기로 쓱쓱 색칠해 봐요');
}

async function openTemplates() {
  const mine = await myTplList();
  if (!tplCat) tplCat = mine.length ? MY : TEMPLATE_CATS[0];
  const render = async () => {
    ovURLs.forEach(u => URL.revokeObjectURL(u)); ovURLs = [];
    let grid;
    if (tplCat === MY) {
      const items = await myTplList();
      grid = `<button class="card photo" data-a="import"><span class="big">📥</span><span class="nm">도안 추가하기</span><span class="sub">색칠공부 PDF·그림·사진을<br>한 번에 여러 개 넣을 수 있어요</span></button>` +
        items.map(m => { const u = URL.createObjectURL(m.img); ovURLs.push(u); return `<div class="card" data-my="${m.id}"><img src="${u}" alt=""><span class="nm">${m.name}</span><button class="del" data-mydel="${m.id}">🗑</button></div>`; }).join('');
    } else {
      grid = TEMPLATES.filter(t => t.cat === tplCat).map(t => `<button class="card" data-tpl="${t.id}"><img src="${svgURL(tplSVG(t, t.steps.length - 1))}" alt=""><span class="nm">${t.name}</span><span class="sub">${t.steps.length}단계 따라 그리기</span></button>`).join('');
    }
    ov.innerHTML = `<div class="ov-head"><h2>📚 도안 고르기</h2><button class="ov-close" data-a="close">✕</button></div>
      <div class="tabs">${[MY, ...TEMPLATE_CATS].map(c => `<button data-cat="${c}" class="${c === tplCat ? 'on' : ''}">${c}</button>`).join('')}</div>
      <div class="grid">${grid}</div>`;
  };
  await render();
  ov.classList.remove('hidden');
  ov.onclick = async e => {
    const cat = e.target.closest('[data-cat]'); if (cat) { tplCat = cat.dataset.cat; await render(); return; }
    const a = e.target.closest('[data-a]');
    if (a && a.dataset.a === 'close') { closeOverlay(); return; }
    if (a && a.dataset.a === 'import') {
      const inp = $('#file-photo'); inp.value = '';
      inp.onchange = async () => {
        const files = [...inp.files]; if (!files.length) return;
        const n = await importFiles(files);
        toast(n ? `도안 ${n}개를 넣었어요! ⭐` : '넣은 도안이 없어요');
        if (!ov.classList.contains('hidden')) await render();
      };
      inp.click(); return;
    }
    const del = e.target.closest('[data-mydel]');
    if (del) {
      e.stopPropagation();
      const ok = await modal('<h2>이 도안을 뺄까요?</h2><p>도안함에서만 빠지고, 그린 그림은 남아요.</p>', [{ label: '아니요', value: null, cls: 'gray' }, { label: '뺄래요', value: 1, cls: 'pink' }]);
      if (ok) { await DB.del('mytpl', del.dataset.mydel); await render(); }
      return;
    }
    const my = e.target.closest('[data-my]');
    if (my) { const rec = await DB.get('mytpl', my.dataset.my); if (rec) await useImageTemplate(rec.img, rec.name); return; }
    const c = e.target.closest('[data-tpl]'); if (!c) return;
    const T = tplById(c.dataset.tpl);
    const mode = await modal(`<h2>${T.name}</h2><img class="tplbig" src="${svgURL(tplSVG(T, T.steps.length - 1))}"><p>어떻게 할까요?</p>`,
      [{ label: '🖍️ 색칠하기', value: 'color', cls: 'pink' }, { label: `✏️ 따라 그리기 (${T.steps.length}단계)`, value: 'trace', cls: 'pink' }, { label: '취소', value: null, cls: 'gray' }]);
    if (!mode) return;
    closeOverlay();
    await createDoc({ paper: 'white', orient: isPortrait() ? 'p' : 'l', tpl: { kind: 'builtin', id: T.id, mode, step: 0, hidden: false } });
    if (mode === 'color') { selectTool('fill'); toast('🪣 채우기로 쓱쓱 색칠해 봐요'); }
    else { selectTool(P.lastPen); toast('분홍색 선을 따라 그려요 ✏️'); }
  };
}

async function colorPicker() {
  let [h, s, v] = hexToHsv(P.color);
  const pr = modal(`<h2>🎨 색 만들기</h2><div class="cp"><canvas id="cp-sv" width="560" height="300"></canvas><canvas id="cp-h" width="560" height="48"></canvas><div class="cp-prev"></div></div>`,
    [{ label: '취소', value: null, cls: 'gray' }, { label: '이 색 쓰기', value: 1, cls: 'pink' }]);
  const sv = $('#cp-sv'), hb = $('#cp-h'), prev = $('.cp-prev'), sc = sv.getContext('2d'), hc = hb.getContext('2d');
  const draw = () => {
    sc.fillStyle = hsvToHex(h, 1, 1); sc.fillRect(0, 0, 560, 300);
    let g = sc.createLinearGradient(0, 0, 560, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); sc.fillStyle = g; sc.fillRect(0, 0, 560, 300);
    g = sc.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); sc.fillStyle = g; sc.fillRect(0, 0, 560, 300);
    sc.lineWidth = 4; sc.strokeStyle = v > .5 ? '#000' : '#fff'; sc.beginPath(); sc.arc(s * 560, (1 - v) * 300, 14, 0, PI2); sc.stroke();
    for (let x = 0; x < 560; x++) { hc.fillStyle = `hsl(${x / 560 * 360},100%,50%)`; hc.fillRect(x, 0, 1, 48); }
    hc.lineWidth = 5; hc.strokeStyle = '#fff'; hc.strokeRect(h / 360 * 560 - 6, 2, 12, 44);
    prev.style.background = hsvToHex(h, s, v);
  };
  const bind = (cv, fn) => {
    const go = e => { const r = cv.getBoundingClientRect(); fn(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); draw(); };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); cv._d = 1; go(e); };
    cv.onpointermove = e => { if (cv._d) go(e); };
    cv.onpointerup = () => { cv._d = 0; };
  };
  bind(sv, (a, b) => { s = a; v = 1 - b; });
  bind(hb, a => { h = a * 359.9; if (s < .05) s = 1; if (v < .05) v = 1; });
  draw();
  if (await pr) setColor(hsvToHex(h, s, v));
}

async function exportImage() {
  await saveNow();
  const blob = await toBlob(composite()), url = URL.createObjectURL(blob);
  const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const name = `하린이의캔버스_${stamp}.png`, file = new File([blob], name, { type: 'image/png' });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  const r = await modal(`<h2>💾 사진으로 저장</h2><img class="exp" src="${url}">`,
    [{ label: '📥 태블릿에 저장', value: 'dl', cls: 'pink' }, ...(canShare ? [{ label: '📤 보내기', value: 'share' }] : []), { label: '닫기', value: null, cls: 'gray' }]);
  if (r === 'dl') { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('저장했어요! (갤러리 > Download)'); }
  else if (r === 'share') { try { await navigator.share({ files: [file], title: '하린이의 캔버스' }); } catch { } }
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function openSettings() {
  let est = '';
  try { const e = await navigator.storage.estimate(); est = `${(e.usage / 1048576).toFixed(1)}MB 사용 중`; } catch { }
  const row = (k, t, s) => `<div class="setrow"><div>${t}<small>${s}</small></div><button class="toggle ${P[k] ? 'on' : ''}" data-k="${k}"></button></div>`;
  const pr = modal(`<h2>⚙️ 설정</h2>
    ${row('penOnly', '펜으로만 그리기', '켜면 손바닥·손가락이 닿아도 그려지지 않아요 (두 손가락으로 확대·이동)')}
    ${row('pressure', '펜 누르는 힘 쓰기', '세게 누르면 굵게, 살살 누르면 가늘게')}
    <div class="setrow"><div>홈 화면에 앱 추가<small>크롬 메뉴(⋮) → “홈 화면에 추가” 또는 “앱 설치”</small></div><button class="mbtn hidden" id="b-install">설치</button></div>
    <div class="ver">하린이의 캔버스 v${VERSION} · ${est}</div>`, [{ label: '닫기', value: 1, cls: 'pink' }]);
  const box = $('#modal .box');
  if (deferredInstall) { const b = $('#b-install', box); b.classList.remove('hidden'); b.onclick = () => { deferredInstall.prompt(); deferredInstall = null; b.classList.add('hidden'); }; }
  $$('.toggle', box).forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); P[b.dataset.k] = !P[b.dataset.k]; b.classList.toggle('on', P[b.dataset.k]); savePrefs(); }));
  await pr;
}
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

/* 상단 버튼 */
const SYM_LABEL = ['대칭 끔', '좌우 대칭', '네 방향'];
function syncSym() {
  $('#b-sym span').textContent = SYM_LABEL[P.sym];
  $('#b-sym').classList.toggle('on', P.sym > 0);
  $('#sym-guide').className = P.sym === 1 ? 'x' : P.sym === 2 ? 'xy' : '';
}
$('#b-sym').onclick = () => { P.sym = (P.sym + 1) % 3; savePrefs(); syncSym(); toast(['대칭 그리기 끔', '🦋 좌우가 똑같이 그려져요', '✨ 네 방향으로 똑같이 그려져요'][P.sym]); };
$('#b-undo').onclick = undo;
$('#b-redo').onclick = redo;
$('#b-fit').onclick = () => fitBoard(true);
$('#b-gallery').onclick = openGallery;
$('#b-tpl').onclick = openTemplates;
$('#b-new').onclick = newDrawingFlow;
$('#b-save').onclick = exportImage;
$('#b-set').onclick = openSettings;
$('#b-clear').onclick = async () => {
  const ok = await modal('<h2>그림을 다 지울까요?</h2><p>실수로 지웠다면 ↶ 뒤로 버튼으로 되살릴 수 있어요.</p>', [{ label: '아니요', value: null, cls: 'gray' }, { label: '다 지울래요', value: 1, cls: 'pink' }]);
  if (!ok) return;
  px.clearRect(0, 0, doc.w, doc.h); finishChange([0, 0, doc.w, doc.h]);
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
});
let resizeRaf;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => { fitBoard(true); syncSliders(); syncColorUI(); });
});

/* =========================================================
   시작
   ========================================================= */
async function init() {
  buildTools(); buildPalette(); syncSym();
  selectTool(P.tool);
  let opened = false;
  try {
    await DB.open();
    const last = localStorage.getItem('harin_last');
    if (last) opened = await openDoc(last);
    if (!opened) { const all = await DB.allMeta(); if (all.length) opened = await openDoc(all[0].id); }
  } catch (err) { console.warn('db', err); }
  if (!opened) await createDoc({ paper: P.paper, orient: isPortrait() ? 'p' : 'l' });
  syncSliders();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}
init();
