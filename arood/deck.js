'use strict';
/* =====================================================================
   محرّك الشرائح: كل شريحة تُبنى قائمةَ عناصر (مستطيل، دائرة، خط، نص)
   بالإنش على مقاس 13.333×7.5، فتُرسم في المعاينة HTML وتُصدَّر PowerPoint
   من القائمة نفسها؛ فما تراه هو ما في الملف.
   ===================================================================== */
const SW = 13.333, SH = 7.5, IN = 96;
const PALS = {
  green: { name: 'أخضر', a: '#0F5E4A', a2: '#C9A227', s: '#E8F3EE' },
  red: { name: 'أحمر', a: '#8E1B1B', a2: '#D9A441', s: '#FBECEB' },
  blue: { name: 'أزرق', a: '#123C7A', a2: '#2A9FD6', s: '#E8F0FB' },
  purple: { name: 'بنفسجي', a: '#4A1F74', a2: '#E0699A', s: '#F3ECF9' },
  brown: { name: 'بنّي', a: '#6B3E12', a2: '#D4A62A', s: '#F8F0E1' },
  teal: { name: 'فيروزي', a: '#00695C', a2: '#FF8A50', s: '#E3F4F1' },
  navy: { name: 'كحلي', a: '#1A2A4F', a2: '#E0A82E', s: '#ECEFF6' },
  rose: { name: 'وردي', a: '#AD1457', a2: '#7B3FA0', s: '#FCEBF2' }
};
const PAL_ORDER = ['green', 'navy', 'red', 'teal', 'purple', 'blue', 'brown', 'rose'];
const CYC = ['#C62828', '#1565C0', '#2E7D32', '#D9822B', '#6A1B9A', '#00838F'];
const FONTS = {
  Arial: { name: 'Arial — يعمل في كل الأجهزة', css: '"Noto Sans Arabic",Arial,sans-serif' },
  'Sakkal Majalla': { name: 'Sakkal Majalla — ويندوز', css: '"Noto Naskh Arabic","Sakkal Majalla",serif' },
  'Traditional Arabic': { name: 'Traditional Arabic — ويندوز', css: '"Amiri","Traditional Arabic",serif' },
  Tahoma: { name: 'Tahoma', css: '"Noto Sans Arabic",Tahoma,sans-serif' }
};
const hex = c => String(c).replace('#', '').toUpperCase();
function mix(c1, c2, t) { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const a = p(c1), b = p(c2); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase(); }
const AR2 = n => String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

/* ---------- عناصر ---------- */
const R = (x, y, w, h, fill, o) => Object.assign({ k: 'rect', x, y, w, h, fill }, o || {});
const RR = (x, y, w, h, fill, o) => Object.assign({ k: 'round', x, y, w, h, fill, r: 0.14 }, o || {});
const OV = (x, y, w, h, fill, o) => Object.assign({ k: 'oval', x, y, w, h, fill }, o || {});
const LN = (x, y, w, h, color, lw) => ({ k: 'line', x, y, w, h, color, lw: lw || 1.5 });
const TX = (x, y, w, h, t, o) => Object.assign({ k: 'text', x, y, w, h, t: String(t ?? ''), size: 20, color: '#222222', align: 'right', valign: 'top' }, o || {});

/* ---------- قياس النص ---------- */
const PAD = 0.06; // هامش داخلي بالإنش (يُصدَّر 4.3 نقطة)
function runs(t) { // **غامق**، ==مميَّز==، {r:أحمر}
  const out = []; const re = /\*\*(.+?)\*\*|==(.+?)==|\{(r|g|b|o|pu|t)[:：]([^{}]+?)\}/g; let i = 0, m;
  const C = { r: '#C62828', g: '#2E7D32', b: '#1565C0', o: '#D9822B', pu: '#8E24AA', t: '#00897B' };
  t = String(t).replace(/صلى الله عليه وسلم(?!\S)/g, 'ﷺ');
  while ((m = re.exec(t))) { if (m.index > i) out.push({ t: t.slice(i, m.index) }); if (m[1]) out.push({ t: m[1], b: 1 }); else if (m[2]) out.push({ t: m[2], b: 1, hl: 1 }); else out.push({ t: m[4], b: 1, c: C[m[3]] }); i = re.lastIndex; }
  if (i < t.length) out.push({ t: t.slice(i) });
  return out;
}
const plainT = t => runs(t).map(r => r.t).join('');
function runsHTML(t, hl) { return runs(t).map(r => { const s = esc(r.t).replace(/\n/g, '<br>'); return r.b ? `<b style="${r.c ? 'color:' + r.c : r.hl ? 'color:' + hl : ''}">${s}</b>` : s; }).join(''); }
let MEAS = null, FIT_CACHE = new Map();
function measEl() { if (!MEAS) { MEAS = document.createElement('div'); MEAS.style.cssText = 'position:fixed;left:-30000px;top:0;visibility:hidden;direction:rtl;line-height:1.32;white-space:normal;word-wrap:break-word'; document.body.appendChild(MEAS); } return MEAS; }
function fits(t, w, h, pt, o) {
  const m = measEl(); m.style.width = ((w - 2 * PAD) * IN) + 'px'; m.style.fontSize = (pt * 96 / 72) + 'px';
  m.style.fontWeight = o.bold ? '700' : '400'; m.style.fontFamily = fontCSS(o.font);
  m.innerHTML = runsHTML(t, '#000');
  return m.scrollHeight <= (h - 2 * PAD) * IN + 0.5 && m.scrollWidth <= (w - 2 * PAD) * IN + 1;
}
function fitSize(list, max, min, o) { // أكبر حجم يتّسع فيه كل نص في صندوقه
  o = o || {};
  const key = JSON.stringify([list.map(x => [x.t, +x.w.toFixed(2), +x.h.toFixed(2)]), max, min, o.bold, o.font, FONT()]);
  if (FIT_CACHE.has(key)) return FIT_CACHE.get(key);
  let lo = min, hi = max, best = min;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (list.every(x => !x.t || fits(x.t, x.w, x.h, mid, o))) { best = mid; lo = mid + 1; } else hi = mid - 1; }
  if (FIT_CACHE.size > 6000) FIT_CACHE.clear();
  FIT_CACHE.set(key, best); return best;
}
const FONT = () => (typeof ST !== 'undefined' && ST.font) || 'Arial';
const fontCSS = f => f === 'q' ? '"Amiri",serif' : (FONTS[FONT()] || FONTS.Arial).css;
// نص مضبوط في صندوقه
function FT(x, y, w, h, t, max, min, o) { o = o || {}; const size = fitSize([{ t, w, h }], max, min || 11, o); return TX(x, y, w, h, t, Object.assign({ size }, o)); }

/* ---------- التصاميم ---------- */
// كل تصميم: خلفية وزخارف، صندوق العنوان، منطقة المحتوى، وألوان البطاقات
const DESIGNS = [
  { id: 'academic', name: 'أكاديمي', ic: '🎓' }, { id: 'emerald', name: 'زمرّدي داكن', ic: '💎' }, { id: 'andalus', name: 'أندلسي', ic: '🕌' },
  { id: 'modern', name: 'عصري', ic: '▮' }, { id: 'split', name: 'مقسوم', ic: '◧' }, { id: 'circles', name: 'دوائر', ic: '◯' },
  { id: 'info', name: 'إنفوجرافيك', ic: '🎨' }, { id: 'manus', name: 'مخطوط', ic: '📜' }, { id: 'night', name: 'ليلي', ic: '🌙' }, { id: 'minimal', name: 'بسيط للطباعة', ic: '🖨️' }
];
const MIXES = [{ id: 'mixS', name: 'منوّع: كل باب بتصميم', ic: '🔀' }];
const MIX_SET = ['academic', 'modern', 'andalus', 'split', 'circles', 'info'];
function theme(d, P) {
  const dark = mix(P.a, '#000000', 0.55);
  const base = { d, P, bg: '#FFFFFF', fg: '#262626', muted: '#7A7A7A', title: P.a, tsize: 34, tfont: 'b', card: P.s, cardLine: null, cardFg: '#262626', badge: P.a, badgeFg: '#FFFFFF', accent: P.a2, hl: P.a, verse: '#FBE6C8', verseFg: '#3A2A14', tbx: { x: 0.6, y: 0.35, w: SW - 1.2, h: 0.95, align: 'right' }, body: { x: 0.6, y: 1.55, w: SW - 1.2, h: 5.35 }, deco: () => [], foot: null };
  const T = {
    academic: { tbx: { x: 0.6, y: 0.22, w: SW - 1.2, h: 0.95, align: 'right' }, title: '#FFFFFF',
      deco: () => [R(0, 0, SW, 1.32, P.a), R(0, 1.32, SW, 0.07, P.a2), R(0, SH - 0.32, SW, 0.32, P.s)] },
    emerald: { bg: dark, fg: '#F2F2F2', muted: '#C9D3CF', title: P.a2, card: mix(dark, '#FFFFFF', 0.12), cardFg: '#FFFFFF', badge: P.a2, badgeFg: dark, verse: mix(dark, '#C9A227', 0.25), verseFg: '#FFF3CF', hl: P.a2,
      tbx: { x: 0.9, y: 0.4, w: SW - 1.8, h: 0.9, align: 'center' }, body: { x: 0.9, y: 1.65, w: SW - 1.8, h: 5.15 },
      deco: () => [R(0.25, 0.25, SW - 0.5, SH - 0.5, null, { line: P.a2, lw: 1.25 }), R(0.36, 0.36, SW - 0.72, SH - 0.72, null, { line: mix(P.a2, dark, 0.5), lw: 0.75 }), R(SW / 2 - 0.8, 1.33, 1.6, 0.05, P.a2)] },
    andalus: { bg: '#FBF7EE', tbx: { x: 1.0, y: 0.45, w: SW - 2, h: 0.9, align: 'center' }, card: '#FFFFFF', cardLine: P.a2, body: { x: 1.0, y: 1.7, w: SW - 2, h: 5.0 },
      deco: () => [R(0.22, 0.22, SW - 0.44, SH - 0.44, null, { line: P.a2, lw: 2.25 }), R(0.34, 0.34, SW - 0.68, SH - 0.68, null, { line: P.a, lw: 0.75 }),
        TX(0.32, 0.26, 0.6, 0.55, '۞', { size: 26, color: P.a2, align: 'center', font: 'q' }), TX(SW - 0.92, 0.26, 0.6, 0.55, '۞', { size: 26, color: P.a2, align: 'center', font: 'q' }),
        TX(0.32, SH - 0.82, 0.6, 0.55, '۞', { size: 26, color: P.a2, align: 'center', font: 'q' }), TX(SW - 0.92, SH - 0.82, 0.6, 0.55, '۞', { size: 26, color: P.a2, align: 'center', font: 'q' }),
        R(SW / 2 - 2, 1.42, 1.55, 0.03, P.a2), OV(SW / 2 - 0.09, 1.345, 0.18, 0.18, P.a), R(SW / 2 + 0.45, 1.42, 1.55, 0.03, P.a2)] },
    modern: { tbx: { x: 0.6, y: 0.35, w: SW - 2.2, h: 0.95, align: 'right' }, card: '#F3F5F8', badge: P.a2, body: { x: 0.6, y: 1.65, w: SW - 2.2, h: 5.3 },
      deco: (s) => [R(SW - 1.15, 0, 1.15, SH, P.a), R(SW - 2.85, 1.33, 1.25, 0.08, P.a2), TX(SW - 1.15, 0.35, 1.15, 0.9, s.no ? AR2(s.no) : '', { size: 34, bold: 1, color: '#FFFFFF', align: 'center' }), OV(SW - 0.83, SH - 0.95, 0.5, 0.5, P.a2)] },
    split: { tbx: { x: SW - 4.15, y: 0.6, w: 3.6, h: 3.4, align: 'right', valign: 'middle' }, title: '#FFFFFF', tsize: 36, card: P.s, body: { x: 0.5, y: 0.6, w: SW - 5.2, h: 6.3 },
      deco: (s) => [R(SW - 4.45, 0, 4.45, SH, P.a), R(SW - 4.45, 0, 0.1, SH, P.a2), R(SW - 3.85, 4.25, 1.2, 0.07, P.a2), TX(SW - 4.15, SH - 1.4, 3.6, 0.8, s.no ? AR2(s.no) : '', { size: 30, bold: 1, color: mix(P.a, '#FFFFFF', 0.45), align: 'right' })] },
    circles: { card: P.s, badge: P.a, deco: () => [OV(-1.6, -1.9, 4.2, 4.2, P.a, { trans: 82 }), OV(SW - 2.0, SH - 2.2, 3.6, 3.6, P.a2, { trans: 78 }), OV(SW - 1.4, -0.7, 1.6, 1.6, P.a2, { trans: 85 })] },
    info: { tbx: { x: 0.8, y: 0.25, w: SW - 1.6, h: 1.0, align: 'center' }, title: '#FFFFFF', card: '#FFFFFF', cardLine: '#E4E4E4', body: { x: 0.6, y: 1.8, w: SW - 1.2, h: 5.15 }, colorful: true,
      deco: () => [RR(-0.3, -0.6, SW + 0.6, 2.05, P.a, { r: 0.6 }), OV(0.5, 0.35, 0.22, 0.22, P.a2), OV(0.85, 0.35, 0.22, 0.22, '#FFFFFF', { trans: 50 }), OV(SW - 0.75, 0.35, 0.22, 0.22, P.a2)] },
    manus: { bg: '#F4E7C8', fg: '#3B2A16', muted: '#7A6440', title: P.a, card: '#FBF3DF', cardLine: '#C9A86A', badge: '#8A6A2F', verse: '#EBD9AE', tbx: { x: 1.0, y: 0.45, w: SW - 2, h: 0.9, align: 'center' }, body: { x: 1.0, y: 1.65, w: SW - 2, h: 5.05 },
      deco: () => [R(0.28, 0.28, SW - 0.56, SH - 0.56, null, { line: '#8A6A2F', lw: 2 }), R(0.4, 0.4, SW - 0.8, SH - 0.8, null, { line: '#B8975A', lw: 0.75 }), TX(SW / 2 - 1, 1.2, 2, 0.4, '❁ ❁ ❁', { size: 12, color: '#8A6A2F', align: 'center' })] },
    night: { bg: '#0F172A', fg: '#E2E8F0', muted: '#94A3B8', title: P.a2, card: '#1E293B', cardFg: '#E2E8F0', badge: P.a2, badgeFg: '#0F172A', verse: '#3A2E14', verseFg: '#FDE68A', hl: P.a2,
      deco: () => [OV(-2.2, -2.6, 5.5, 5.5, P.a, { trans: 70 }), OV(SW - 1.5, SH - 1.4, 2.6, 2.6, P.a2, { trans: 85 }), R(0.6, 1.33, 1.4, 0.06, P.a2)] },
    minimal: { title: '#111111', card: '#F6F6F6', badge: '#111111', hl: '#111111', verse: '#F1F1F1', verseFg: '#111111', accent: '#111111',
      deco: () => [R(0.6, 1.33, SW - 1.2, 0.03, '#111111')] }
  };
  return Object.assign(base, T[d] || {});
}
function slideLook(dk, s, idx) {
  const L = lookOf(dk);
  const si = s.sec || 0;
  const d = L.d === 'mixS' ? MIX_SET[si % MIX_SET.length] : (DESIGNS.some(x => x.id === L.d) ? L.d : 'academic');
  const P = L.c === 'multi' ? PALS[PAL_ORDER[si % PAL_ORDER.length]] : (PALS[L.c] || PALS.green);
  return theme(d, P);
}
const lookOf = dk => Object.assign({ d: 'academic', c: 'green' }, (typeof ST !== 'undefined' && ST.look) || {}, dk.look || {});

/* ---------- تخطيطات المحتوى ---------- */
function titleEl(T, t) {
  const b = T.tbx;
  return FT(b.x, b.y, b.w, b.h, t, T.tsize, 18, { bold: 1, color: T.title, align: b.align, valign: b.valign || 'middle' });
}
function cardBox(T, x, y, w, h, i, o) {
  const fill = o && o.fill || T.card;
  const el = [RR(x, y, w, h, fill, { line: T.cardLine, lw: 1, r: 0.12 })];
  if (T.colorful) el.push(RR(x, y, w, 0.09, CYC[i % CYC.length], { r: 0.04 }));
  return el;
}
const badgeColor = (T, i) => T.colorful ? CYC[i % CYC.length] : T.badge;
function L_bullets(T, s, B, check) {
  const items = (s.items || []).slice(0, 7), n = Math.max(1, items.length);
  const gap = n > 5 ? 0.12 : 0.18, rh = (B.h - gap * (n - 1)) / n, bd = Math.min(0.55, rh * 0.62);
  const tw = B.w - bd - 0.55, size = fitSize(items.map(t => ({ t, w: tw, h: rh - 0.08 })), 28, 12);
  const out = [];
  items.forEach((t, i) => {
    const y = B.y + i * (rh + gap);
    out.push(...cardBox(T, B.x, y, B.w, rh, i));
    out.push(OV(B.x + B.w - bd - 0.18, y + (rh - bd) / 2, bd, bd, badgeColor(T, i)));
    out.push(TX(B.x + B.w - bd - 0.18, y + (rh - bd) / 2, bd, bd, check ? '✓' : AR2(i + 1), { size: Math.round(bd * 34), bold: 1, color: T.badgeFg, align: 'center', valign: 'middle' }));
    out.push(TX(B.x + 0.18, y + 0.04, tw, rh - 0.08, t, { size, color: T.cardFg, valign: 'middle' }));
  });
  return out;
}
function L_verse(T, s, B) {
  const vh = Math.min(B.h * 0.62, 3.6), y = B.y + (B.h - vh - (s.s ? 0.6 : 0)) / 2;
  const out = [RR(B.x + 0.4, y, B.w - 0.8, vh, T.verse, { r: 0.2 }), FT(B.x + 0.7, y + 0.15, B.w - 1.4, vh - 0.3, s.x, 40, 16, { bold: 1, color: T.verseFg, align: 'center', valign: 'middle', font: s.q ? 'q' : undefined })];
  if (s.s) out.push(FT(B.x + 0.4, y + vh + 0.12, B.w - 0.8, 0.5, s.s, 18, 11, { color: T.muted, align: 'center' }));
  if (s.items && s.items.length) { const by = y + vh + (s.s ? 0.7 : 0.2); out.push(FT(B.x + 0.4, by, B.w - 0.8, Math.max(0.5, B.y + B.h - by), s.items.join('\n'), 20, 11, { color: T.fg, align: 'center' })); }
  return out;
}
function L_quote(T, s, B) {
  const h = Math.min(B.h - 0.7, 4), y = B.y + (B.h - h - 0.6) / 2;
  return [RR(B.x + 0.3, y, B.w - 0.6, h, T.card, { line: T.accent, lw: 2, r: 0.12 }), R(B.x + B.w - 0.42, y + 0.3, 0.1, h - 0.6, T.accent),
    TX(B.x + 0.45, y - 0.42, 1.2, 1.1, '❝', { size: 60, color: T.accent, align: 'left', bold: 1 }),
    FT(B.x + 0.8, y + 0.3, B.w - 1.9, h - 0.6, s.x, 32, 14, { color: T.cardFg, valign: 'middle' }),
    s.s ? FT(B.x + 0.3, y + h + 0.1, B.w - 0.6, 0.5, '— ' + s.s, 18, 11, { color: T.muted, bold: 1 }) : null].filter(Boolean);
}
function L_table(T, s, B) {
  const head = s.head || [], rows = (s.rows || []).slice(0, 7), nc = Math.max(head.length, ...rows.map(r => r.length), 1);
  const w = (s.w && s.w.length === nc ? s.w : Array(nc).fill(1)), ws = w.reduce((a, b) => a + b, 0);
  const cw = w.map(v => v / ws * B.w), hasH = head.some(Boolean), nr = rows.length + (hasH ? 1 : 0);
  const gap = 0.05, rh = Math.min(1.25, (B.h - gap * (nr - 1)) / nr), top = B.y + Math.max(0, (B.h - (rh * nr + gap * (nr - 1))) / 2);
  const xs = []; let x = B.x + B.w; cw.forEach(c => { x -= c; xs.push(x); });
  const cells = rows.flatMap(r => r.map((t, j) => ({ t, w: cw[j] - gap, h: rh - 0.04 })));
  const size = fitSize(cells, 26, 10), hsize = hasH ? fitSize(head.map((t, j) => ({ t, w: cw[j] - gap, h: rh - 0.04 })), 24, 10, { bold: 1 }) : 0;
  const out = []; let y = top;
  if (hasH) { head.forEach((t, j) => { out.push(R(xs[j], y, cw[j] - gap, rh, T.d === 'minimal' ? '#222222' : T.P.a), TX(xs[j], y, cw[j] - gap, rh, t, { size: hsize, bold: 1, color: '#FFFFFF', align: 'center', valign: 'middle' })); }); y += rh + gap; }
  rows.forEach((r, i) => { for (let j = 0; j < nc; j++) { out.push(R(xs[j], y, cw[j] - gap, rh, i % 2 ? T.card : mix(T.card, T.bg === '#FFFFFF' ? '#FFFFFF' : T.bg, 0.45)), TX(xs[j], y, cw[j] - gap, rh, r[j] || '', { size, bold: j === 0 ? 1 : 0, color: T.cardFg, valign: 'middle', align: j === 0 ? 'right' : 'right' })); } y += rh + gap; });
  return out;
}
function L_tree(T, s, B) {
  const kids = (s.kids || []).slice(0, 5), n = Math.max(1, kids.length), rw = Math.min(5.5, B.w * 0.5), rh = 0.85;
  const out = [RR(B.x + (B.w - rw) / 2, B.y, rw, rh, T.d === 'minimal' ? '#111111' : T.P.a, { r: 0.25 }), FT(B.x + (B.w - rw) / 2, B.y, rw, rh, s.root || s.title, 28, 12, { bold: 1, color: '#FFFFFF', align: 'center', valign: 'middle' })];
  const gap = 0.28, kw = (B.w - gap * (n - 1)) / n, ky = B.y + rh + 0.75, kh = Math.min(3.2, B.y + B.h - ky), cy = B.y + rh + 0.37;
  out.push(LN(B.x + B.w / 2, B.y + rh, 0, 0.37, T.accent, 2));
  if (n > 1) out.push(LN(B.x + kw / 2, cy, B.w - kw, 0, T.accent, 2));
  const hs = fitSize(kids.map(k => ({ t: k.k, w: kw - 0.2, h: 0.75 })), 30, 12, { bold: 1 }), ds = fitSize(kids.map(k => ({ t: k.d, w: kw - 0.24, h: kh - 1.0 })), 28, 10);
  kids.forEach((k, i) => {
    const x = B.x + B.w - (i + 1) * kw - i * gap, c = CYC[i % CYC.length];
    out.push(LN(x + kw / 2, cy, 0, ky - cy, T.accent, 2));
    out.push(...cardBox(T, x, ky, kw, kh, i, {}));
    out.push(R(x, ky, kw, 0.08, T.colorful ? c : (T.d === 'minimal' ? '#111111' : c)));
    out.push(TX(x + 0.1, ky + 0.12, kw - 0.2, 0.75, k.k, { size: hs, bold: 1, color: T.d === 'minimal' ? '#111111' : (T.dark ? '#FFFFFF' : c), align: 'center', valign: 'middle' }));
    out.push(TX(x + 0.12, ky + 0.9, kw - 0.24, kh - 1.0, k.d, { size: ds, color: T.cardFg, align: 'center' }));
  });
  return out;
}
function L_compare(T, s, B) {
  const cols = [s.a || {}, s.b || {}], gap = 0.35, cw = (B.w - gap) / 2, hh = 0.8;
  const isz = fitSize(cols.map(c => ({ t: (c.items || []).map(t => '• ' + t).join('\n'), w: cw - 0.4, h: B.h - hh - 0.35 })), 28, 11);
  const hsz = fitSize(cols.map(c => ({ t: c.k, w: cw - 0.3, h: hh })), 28, 12, { bold: 1 });
  const out = [];
  cols.forEach((c, i) => {
    const x = B.x + B.w - (i + 1) * cw - i * gap, col = i ? T.accent : T.P.a;
    out.push(RR(x, B.y, cw, B.h, T.card, { line: T.cardLine, r: 0.08 }), RR(x, B.y, cw, hh, T.d === 'minimal' ? '#222222' : col, { r: 0.12 }));
    out.push(TX(x + 0.15, B.y, cw - 0.3, hh, c.k || '', { size: hsz, bold: 1, color: '#FFFFFF', align: 'center', valign: 'middle' }));
    out.push(TX(x + 0.2, B.y + hh + 0.15, cw - 0.4, B.h - hh - 0.35, (c.items || []).map(t => '• ' + t).join('\n'), { size: isz, color: T.cardFg }));
  });
  out.push(OV(B.x + B.w / 2 - 0.38, B.y + B.h / 2 - 0.38, 0.76, 0.76, T.bg === '#FFFFFF' ? '#FFFFFF' : T.bg, { line: T.accent, lw: 2 }), TX(B.x + B.w / 2 - 0.38, B.y + B.h / 2 - 0.38, 0.76, 0.76, s.vs || 'مقابل', { size: 11, bold: 1, color: T.accent, align: 'center', valign: 'middle' }));
  return out;
}
function L_steps(T, s, B) {
  const it = (s.items || []).slice(0, 6), n = Math.max(1, it.length), cw = B.w / n, cd = Math.min(1.0, cw * 0.45), cy = B.y + 0.35;
  const out = [R(B.x + cw / 2, cy + cd / 2 - 0.04, B.w - cw, 0.08, T.accent)];
  const dh = Math.min(2.6, B.h - cd - 1.55), hs = fitSize(it.map(x => ({ t: x.k, w: cw - 0.2, h: 0.85 })), 28, 11, { bold: 1 }), ds = fitSize(it.map(x => ({ t: x.d, w: cw - 0.22, h: dh })), 26, 10);
  it.forEach((x, i) => {
    const X = B.x + B.w - (i + 1) * cw, c = badgeColor(T, i);
    out.push(OV(X + (cw - cd) / 2, cy, cd, cd, c, { line: T.bg, lw: 3 }), TX(X + (cw - cd) / 2, cy, cd, cd, AR2(i + 1), { size: Math.round(cd * 30), bold: 1, color: T.badgeFg, align: 'center', valign: 'middle' }));
    out.push(TX(X + 0.1, cy + cd + 0.15, cw - 0.2, 0.85, x.k, { size: hs, bold: 1, color: T.title === '#FFFFFF' ? T.P.a : T.title, align: 'center', valign: 'middle' }));
    out.push(...cardBox(T, X + 0.08, cy + cd + 1.05, cw - 0.16, dh + 0.1, i));
    out.push(TX(X + 0.11, cy + cd + 1.1, cw - 0.22, dh, x.d, { size: ds, color: T.cardFg, align: 'center', valign: 'middle' }));
  });
  return out;
}
function L_cards(T, s, B) {
  const it = (s.items || []).slice(0, 6), n = Math.max(1, it.length), cols = n <= 3 ? n : n === 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const gap = 0.3, cw = (B.w - gap * (cols - 1)) / cols, ch = Math.min(rows === 1 ? 3.9 : 99, (B.h - gap * (rows - 1)) / rows), top = B.y + Math.max(0, (B.h - (ch * rows + gap * (rows - 1))) / 2);
  const hs = fitSize(it.map(x => ({ t: x.k, w: cw - 0.4, h: Math.min(0.85, ch * 0.3) })), 32, 12, { bold: 1 }), ds = fitSize(it.map(x => ({ t: x.d, w: cw - 0.4, h: ch - Math.min(0.85, ch * 0.3) - 0.35 })), 30, 10);
  const out = [];
  it.forEach((x, i) => {
    const r = Math.floor(i / cols), c = i % cols, X = B.x + B.w - (c + 1) * cw - c * gap, Y = top + r * (ch + gap), hh = Math.min(0.85, ch * 0.3), col = badgeColor(T, i);
    out.push(...cardBox(T, X, Y, cw, ch, i), R(X + cw - 0.1, Y + 0.15, 0.1, ch - 0.3, T.colorful ? col : T.accent));
    out.push(TX(X + 0.2, Y + 0.15, cw - 0.4, hh, x.k, { size: hs, bold: 1, color: T.d === 'minimal' ? '#111111' : (T.dark ? T.accent : T.P.a), valign: 'middle' }));
    out.push(TX(X + 0.2, Y + 0.2 + hh, cw - 0.4, ch - hh - 0.35, x.d, { size: ds, color: T.cardFg }));
  });
  return out;
}
function L_question(T, s, B) {
  const d = 1.9;
  return [OV(B.x + B.w - d - 0.2, B.y + (B.h - d) / 2, d, d, T.P.a), TX(B.x + B.w - d - 0.2, B.y + (B.h - d) / 2, d, d, '؟', { size: 80, bold: 1, color: '#FFFFFF', align: 'center', valign: 'middle' }),
    FT(B.x, B.y + 0.3, B.w - d - 0.7, B.h - 0.6, s.x || s.title, 40, 16, { bold: 1, color: T.fg, valign: 'middle' })];
}
function L_text(T, s, B) { return [...cardBox(T, B.x, B.y, B.w, B.h, 0), FT(B.x + 0.3, B.y + 0.2, B.w - 0.6, B.h - 0.4, s.x, 30, 12, { color: T.cardFg, valign: 'middle' })]; }

/* ---------- بناء الشريحة ---------- */
function footEls(T, dk, s) {
  const c = T.d === 'split' ? T.muted : T.muted;
  const W = T.d === 'split' ? SW - 4.95 : T.d === 'modern' ? SW - 1.7 : SW - 1.2;
  return [TX(0.6, SH - 0.5, W, 0.32, `${dk.short || dk.title}  ·  إعداد: ${dk.by || ST.author}`, { size: 10, color: c, align: T.d === 'split' ? 'right' : 'left', valign: 'middle' }),
    T.d === 'modern' || T.d === 'split' ? null : TX(SW - 1.2, SH - 0.5, 0.6, 0.32, s.no ? AR2(s.no) : '', { size: 11, bold: 1, color: T.d === 'emerald' || T.d === 'night' ? T.accent : T.P.a, align: 'right', valign: 'middle' })].filter(Boolean);
}
function buildSlide(dk, s, no) {
  s = Object.assign({}, s, { no });
  const T = slideLook(dk, s, no); T.dark = ['emerald', 'night'].includes(T.d);
  const els = [R(0, 0, SW, SH, T.bg)];
  if (s.t === 'cover') return els.concat(coverEls(T, dk));
  if (s.t === 'section') return els.concat(sectionEls(T, dk, s));
  if (s.t === 'end') return els.concat(endEls(T, dk));
  els.push(...T.deco(s));
  els.push(titleEl(T, s.title || ''));
  const B = T.body;
  const L = { bullets: L_bullets, verse: L_verse, quote: L_quote, table: L_table, tree: L_tree, compare: L_compare, steps: L_steps, cards: L_cards, question: L_question, summary: (T, s, B) => L_bullets(T, s, B, true), text: L_text }[s.t] || L_bullets;
  els.push(...L(T, s, B));
  els.push(...footEls(T, dk, s));
  return els;
}
function coverEls(T, dk) {
  const P = T.P, dark = T.dark, out = [];
  if (T.d === 'split') out.push(R(SW - 4.45, 0, 4.45, SH, P.a), R(SW - 4.45, 0, 0.12, SH, P.a2));
  else if (T.d === 'modern') out.push(R(SW - 1.15, 0, 1.15, SH, P.a), R(0, SH - 0.5, SW - 1.15, 0.5, P.s));
  else if (T.d === 'academic') out.push(R(0, 0, SW, 0.55, P.a), R(0, 0.55, SW, 0.07, P.a2), R(0, SH - 0.55, SW, 0.55, P.a));
  else if (T.d === 'info') out.push(RR(-0.3, -0.6, SW + 0.6, 4.4, P.a, { r: 0.8 }));
  else out.push(...T.deco({}));
  const onBand = T.d === 'info';
  const tx = T.d === 'split' ? 0.6 : 1.2, tw = T.d === 'split' ? SW - 5.6 : SW - 2.4;
  const tc = onBand ? '#FFFFFF' : (dark ? P.a2 : P.a);
  out.push(FT(tx, T.d === 'info' ? 0.9 : 1.6, tw, 2.2, dk.title, 54, 24, { bold: 1, color: tc, align: T.d === 'split' ? 'right' : 'center', valign: 'middle' }));
  const subs = [dk.subtitle, dk.author ? ((dk.kind === 'yt' || dk.kind === 'audio') ? 'من دروس: ' : 'عن: ') + dk.author : ''].filter(Boolean).join('\n');
  if (subs) out.push(FT(tx, T.d === 'info' ? 4.3 : 4.0, tw, 1.0, subs, 24, 12, { color: dark ? '#E5E7EB' : T.muted, align: T.d === 'split' ? 'right' : 'center', valign: 'middle' }));
  const py = 5.35, pw = 4.2, px = T.d === 'split' ? SW - 4.45 - pw - 0.6 + 0.0 : (SW - pw) / 2;
  out.push(RR(T.d === 'split' ? tx + tw - pw : px, py, pw, 0.7, dark ? P.a2 : P.a, { r: 0.35 }), TX(T.d === 'split' ? tx + tw - pw : px, py, pw, 0.7, 'إعداد: ' + (dk.by || ST.author), { size: 20, bold: 1, color: dark ? T.bg : '#FFFFFF', align: 'center', valign: 'middle' }));
  if (T.d === 'split') out.push(FT(SW - 4.1, 2.5, 3.3, 2.4, dk.short || '', 40, 18, { bold: 1, color: '#FFFFFF', align: 'center', valign: 'middle' }));
  return out;
}
function sectionEls(T, dk, s) {
  const P = T.P, dark = T.dark, out = [];
  if (T.d === 'split' || T.d === 'modern' || T.d === 'academic' || T.d === 'info') { out.push(R(0, 0, SW, SH, P.a), OV(SW - 3.2, -1.4, 4.4, 4.4, P.a2, { trans: 70 }), OV(-1.2, SH - 2.4, 3.6, 3.6, '#FFFFFF', { trans: 88 })); }
  else out.push(...T.deco({}));
  const light = ['split', 'modern', 'academic', 'info'].includes(T.d) || dark;
  const tc = light ? '#FFFFFF' : P.a;
  out.push(TX(1, 1.5, SW - 2, 1.0, s.label || ('الباب ' + AR2(s.sec || 1)), { size: 24, bold: 1, color: light ? P.a2 : P.a2, align: 'center', valign: 'middle' }));
  out.push(FT(1, 2.55, SW - 2, 2.0, s.title || '', 52, 22, { bold: 1, color: tc, align: 'center', valign: 'middle' }));
  if (s.x) out.push(FT(1.5, 4.7, SW - 3, 1.2, s.x, 24, 12, { color: light ? '#EEEEEE' : T.muted, align: 'center' }));
  out.push(R(SW / 2 - 1, 4.55, 2, 0.06, P.a2));
  return out;
}
function endEls(T, dk) {
  const s = sectionEls(T, dk, { title: 'والحمد لله ربّ العالمين', label: dk.short || '', x: 'إعداد: ' + (dk.by || ST.author) });
  return s;
}

/* ---------- الرسم: معاينة HTML ---------- */
function elHTML(e, T) {
  const st = `left:${e.x * IN}px;top:${e.y * IN}px;width:${e.w * IN}px;height:${e.h * IN}px;`;
  const op = e.trans ? `opacity:${(100 - e.trans) / 100};` : '';
  if (e.k === 'rect' || e.k === 'round' || e.k === 'oval') {
    const br = e.k === 'oval' ? 'border-radius:50%;' : e.k === 'round' ? `border-radius:${(e.r || 0.14) * IN}px;` : '';
    const bd = e.line ? `border:${(e.lw || 1) * 96 / 72}px solid ${e.line};` : '';
    return `<div class="el" style="${st}${br}${bd}${e.fill ? 'background:' + e.fill + ';' : ''}${op}"></div>`;
  }
  if (e.k === 'line') return `<div class="el" style="left:${e.x * IN}px;top:${e.y * IN}px;width:${Math.max(e.w * IN, e.lw * 1.33)}px;height:${Math.max(e.h * IN, e.lw * 1.33)}px;background:${e.color}"></div>`;
  const jc = e.valign === 'middle' ? 'center' : e.valign === 'bottom' ? 'flex-end' : 'flex-start';
  return `<div class="el tx" style="${st}padding:${PAD * IN}px;justify-content:${jc};text-align:${e.align};font-size:${e.size * 96 / 72}px;color:${e.color};font-weight:${e.bold ? 700 : 400};font-family:${fontCSS(e.font)}"><div>${runsHTML(e.t, T && T.hl || e.color)}</div></div>`;
}
function slideHTML(dk, s, no) {
  const els = buildSlide(dk, s, no), T = slideLook(dk, Object.assign({}, s, { no }), no);
  return `<div class="sl">${els.map(e => elHTML(e, T)).join('')}</div>`;
}

/* ---------- التصدير PowerPoint ---------- */
async function buildPPTX(dk, onProg) {
  await need('pptx');
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE'; pres.rtlMode = true; pres.title = dk.title; pres.author = dk.by || ST.author; pres.company = 'صانع العروض';
  const font = FONT(), all = deckSlides(dk);
  for (let i = 0; i < all.length; i++) {
    const s = all[i], no = i + 1, els = buildSlide(dk, s, no), T = slideLook(dk, Object.assign({}, s, { no }), no);
    const sl = pres.addSlide();
    for (const e of els) {
      if (e.k === 'rect' && e.x === 0 && e.y === 0 && e.w === SW && e.h === SH && !e.line) { sl.background = { color: hex(e.fill) }; continue; }
      if (e.k === 'rect' || e.k === 'round' || e.k === 'oval') {
        const o = { x: e.x, y: e.y, w: e.w, h: e.h, fill: e.fill ? { color: hex(e.fill), transparency: e.trans || 0 } : { type: 'none' }, line: e.line ? { color: hex(e.line), width: e.lw || 1 } : { type: 'none' } };
        if (e.k === 'round') o.rectRadius = Math.min(e.r || 0.14, Math.min(e.w, e.h) / 2);
        sl.addShape(e.k === 'oval' ? pres.ShapeType.ellipse : e.k === 'round' ? pres.ShapeType.roundRect : pres.ShapeType.rect, o);
      } else if (e.k === 'line') {
        sl.addShape(pres.ShapeType.rect, { x: e.x, y: e.y, w: Math.max(e.w, 0.02), h: Math.max(e.h, 0.02), fill: { color: hex(e.color) }, line: { type: 'none' } });
      } else if (e.k === 'text' && e.t) {
        const rs = runs(e.t).map(r => ({ text: r.t, options: { bold: !!(r.b || e.bold), color: hex(r.c || (r.hl ? (T.hl || e.color) : e.color)) } }));
        sl.addText(rs, { x: e.x, y: e.y, w: e.w, h: e.h, fontFace: e.font === 'q' ? (font === 'Arial' || font === 'Tahoma' ? 'Traditional Arabic' : font) : font, fontSize: e.size, color: hex(e.color), bold: !!e.bold,
          align: e.align, valign: e.valign, rtlMode: true, lang: 'ar-SA', margin: PAD * 72, lineSpacingMultiple: 1.0, fit: 'none', isTextBox: true, paraSpaceBefore: 0, paraSpaceAfter: 0 });
      }
    }
    if (s.note) sl.addNotes(plainT(s.note));
    if (onProg && i % 3 === 0) { onProg(i + 1, all.length); await new Promise(r => setTimeout(r, 0)); }
  }
  return pres.write({ outputType: 'blob', compression: true });
}
// كل شرائح العرض بالترتيب: الغلاف، ثم الشرائح، ثم الختام
function deckSlides(dk) { return [{ t: 'cover' }].concat(dk.slides || []).concat(dk.slides && dk.slides.length ? [{ t: 'end', sec: (dk.slides[dk.slides.length - 1] || {}).sec }] : []); }

/* ---------- PDF وصور ---------- */
async function snapSlide(html, scale) {
  await need('h2c');
  const box = $('#snap'); box.innerHTML = html;
  try { return await html2canvas(box.firstElementChild, { scale, backgroundColor: '#ffffff', logging: false, x: 0, y: 0, width: 1280, height: 720, scrollX: 0, scrollY: 0, windowWidth: 1280, windowHeight: 720, ignoreElements: n => ['app', 'pres', 'sheet', 'quiz'].includes(n.id) }); }
  finally { box.innerHTML = ''; }
}
async function buildSlidesPDF(dk, q, onProg, signal) {
  await need('pdflib');
  const doc = await PDFLib.PDFDocument.create(); doc.setTitle(dk.title); doc.setAuthor(dk.by || ST.author);
  const all = deckSlides(dk), sc = q === 'hi' ? 2 : 1.4;
  for (let i = 0; i < all.length; i++) {
    if (signal && signal.aborted) throw new AiError('أُلغي.', 'abort');
    onProg && onProg(i + 1, all.length);
    const c = await snapSlide(slideHTML(dk, all[i], i + 1), sc);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    const img = await doc.embedJpg(new Uint8Array(await b.arrayBuffer()));
    const pg = doc.addPage([960, 540]); pg.drawImage(img, { x: 0, y: 0, width: 960, height: 540 }); c.width = c.height = 1;
  }
  return doc.save();
}
