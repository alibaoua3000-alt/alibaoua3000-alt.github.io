'use strict';
/* ================= أدوات عامة ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = n => String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const S = v => String(v ?? '').trim();
const clone = o => JSON.parse(JSON.stringify(o));
class AiError extends Error { constructor(msg, code) { super(msg); this.code = code; } }
let toastT;
function toast(m, ms) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2600); }
function sleep(ms, signal) { return new Promise((res, rej) => { const t = setTimeout(res, ms); if (signal) signal.addEventListener('abort', () => { clearTimeout(t); rej(new AiError('أُلغي.', 'abort')); }, { once: true }); }); }
function openSheet(html) { const s = $('#sheet'); s.innerHTML = '<div class="grab"></div>' + html; s.classList.remove('hidden'); $('#sheetBg').classList.remove('hidden'); s.scrollTop = 0; }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBg').classList.add('hidden'); }
const sheetOpen = () => !$('#sheet').classList.contains('hidden');
function copyText(t, okMsg) {
  const ok = () => toast(okMsg || 'نُسخ ✓');
  const fb = () => { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.focus(); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('تعذّر النسخ'); } ta.remove(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb();
}
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const safeName = s => S(s).replace(/[\\/:*?"<>|#&'%]+/g, ' ').replace(/\s+/g, ' ').slice(0, 70) || 'خلاصة';

/* ================= التخزين ================= */
const SKEY = 'khulasat_v1';
let ST = { key: '', model: 'auto', via: 'key', ai: 'gemini', author: 'علي بشير باوه', sig: true, engine: 'auto', scale: 2,
  kind: 'book', nSec: 8, nIdeas: 15, tash: 'light', evid: true, look: { th: 'paper', tf: '', bf: '' }, extra: '' };
let ITEMS = [];
try { const o = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (o) { Object.assign(ST, o.st || {}); ITEMS = o.items || []; } } catch (e) {}
if (!ST.key) { // نأخذ مفتاح Gemini من تطبيقاتك الأخرى على الرابط نفسه
  for (const k of ['mudhakkira_settings_v1', 'mustakhrij_settings_v1', 'arood_settings_v1']) { try { const f = JSON.parse(localStorage.getItem(k) || 'null'); if (f && f.key) { ST.key = f.key; break; } } catch (e) {} }
  try { const m = JSON.parse(localStorage.getItem('maktabati_sawtiya_v1') || 'null'); if (!ST.key && m && m.settings && m.settings.aiKey) ST.key = m.settings.aiKey; } catch (e) {}
}
let saveT;
function saveAll(now) {
  clearTimeout(saveT);
  const w = () => { try { localStorage.setItem(SKEY, JSON.stringify({ st: ST, items: ITEMS })); } catch (e) { toast('تعذّر الحفظ: امتلأت ذاكرة المتصفح'); } };
  if (now) w(); else saveT = setTimeout(w, 300);
}
const IT = id => ITEMS.find(x => x.id === id);

/* ================= الذكاء الاصطناعي للنسخ واللصق ================= */
const AIS = [
  { k: 'gemini', n: 'جيميناي', u: 'https://gemini.google.com/app', d: 'يبحث في الإنترنت عن الكتاب — الأفضل لهذا التطبيق' },
  { k: 'deepseek', n: 'ديب سيك', u: 'https://chat.deepseek.com/', d: 'فعّل «البحث» فيه ليتحقّق من الكتاب' },
  { k: 'chatgpt', n: 'شات جي بي تي', u: 'https://chatgpt.com/', d: 'يبحث في الإنترنت' },
  { k: 'claude', n: 'كلود', u: 'https://claude.ai/new', d: 'دقيق في الصياغة' },
  { k: 'qwen', n: 'كوين', u: 'https://chat.qwen.ai/', d: 'جيّد بالعربية' },
  { k: 'grok', n: 'غروك', u: 'https://grok.com/', d: 'يبحث في الإنترنت' },
  { k: 'kimi', n: 'كيمي', u: 'https://www.kimi.com/', d: 'نصوص طويلة' },
  { k: 'copilot', n: 'كوبايلوت', u: 'https://copilot.microsoft.com/', d: 'يبحث في الإنترنت' },
  { k: 'mistral', n: 'ميسترال', u: 'https://chat.mistral.ai/chat', d: 'سريع' }
];
const AI = () => AIS.find(a => a.k === ST.ai) || AIS[0];

/* ================= أنواع الخلاصات ================= */
const KINDS = {
  book: { n: 'كتاب', ic: '📘', ph: 'مثال: الوابل الصيّب — ابن القيم', rib: 'ملخّص كتاب', kh: 'خلاصة الكتاب', idea: 'الفكرة الرئيسية', sec: 'ملخّص الفصول', ideasW: ['فكرة', 'أفكار'], from: 'من الكتاب' },
  topic: { n: 'موضوع ونصائح', ic: '🧭', ph: 'مثال: علاج التسويف', rib: 'نصائح وإرشادات', kh: 'خلاصة الموضوع', idea: 'الفكرة الرئيسية', sec: 'محاور الموضوع', ideasW: ['نصيحة', 'نصائح'], from: '' },
  person: { n: 'سيرة علَم', ic: '🌟', ph: 'مثال: الإمام مالك بن أنس', rib: 'سيرة علَم', kh: 'خلاصة سيرته', idea: 'لماذا نقرأ سيرته؟', sec: 'محطات من حياته', ideasW: ['درسًا', 'دروس'], from: 'من سيرته' }
};
function ideasTitle(kind, n) {
  const K = KINDS[kind] || KINDS.book, w = n >= 3 && n <= 10 ? K.ideasW[1] : K.ideasW[0];
  return kind === 'person' ? `${n} ${w} ${K.from}` : `أهمّ ${n} ${w}${K.from ? ' ' + K.from : ''}`;
}

/* ================= التصاميم ================= */
const P8 = ['#3d8b3d', '#2b5ea8', '#e2801f', '#7b4fb3', '#c8357c', '#1d8a8f', '#c9364a', '#4f8f22'];
const THEMES = {
  paper: { n: 'ورقة ملوّنة', bg: 'radial-gradient(circle at 15% 8%,rgba(255,240,200,.45),transparent 40%),radial-gradient(circle at 85% 80%,rgba(230,220,245,.4),transparent 45%),#fbf7ee', base: '#fbf7ee',
    ink: '#2c2a29', muted: '#8a8278', card: '#fffdf8', line: '#bdb6aa', rib: '#f6d860', ribInk: '#3a3225', t1: '#3e8e41', t2: '#d64550', l1: '#a0369a', l2: '#7b4fb3', b2: '#a98fd0', b2bg: '#fdfbff',
    mark: '#f7c9d2', markInk: '#7a2236', note: '#e3a0bd', noteBg: '#fff8fb', ihd: '#1f3f7a', dvl: '#9a95c7', pal: P8, tf: 'Aref Ruqaa', bf: 'Amiri', cls: '', spark: '✨', deco: ['💗', '🤍', '💡', '🌿', '🌱', '🪴'] },
  night: { n: 'ليلي ذهبي', bg: 'radial-gradient(circle at 80% 0%,rgba(201,162,74,.18),transparent 40%),#0e1a2b', base: '#0e1a2b',
    ink: '#eef1f6', muted: '#a9b4c6', card: '#16263d', line: '#c9a24a', rib: '#c9a24a', ribInk: '#0e1a2b', t1: '#e9c46a', t2: '#ffffff', l1: '#e9c46a', l2: '#e9c46a', b2: '#c9a24a', b2bg: '#16263d',
    mark: '#3a2f12', markInk: '#f3d98b', note: '#c9a24a', noteBg: '#1a2a44', ihd: '#e9c46a', dvl: '#c9a24a', pal: ['#e9c46a', '#7cc6fe', '#f4a261', '#c9a0ff', '#ff8fab', '#4fd1c5', '#ff7b7b', '#a3e635'], tf: 'El Messiri', bf: 'Noto Naskh Arabic', cls: 'dark', spark: '✦', deco: ['✦', '✧', '🌙', '⭐', '✦', '🌙'] },
  manuscript: { n: 'مخطوط', bg: 'radial-gradient(circle at 50% 40%,#f8efd8,#ecdcb8)', base: '#f2e6c9',
    ink: '#3b2a1a', muted: '#7d6650', card: '#fbf3df', line: '#8b5e34', rib: '#7a3e1d', ribInk: '#fbf3df', t1: '#2f5d3a', t2: '#7a2e1d', l1: '#7a2e1d', l2: '#2f5d3a', b2: '#8b5e34', b2bg: '#fbf3df',
    mark: '#e8d3a6', markInk: '#5a2a12', note: '#8b5e34', noteBg: '#f8eed6', ihd: '#5a2a12', dvl: '#8b5e34', pal: ['#2f5d3a', '#1f4e79', '#8b5e34', '#5b3a76', '#7a2e1d', '#2e6f6a', '#9c2f2f', '#556b2f'], tf: 'Amiri', bf: 'Scheherazade New', cls: 'ornate', spark: '۞', deco: ['❁', '❁', '۞', '❁', '۞', '❁'] },
  modern: { n: 'عصري', bg: '#f3f5f9', base: '#f3f5f9', ink: '#1d2433', muted: '#6b7385', card: '#ffffff', line: '#dde3ee', rib: '#1d2433', ribInk: '#ffffff', t1: '#1d2433', t2: '#2563eb', l1: '#2563eb', l2: '#7c3aed', b2: '#dde3ee', b2bg: '#ffffff',
    mark: '#dbeafe', markInk: '#1e3a8a', note: '#dde3ee', noteBg: '#ffffff', ihd: '#1d2433', dvl: '#c7cfdd', pal: ['#16a34a', '#2563eb', '#ea580c', '#7c3aed', '#db2777', '#0891b2', '#dc2626', '#65a30d'], tf: 'Lalezar', bf: 'Tajawal', cls: 'band', spark: '', deco: ['●', '●', '💡', '◆', '◆', '●'] },
  pastel: { n: 'باستيل', bg: '#fff8f3', base: '#fff8f3', ink: '#3a2e39', muted: '#8d7f8a', card: '#ffffff', line: '#f0e2da', rib: '#ffd6a5', ribInk: '#5a3a2a', t1: '#6d6875', t2: '#e56b6f', l1: '#b5838d', l2: '#6d6875', b2: '#ffffff', b2bg: '#f3eefc',
    mark: '#ffe5ec', markInk: '#9d4458', note: '#ffffff', noteBg: '#e8f6f0', ihd: '#6d6875', dvl: '#e5c9c9', pal: ['#52a675', '#4c8bd6', '#e8893c', '#9b6dd6', '#e05a8b', '#2aa1a6', '#e05555', '#7aa83a'], tf: 'Marhey', bf: 'Almarai', cls: 'filled', spark: '🌸', deco: ['🌸', '🤍', '🧸', '🌷', '🌱', '🎀'] },
  chalk: { n: 'سبّورة', bg: 'radial-gradient(circle at 30% 20%,#2c4639,#1f3128)', base: '#22362c', ink: '#f4f1e8', muted: '#c9d6cc', card: 'transparent', line: 'rgba(255,255,255,.55)', rib: '#f4f1e8', ribInk: '#22362c', t1: '#fde68a', t2: '#ffffff', l1: '#fde68a', l2: '#a7f3d0', b2: 'rgba(255,255,255,.55)', b2bg: 'transparent',
    mark: 'rgba(253,230,138,.22)', markInk: '#fde68a', note: '#f9a8d4', noteBg: 'transparent', ihd: '#fde68a', dvl: 'rgba(255,255,255,.5)', pal: ['#a7f3d0', '#93c5fd', '#fdba74', '#d8b4fe', '#f9a8d4', '#99f6e4', '#fca5a5', '#bef264'], tf: 'Aref Ruqaa', bf: 'Amiri', cls: 'dark chalk', spark: '✱', deco: ['✏️', '✱', '💡', '📐', '✏️', '📏'] },
  emerald: { n: 'زمرّدي', bg: '#f3f7f4', base: '#f3f7f4', hb: 'repeating-conic-gradient(from 45deg at 50% 50%,rgba(255,255,255,.05) 0 25%,transparent 0 50%) 0 0/38px 38px,linear-gradient(135deg,#0b3d2e,#14614a)',
    ink: '#123026', muted: '#5f7a6e', card: '#ffffff', line: '#cfe3d7', rib: '#c9a24a', ribInk: '#0b3d2e', t1: '#f3d98b', t2: '#ffffff', l1: '#14614a', l2: '#14614a', b2: '#ffffff', b2bg: '#ffffff',
    mark: '#fbf0cf', markInk: '#7a5a12', note: '#c9a24a', noteBg: '#fffdf5', ihd: '#0b3d2e', dvl: '#9cc4ae', pal: ['#14614a', '#1f6f8b', '#b7791f', '#6b46a3', '#b83280', '#0e7c7b', '#b83232', '#3f7d20'], tf: 'Reem Kufi', bf: 'Noto Naskh Arabic', cls: 'band2', spark: '✦', deco: ['✦', '✦', '💡', '🌿', '🌱', '🌴'] },
  sky: { n: 'سماوي', bg: 'linear-gradient(180deg,#e8f3ff,#f8fbff 40%,#eef6ff)', base: '#eef6ff', ink: '#13294b', muted: '#5d6f8c', card: '#ffffff', line: '#d6e6fb', rib: '#13294b', ribInk: '#ffffff', t1: '#1e88e5', t2: '#13294b', l1: '#1e88e5', l2: '#5e35b1', b2: '#ffffff', b2bg: '#ffffff',
    mark: '#e3f0ff', markInk: '#0d47a1', note: '#ffffff', noteBg: '#ffffff', ihd: '#13294b', dvl: '#b9d4f5', pal: ['#2e7d32', '#1e88e5', '#ef6c00', '#5e35b1', '#d81b60', '#00838f', '#c62828', '#558b2f'], tf: 'El Messiri', bf: 'IBM Plex Sans Arabic', cls: 'soft', spark: '☁️', deco: ['💙', '🤍', '💡', '☁️', '🌱', '🪴'] }
};
const THEME_KEYS = Object.keys(THEMES);
const TFONTS = ['Aref Ruqaa', 'Reem Kufi', 'Lalezar', 'El Messiri', 'Rakkas', 'Marhey', 'Amiri', 'Lemonada', 'Mirza', 'Katibeh'];
const BFONTS = ['Amiri', 'Noto Naskh Arabic', 'Scheherazade New', 'Tajawal', 'Cairo', 'Almarai', 'IBM Plex Sans Arabic', 'Markazi Text', 'Noto Kufi Arabic', 'Lateef'];
const ONE_W = ['Lalezar', 'Rakkas', 'Katibeh'];
const fontW = f => ONE_W.includes(f) ? '400' : '400;700';
// خلط لون بالأبيض (بديل color-mix ليعمل في محرّكات الصور)
function tint(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 'transparent';
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = v => Math.round(v + (255 - v) * (1 - a));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function lookOf(it) {
  let th = (it.look && it.look.th) || ST.look.th, tf = (it.look && it.look.tf) || '', bf = (it.look && it.look.bf) || '';
  const ai = it.data && it.data.design || {};
  if (th === 'ai') { th = THEMES[ai.theme] ? ai.theme : 'paper'; tf = tf || (TFONTS.includes(ai.titleFont) ? ai.titleFont : ''); bf = bf || (BFONTS.includes(ai.bodyFont) ? ai.bodyFont : ''); }
  if (th === 'mix' || !THEMES[th]) { let h = 0; for (const c of String(it.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; th = THEME_KEYS[h % THEME_KEYS.length]; }
  const T = THEMES[th];
  return { th, T, tf: tf || T.tf, bf: bf || T.bf };
}

/* ================= الخطوط ================= */
const fontLinked = new Set(['IBM Plex Sans Arabic', 'Aref Ruqaa']);
const fontCSSUrl = f => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@${fontW(f)}&display=swap`;
function linkFont(f) {
  if (!f || fontLinked.has(f + '*')) return;
  fontLinked.add(f + '*');
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = fontCSSUrl(f); l.crossOrigin = 'anonymous'; document.head.appendChild(l);
}
async function fontsReady(L) {
  linkFont(L.tf); linkFont(L.bf);
  const tw = fontW(L.tf).includes('700') ? 700 : 400;
  try {
    await Promise.race([Promise.all([document.fonts.load(`${tw} 40px "${L.tf}"`, 'خلاصة'), document.fonts.load(`400 20px "${L.bf}"`, 'خلاصة'), document.fonts.load(`700 20px "${L.bf}"`, 'خلاصة')]), sleep(6000)]);
    await document.fonts.ready;
  } catch (e) {}
}
// خطوط مضمّنة (data:) لمحرّك الصور، تُجلب مرة وتُحفظ
const embedCache = {};
async function fontEmbedCSS(fams) {
  let out = '';
  for (const f of fams) {
    if (!(f in embedCache)) {
      embedCache[f] = '';
      try {
        const css = await (await fetch(fontCSSUrl(f))).text();
        const blocks = css.split(/(?=\/\*\s*[\w-]+\s*\*\/)/).filter(b => /@font-face/.test(b) && (!/\/\*/.test(b) || /\/\*\s*(arabic|latin)\s*\*\//.test(b)));
        for (let b of blocks) {
          const urls = [...b.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
          for (const u of urls) {
            const blob = await (await fetch(u)).blob();
            const d = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
            b = b.split(u).join(d);
          }
          embedCache[f] += b.replace(/\/\*[^*]*\*\//g, '') + '\n';
        }
      } catch (e) { embedCache[f] = ''; }
    }
    out += embedCache[f];
  }
  return out;
}

/* ================= بناء الورقة ================= */
function sheetHTML(it, o) {
  o = o || {};
  const d = it.data || {}, kind = it.kind || 'book', K = KINDS[kind] || KINDS.book, L = lookOf(it), T = L.T;
  const ch = d.chapters || [], ideas = d.ideas || [];
  const tw = fontW(L.tf).includes('700') ? 700 : 400;
  const P = p => o.edit ? ` data-p="${p}"` : '';
  const pal = T.pal, dk = /dark/.test(T.cls);
  const chCols = ch.length === 6 || ch.length === 3 ? 3 : ch.length === 5 ? 5 : ch.length <= 2 ? Math.max(1, ch.length) : 4;
  const n = ideas.length, idCols = n % 5 === 0 ? 5 : n % 4 === 0 ? 4 : n === 7 || n === 11 || n === 13 || n === 14 ? 5 : 3;
  const vars = `--bg:${T.bg};--ink:${T.ink};--muted:${T.muted};--card:${T.card};--line:${T.line};--rib:${T.rib};--ribInk:${T.ribInk};--t1:${T.t1};--t2:${T.t2};--mark:${T.mark};--markInk:${T.markInk};--note:${T.note};--noteBg:${T.noteBg};--ihd:${T.ihd};--dvl:${T.dvl};--tf:'${L.tf}';--bf:'${L.bf}';--tw:${tw};${T.hb ? `--hb:${T.hb};` : ''}`;
  const chHTML = ch.map((c, i) => {
    const col = pal[i % pal.length];
    return `<div class="ch" style="--c:${col};--cs:${dk ? 'transparent' : tint(col, .1)};--cf:${tint(col, .13)}">
<div class="chh"><div class="num tf">${AR(i + 1)}</div><div class="cht tf"${P(`chapters.${i}.t`)}>${esc(c.t)}</div></div>
<ul>${(c.b || []).map((x, j) => `<li${P(`chapters.${i}.b.${j}`)}>${esc(x)}</li>`).join('')}</ul>
${c.k ? `<div class="tk"><span class="t tf"${P(`chapters.${i}.k`)}>${esc(c.k)}</span><span class="ic">${esc(c.i || '')}</span></div>` : ''}</div>`;
  }).join('');
  const idHTML = ideas.map((x, i) => {
    const col = pal[(i + 1) % pal.length];
    return `<div class="idea" style="--c:${col};--cf:${tint(col, .12)}"><div class="r"><div class="n">${AR(i + 1)}</div><div class="it"${P(`ideas.${i}.0`)}>${esc(x[0])}</div></div><div class="ie">${esc(x[1] || '')}</div></div>`;
  }).join('');
  const dz = T.deco;
  const sp = T.spark ? `<span class="spk" style="top:24px;right:34px">${T.spark}</span><span class="spk" style="top:118px;right:8px">${T.spark}</span><span class="spk" style="top:36px;left:26px">${T.spark}</span>` : '';
  const t1 = S(d.t1), t2 = S(d.t2) || S(it.q);
  const sig = ST.sig && S(ST.author) ? `<div class="sig">إعداد: ${esc(ST.author)}</div>` : '';
  return `<div class="ks ${T.cls}" style="${vars}">
<div class="top">
 <div class="box">
  <div class="bl tf under" style="color:${T.l1}">${K.kh} :</div>
  <div class="txt"${P('khulasa')}>${esc(d.khulasa)}</div>
  <div style="border-top:2px dotted ${T.dvl};margin:12px 0 10px"></div>
  <div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1"><div class="bl tf mark">تذكّر دائمًا :</div>
  <div class="txt" style="font-weight:700"${P('remember')}>${esc(d.remember)}</div></div><div class="ii" style="margin-top:34px">${dz[2]}</div></div>
 </div>
 <div class="center">${sp}
  <div class="ribbon tf"${P('tag')}>${esc(S(d.tag) || K.rib)}</div>
  ${t1 ? `<div class="tw"><div class="t1 tf fit"${P('t1')}>${esc(t1)}</div></div>` : ''}
  <div class="tw"><div class="t2 tf fit"${P('t2')}>${esc(t2)}</div></div>
  ${S(d.author) ? `<div class="au tf">${dz[3] === '🌿' ? '🌿 ' : ''}<span${P('author')}>${esc(d.author)}</span>${dz[3] === '🌿' ? ' 🌿' : ''}</div>` : ''}
 </div>
 <div class="box" style="border-color:${T.b2};background:${T.b2bg}">
  ${T.cls === '' ? '<div style="position:absolute;top:-12px;left:50%;margin-left:-45px;transform:rotate(-3deg);width:90px;height:24px;background:rgba(190,160,230,.55)"></div>' : ''}
  <div class="bl tf under" style="color:${T.l2};margin-top:4px">${K.idea} :</div>
  <div class="txt"${P('idea')}>${esc(d.idea)}</div>
 </div>
</div>
<div class="dv"><div class="ln"></div><div class="ribbon tf"${P('sec')}>${esc(S(d.sec) || K.sec)}</div><div class="ln"></div></div>
<div class="grid" style="grid-template-columns:repeat(${chCols},minmax(0,1fr))">${chHTML}</div>
${n ? `<div class="dv"><div class="ln" style="border-color:transparent"></div><span class="chev">❯❯</span><div class="ihd tf">${ideasTitle(kind, n)}</div><span class="chev">❮❮</span><div class="ln" style="border-color:transparent"></div></div>
<div class="bot"${S(d.note) ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}>
 <div class="ideas" style="grid-template-columns:repeat(${idCols},minmax(0,1fr))">${idHTML}</div>
 ${S(d.note) ? `<div class="note"><div style="display:flex;justify-content:space-between;align-items:center"><div class="bl tf under" style="color:${pal[4]}">ملاحظة مهمّة :</div><span style="font-size:30px">${dz[2]}</span></div>
  <div class="txt"${P('note')}>${esc(d.note)}</div><div class="foot"><span>${dz[4]}</span><span style="font-size:22px">${dz[0]}</span></div></div>` : ''}
</div>` : ''}
${S(d.slogan) ? `<div class="slogan tf"><span class="h">${dz[0]}</span>« <span${P('slogan')}>${esc(d.slogan)}</span> »<span class="h">${dz[5]}</span></div>` : '<div style="height:26px"></div>'}
${sig}
</div>`;
}
function fitTitles(root) {
  root.querySelectorAll('.fit').forEach(el => {
    el.style.fontSize = '';
    let s = parseFloat(getComputedStyle(el).fontSize);
    const w = el.parentElement.clientWidth - 10;
    while (el.scrollWidth > w && s > 28) { s -= 2; el.style.fontSize = s + 'px'; }
  });
}

/* ================= صنع الصورة ================= */
const LIBS = { h2i: 'lib/html-to-image.js', h2c: 'lib/html2canvas.min.js', zip: 'lib/jszip.min.js' };
const libP = {};
function need(n) {
  if (libP[n]) return libP[n];
  return libP[n] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = LIBS[n]; s.onload = res;
    s.onerror = () => { libP[n] = null; rej(new AiError('تعذّر تحميل أداة لازمة. تحقّق من الإنترنت.', 'net')); };
    document.head.appendChild(s);
  });
}
const canvasBlob = c => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png'));
async function makePNG(it) {
  const L = lookOf(it);
  await fontsReady(L);
  const sy = window.scrollY; window.scrollTo(0, 0);
  const host = $('#renderHost');
  host.innerHTML = sheetHTML(it);
  host.style.cssText = 'position:fixed;left:0;top:0;z-index:-5;width:1150px;pointer-events:none';
  const el = host.firstElementChild;
  fitTitles(el);
  await sleep(60);
  const scale = Number(ST.scale) || 2;
  const order = ST.engine === 'h2c' ? ['h2c'] : ST.engine === 'h2i' ? ['h2i'] : (isIOS() ? ['h2i', 'h2c'] : ['h2i', 'h2c']);
  let lastErr;
  for (const eng of order) {
    try {
      let blob;
      if (eng === 'h2i') {
        await need('h2i');
        const fontCSS = await fontEmbedCSS([L.tf, L.bf]);
        const opt = { pixelRatio: scale, cacheBust: false, fontEmbedCSS: fontCSS, backgroundColor: L.T.base, width: el.offsetWidth, height: el.offsetHeight };
        if (isIOS()) { try { await htmlToImage.toCanvas(el, opt); } catch (e) {} } // سفاري يحتاج تمريرة أولى لتحميل الخطوط
        const c = await htmlToImage.toCanvas(el, opt);
        blob = await canvasBlob(c);
      } else {
        await need('h2c');
        const r = el.getBoundingClientRect();
        const c = await html2canvas(el, { scale, backgroundColor: L.T.base, logging: false, useCORS: true, width: el.offsetWidth, height: el.offsetHeight, x: 0, y: 0, scrollX: 0, scrollY: 0, windowWidth: Math.max(1150, window.innerWidth), windowHeight: Math.max(el.offsetHeight, window.innerHeight) });
        blob = await canvasBlob(c);
      }
      if (blob && blob.size > 20000) { host.innerHTML = ''; host.style.cssText = ''; window.scrollTo(0, sy); return blob; }
      lastErr = new Error('empty');
    } catch (e) { lastErr = e; console.warn('engine ' + eng + ' failed', e); }
  }
  host.innerHTML = ''; host.style.cssText = '';
  throw new AiError('تعذّر صنع الصورة. جرّب محرّكًا آخر من الإعدادات ⚙️.', 'img');
}
