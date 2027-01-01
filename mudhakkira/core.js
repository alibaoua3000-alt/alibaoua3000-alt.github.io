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
function b64(u8) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = () => rej(fr.error); fr.readAsDataURL(new Blob([u8])); }); }
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fmtMin = n => { n = Math.max(0, Math.round(n)); const h = Math.floor(n / 60), mm = n % 60; return h ? `${h}:${String(mm).padStart(2, '0')}:00` : `${mm}:00`; };
const fmtSize = b => b > 1e6 ? (b / 1e6).toFixed(1) + ' م.ب' : Math.max(1, Math.round(b / 1e3)) + ' ك.ب';

/* ================= التخزين ================= */
const DB = {
  p: null,
  open() {
    return this.p || (this.p = new Promise((res, rej) => {
      const r = indexedDB.open('mudhakkira_db', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('memos', { keyPath: 'id' }); d.createObjectStore('blobs'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async tx(store, mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store); let out;
      const q = fn(s); if (q) q.onsuccess = () => { out = q.result; };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  all() { return this.tx('memos', 'readonly', s => s.getAll()); },
  put(m) { return this.tx('memos', 'readwrite', s => s.put(m)); },
  del(id) { return this.tx('memos', 'readwrite', s => s.delete(id)); },
  putBlob(k, v) { return this.tx('blobs', 'readwrite', s => s.put(v, k)); },
  getBlob(k) { return this.tx('blobs', 'readonly', s => s.get(k)); },
  delPrefix(p) { return this.tx('blobs', 'readwrite', s => s.delete(IDBKeyRange.bound(p, p + '￿'))); }
};
const SKEY = 'mudhakkira_settings_v1';
let ST = { key: '', model: 'auto', via: 'app', ai: 'gemini', author: 'علي بشير باوه', look: { d: 'classic', c: 'multi' }, voice: '' };
try { Object.assign(ST, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) {}
if (!ST.key) {
  try { const f = JSON.parse(localStorage.getItem('mustakhrij_settings_v1') || 'null'); if (f && f.key) ST.key = f.key; } catch (e) {}
  try { const m = JSON.parse(localStorage.getItem('maktabati_sawtiya_v1') || 'null'); if (!ST.key && m && m.settings && m.settings.aiKey) ST.key = m.settings.aiKey; } catch (e) {}
}
/* ===== الذكاء الاصطناعي للنسخ واللصق ===== */
const AIS = [
  { k: 'gemini', n: 'جيميناي', u: 'https://gemini.google.com/app', can: 'pdf scan images text yt audio web', d: 'يقرأ كل المصادر: الكتب المصوّرة، ويشاهد يوتيوب، ويسمع الصوت، ويفتح الروابط' },
  { k: 'deepseek', n: 'ديب سيك', u: 'https://chat.deepseek.com/', can: 'pdf images text', d: 'ممتاز للنصوص وكتب PDF النصية — لا يشاهد يوتيوب ولا يسمع الصوت' },
  { k: 'chatgpt', n: 'شات جي بي تي', u: 'https://chatgpt.com/', can: 'pdf scan images text web', d: 'نصوص وكتب وصور وروابط — لا يشاهد يوتيوب ولا يسمع الصوت' },
  { k: 'claude', n: 'كلود', u: 'https://claude.ai/new', can: 'pdf scan images text', d: 'نصوص وكتب وصور — لا يشاهد يوتيوب ولا يسمع الصوت' },
  { k: 'qwen', n: 'كوين', u: 'https://chat.qwen.ai/', can: 'pdf scan images text', d: 'نصوص وكتب وصور — لا يشاهد يوتيوب' },
  { k: 'grok', n: 'غروك', u: 'https://grok.com/', can: 'pdf images text web', d: 'نصوص وكتب وروابط — لا يشاهد يوتيوب' },
  { k: 'kimi', n: 'كيمي', u: 'https://www.kimi.com/', can: 'pdf images text web', d: 'نصوص طويلة وكتب — لا يشاهد يوتيوب' },
  { k: 'copilot', n: 'كوبايلوت', u: 'https://copilot.microsoft.com/', can: 'images text web', d: 'نصوص وروابط' },
  { k: 'mistral', n: 'ميسترال', u: 'https://chat.mistral.ai/chat', can: 'pdf images text web', d: 'نصوص وكتب وروابط' }
];
const AI = () => AIS.find(a => a.k === ST.ai) || AIS[0];
const aiCan = (kind, a) => (a || AI()).can.split(' ').includes(kind);
const AI_NEED = { yt: 'لا يشاهد فيديوهات يوتيوب', audio: 'لا يسمع الملفات الصوتية', web: 'لا يفتح الروابط', pdf: 'لا يقرأ ملفات PDF', images: 'لا يقرأ الصور', text: '' };
// سطر أمان يُلحق بالتعليمات حين يكون المصدر فوق قدرة الموقع المختار
const aiGuard = kind => aiCan(kind) || ST.ai === 'gemini' ? '' : '\n\nتنبيه مهم: إن لم تستطع الوصول إلى المصدر نفسه (الملف أو الرابط أو المقطع) وقراءته فعلًا، فاكتب ذلك صراحة في سطر واحد، ولا تكتب شيئًا من عندك.';
const saveST = () => { try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) {} };
let MEMOS = [];
const M = id => MEMOS.find(m => m.id === id);
async function save(m) { m.updated = Date.now(); await DB.put(m); }

/* ================= المكتبات الخارجية ================= */
const LIBS = {
  pdflib: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
  mammoth: 'https://cdn.jsdelivr.net/npm/mammoth@1.13.0/mammoth.browser.min.js',
  h2c: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
};
const libP = {};
function need(n) {
  if (libP[n]) return libP[n];
  return libP[n] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = LIBS[n]; s.onload = res;
    s.onerror = () => { libP[n] = null; rej(new AiError('تعذّر تحميل أداة لازمة. تحقّق من الإنترنت.', 'net')); };
    document.head.appendChild(s);
  });
}

/* ================= أنواع المصادر ================= */
// unit: وحدة التقدّم في المصدر. ratio: كم وحدةً لكل صفحة مذكرة بحسب الكثافة
const KINDS = {
  pdf: { icon: '📕', label: 'كتاب PDF', unit: 'ص', units: 'صفحات الكتاب', color: '#0f5e4a', cls: 'paged' },
  text: { icon: '📄', label: 'نص', unit: 'مقطع', units: 'المقاطع', color: '#1565C0', cls: 'paged' },
  images: { icon: '🖼️', label: 'صور صفحات', unit: 'صورة', units: 'الصور', color: '#6A1B9A', cls: 'paged' },
  yt: { icon: '▶️', label: 'درس يوتيوب', unit: 'د', units: 'الدقائق', color: '#b42318', cls: 'timed' },
  audio: { icon: '🎧', label: 'درس صوتي', unit: 'د', units: 'الدقائق', color: '#b7892e', cls: 'timed' },
  web: { icon: '🌐', label: 'صفحة ويب', unit: 'جزء', units: 'الصفحة', color: '#00695C', cls: 'whole' }
};
const DENS = {
  short: { label: 'مختصرة', paged: 12, timed: 8, whole: 3 },
  mid: { label: 'متوسطة', paged: 7, timed: 5, whole: 6 },
  long: { label: 'موسّعة', paged: 4, timed: 3, whole: 10 }
};
const STYLES = {
  full: { n: 'مذكّرة شاملة', p: '' },
  brief: { n: 'ملخّص مركّز', p: 'اجعلها ملخّصًا مركّزًا: رؤوس المسائل والتعريفات والأحكام وأقوى دليل، في نقاط وجداول، بلا إطالة.' },
  qa: { n: 'سؤال وجواب', p: 'اعرض المادة كلها أسئلةً وأجوبة: في كل صفحة جداول (السؤال | الجواب) أو فقرات وسمها السؤال.' },
  tables: { n: 'جداول ومقارنات', p: 'اجعل أكثر المحتوى جداول ومقارنات بين الأقوال والأنواع.' },
  maps: { n: 'خرائط وتقسيمات', p: 'اجعل أكثر المحتوى أشجار تقسيم وخرائط: الأقسام والشروط والأركان.' },
  teach: { n: 'تحضير درس', p: 'رتّبها تحضيرًا للتدريس: هدف الصفحة، ثم الشرح بمثال قريب، ثم سؤال للطلاب في صندوق فائدة.' }
};
const OUT_PER_CALL = { key: 8, app: 5 };
const MAX_SPAN = { pdf: 60, text: 60, images: 20, yt: 30, audio: 40 };
const kindCls = m => (KINDS[m.kind] || KINDS.pdf).cls;
const ratioOf = m => (DENS[m.density] || DENS.mid)[kindCls(m)];
function totalUnits(m) {
  if (m.kind === 'yt' || m.kind === 'audio') return Math.ceil((m.duration || 0) / 60);
  if (m.kind === 'web') return 1;
  return m.pageCount || 0;
}
function nextBatch(m, via) {
  const tot = totalUnits(m), cur = m.cursor || 0;
  if (tot && cur >= tot) return null;
  if (m.kind === 'web') return { a: 1, z: 1, outN: ratioOf(m) };
  const ratio = ratioOf(m), outN = OUT_PER_CALL[via] || 8;
  let span = Math.min(MAX_SPAN[m.kind] || 40, Math.max(3, Math.round(outN * ratio)));
  if (m.kind === 'audio' && m.mp3Slice) span = Math.min(span, m.mp3Slice);
  if (m.spanCut) span = Math.max(2, Math.floor(span / m.spanCut));
  const a = cur + 1, z = tot ? Math.min(tot, cur + span) : cur + span;
  return { a, z, outN: Math.max(2, Math.round((z - a + 1) / ratio)) };
}
const estPages = m => { const t = totalUnits(m); return m.kind === 'web' ? ratioOf(m) : t ? Math.ceil(t / ratioOf(m)) : 0; };

/* ================= النصوص (وورد، مقالات، نص ملصق) ================= */
function splitText(text, size) {
  size = size || 1700;
  text = String(text || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const out = []; let i = 0;
  while (i < text.length) {
    let j = Math.min(text.length, i + size);
    if (j < text.length) { const k = text.lastIndexOf('\n', j); if (k > i + size * 0.6) j = k; else { const k2 = text.lastIndexOf(' ', j); if (k2 > i + size * 0.6) j = k2; } }
    const s = text.slice(i, j).trim(); if (s) out.push(s); i = j;
  }
  return out;
}
let TXC = null;
async function textChunks(m) { if (TXC && TXC.id === m.id) return TXC.c; const t = await DB.getBlob(m.id + ':text'); TXC = { id: m.id, c: splitText(t || '') }; return TXC.c; }
async function readDocx(file) {
  await need('mammoth');
  const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return r.value || '';
}
// قارئ صفحات الويب: يحوّل أي صفحة إلى نص (خدمة r.jina.ai العامة)
async function readWeb(url) {
  const r = await fetch('https://r.jina.ai/' + url, { headers: { 'X-Return-Format': 'markdown' } });
  if (!r.ok) throw new Error('reader ' + r.status);
  const t = await r.text();
  const title = (t.match(/^Title:\s*(.+)$/m) || [])[1] || '';
  const body = t.split(/^Markdown Content:\s*$/m)[1] || t;
  return { title: title.trim(), text: body, links: [...body.matchAll(/\((https?:\/\/[^)\s]+)\)/g)].map(x => x[1]).concat([...body.matchAll(/(https?:\/\/[^\s)\]"']+\.(?:mp3|m4a|wav|ogg|aac|opus|amr)(?:\?[^\s)\]"']*)?)/gi)].map(x => x[1])) };
}
function cleanMarkdown(t) {
  return String(t || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/\*\*|__/g, '').replace(/^\s*[-*]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
}
// يقيس نسبة العربية في النص المستخرج؛ نص قليل يعني أن القارئ لم يجد المقال
const arabicLen = t => (String(t).match(/[؀-ۿ]/g) || []).length;

/* ================= الصوت ================= */
const AUDIO_RE = /\.(mp3|m4a|wav|ogg|oga|aac|opus|amr|flac|webm|mp4|m4v|mov)(\?|#|$)/i;
const mimeOf = name => {
  const e = (String(name).match(/\.([a-z0-9]+)(\?|#|$)/i) || [])[1] || '';
  return ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', aac: 'audio/aac', opus: 'audio/ogg', amr: 'audio/amr', flac: 'audio/flac', webm: 'audio/webm', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime' })[e.toLowerCase()] || 'audio/mpeg';
};
function mediaDuration(blob) {
  return new Promise(res => {
    const a = document.createElement(blob.type.startsWith('video') ? 'video' : 'audio');
    const u = URL.createObjectURL(blob); let done = false;
    const fin = v => { if (done) return; done = true; URL.revokeObjectURL(u); res(v); };
    a.preload = 'metadata'; a.onloadedmetadata = () => { if (isFinite(a.duration) && a.duration > 0) fin(a.duration); else { a.currentTime = 1e7; a.ontimeupdate = () => { a.ontimeupdate = null; fin(isFinite(a.duration) ? a.duration : 0); }; } };
    a.onerror = () => fin(0); setTimeout(() => fin(0), 15000); a.src = u;
  });
}
async function download(url, onProg, signal) {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('http ' + r.status);
  const len = +r.headers.get('content-length') || 0;
  if (!r.body || !r.body.getReader) { const b = new Uint8Array(await r.arrayBuffer()); return { bytes: b, type: r.headers.get('content-type') || '' }; }
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProg && onProg(got, len); }
  const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return { bytes: out, type: r.headers.get('content-type') || '' };
}
// أرشيف: يجلب قائمة ملفات المادة
async function archiveFiles(id) {
  const r = await fetch('https://archive.org/metadata/' + encodeURIComponent(id));
  if (!r.ok) throw new Error('archive');
  const j = await r.json();
  const all = (j.files || []).filter(f => f.name && (AUDIO_RE.test(f.name) || /\.(pdf|txt|docx)$/i.test(f.name)) && !/_spectrogram|_sample|\.(afpk|png|jpg|gif)$/i.test(f.name));
  const base = n => n.replace(/\.[^.]+$/, '');
  const hasMp3 = new Set(all.filter(f => /\.mp3$/i.test(f.name)).map(f => base(f.name)));
  const files = all.filter(f => /\.mp3$/i.test(f.name) || !AUDIO_RE.test(f.name) || !hasMp3.has(base(f.name)));
  const seen = new Set(), list = [];
  for (const f of files) { if (seen.has(f.name)) continue; seen.add(f.name); list.push({ name: f.name, size: +f.size || 0, len: parseFloat(f.length) || 0, title: f.title || '', url: `https://archive.org/download/${encodeURIComponent(id)}/${f.name.split('/').map(encodeURIComponent).join('/')}` }); }
  list.sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }));
  return { title: (j.metadata && (Array.isArray(j.metadata.title) ? j.metadata.title[0] : j.metadata.title)) || id, creator: (j.metadata && (Array.isArray(j.metadata.creator) ? j.metadata.creator[0] : j.metadata.creator)) || '', files: list };
}

/* ================= يوتيوب ================= */
function ytId(u) {
  u = String(u || '').trim();
  const m = u.match(/(?:youtu\.be\/|v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(u) ? u : null;
}
let ytApiP = null;
function ytApi() {
  if (ytApiP) return ytApiP;
  return ytApiP = new Promise(res => {
    if (window.YT && YT.Player) return res();
    window.onYouTubeIframeAPIReady = () => res();
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  });
}
function ytInfo(vid) {
  return new Promise(async res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    setTimeout(() => fin({ dur: 0, title: '' }), 9000);
    try {
      await ytApi();
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:-9999px;width:200px;height:120px'; const h = document.createElement('div'); d.appendChild(h); document.body.appendChild(d);
      const p = new YT.Player(h, { videoId: vid, width: 200, height: 120, playerVars: { autoplay: 0, controls: 0 }, events: {
        onReady: e => { let t = 0; const tick = () => { const dur = e.target.getDuration ? e.target.getDuration() : 0; const vd = e.target.getVideoData ? e.target.getVideoData() : {}; if (dur > 0 || t++ > 10) { fin({ dur: dur || 0, title: (vd && vd.title) || '' }); try { p.destroy(); d.remove(); } catch (er) {} } else setTimeout(tick, 400); }; tick(); },
        onError: () => { fin({ dur: 0, title: '' }); try { d.remove(); } catch (er) {} }
      } });
    } catch (e) { fin({ dur: 0, title: '' }); }
  });
}

/* ================= Gemini ================= */
let MODEL_CACHE = null;
async function listModels() {
  if (MODEL_CACHE) return MODEL_CACHE;
  const key = (ST.key || '').trim(); if (!key) return [];
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=' + encodeURIComponent(key));
    if (!r.ok) return [];
    const j = await r.json();
    const ok = (j.models || []).filter(x => (x.supportedGenerationMethods || []).includes('generateContent'))
      .map(x => ({ id: x.name.replace(/^models\//, '') }))
      .filter(x => /^gemini/.test(x.id) && !/(tts|image|live|embed|audio|robotics|computer|learnlm|nano|veo|imagen|thinking-exp|aqa|native)/i.test(x.id));
    const ver = id => { const m = id.match(/gemini-(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
    const tier = id => /flash-lite/.test(id) ? 1 : /flash/.test(id) ? 2 : /pro/.test(id) ? 3 : 0;
    ok.sort((a, b) => tier(b.id) - tier(a.id) || ver(b.id) - ver(a.id) || (/preview|exp/.test(a.id) ? 1 : 0) - (/preview|exp/.test(b.id) ? 1 : 0));
    MODEL_CACHE = ok; return ok;
  } catch (e) { return []; }
}
async function modelChain(fast) {
  const list = await listModels();
  const pick = re => (list.find(x => re.test(x.id)) || {}).id;
  const chain = fast
    ? [pick(/flash(?!-lite)/), 'gemini-flash-latest', 'gemini-2.5-flash', ST.model !== 'auto' ? ST.model : null, pick(/pro/), pick(/flash-lite/)]
    : [ST.model !== 'auto' ? ST.model : null, pick(/pro/), pick(/flash(?!-lite)/), 'gemini-pro-latest', 'gemini-flash-latest', 'gemini-2.5-pro', 'gemini-2.5-flash', pick(/flash-lite/), 'gemini-flash-lite-latest'];
  return chain.filter((v, i, a) => v && a.indexOf(v) === i);
}
async function gemini(model, parts, o) {
  const key = (ST.key || '').trim();
  if (!key) throw new AiError('أضف مفتاح Gemini أولًا من الإعدادات ⚙️، أو استعمل طريقة «تطبيق Gemini».', 'nokey');
  const body = { contents: [{ role: 'user', parts }], generationConfig: { temperature: o.temp ?? 0.35, maxOutputTokens: 65536 } };
  if (o.json !== false && !o.tools) body.generationConfig.responseMimeType = 'application/json';
  if (o.lowRes) body.generationConfig.mediaResolution = 'MEDIA_RESOLUTION_LOW';
  if (o.tools) body.tools = [{ url_context: {} }];
  let r, j = null;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: o.signal });
  } catch (e) {
    if (o.signal && o.signal.aborted) throw new AiError('أُلغي.', 'abort');
    throw new AiError('تعذّر الاتصال بخدمة Gemini. تحقّق من الإنترنت.', 'net');
  }
  try { j = await r.json(); } catch (e) {}
  const msg = (j && j.error && j.error.message) || '';
  if (r.status === 404) throw new AiError('النموذج غير متاح: ' + model, 'model');
  if (r.status === 400 && o.lowRes && /media.?resolution/i.test(msg)) throw new AiError('', 'lowres');
  if (!r.ok) {
    if (/api key/i.test(msg) || r.status === 401) throw new AiError('مفتاح Gemini غير صالح. راجعه في الإعدادات ⚙️.', 'key');
    if (r.status === 403) throw new AiError('المفتاح مرفوض أو غير مفعّل. راجعه في الإعدادات ⚙️.', 'key');
    if (r.status === 429) { const e = new AiError('بلغتَ الحدّ المجاني المؤقت.', 'quota'); e.zero = /limit:\s*0\b/.test(msg); throw e; }
    if (r.status === 413 || /too large|exceeds|payload size|request size|token count/i.test(msg)) throw new AiError('الجزء كبير جدًا.', 'toolarge');
    if (r.status >= 500) throw new AiError('خدمة Gemini مشغولة الآن.', 'busy');
    if (o.tools && /url|tool/i.test(msg)) throw new AiError('هذا النموذج لا يفتح الروابط: ' + model, 'model');
    throw new AiError('تعذّرت المعالجة' + (msg ? ': ' + msg.slice(0, 200) : '.'), 'bad');
  }
  const cand = j && j.candidates && j.candidates[0];
  if (!cand) {
    if (j && j.promptFeedback && j.promptFeedback.blockReason) throw new AiError('رفض Gemini معالجة هذا المحتوى.', 'blocked');
    throw new AiError('لم يُرجِع Gemini نتيجة.', 'empty');
  }
  const txt = ((cand.content && cand.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (o.tools) {
    const um = cand.urlContextMetadata || cand.url_context_metadata;
    const list = um && (um.urlMetadata || um.url_metadata);
    if (list && list.length && list.every(u => !/SUCCESS/.test(u.urlRetrievalStatus || u.url_retrieval_status || ''))) throw new AiError('لم يستطع Gemini فتح الرابط. تأكّد أنه رابط عام، أو استعمل طريقة «تطبيق Gemini».', 'url');
  }
  if (!txt.trim()) {
    if (cand.finishReason === 'RECITATION') throw new AiError('توقّف Gemini لأن النص منقول حرفيًا.', 'recitation');
    if (cand.finishReason === 'SAFETY') throw new AiError('رفض Gemini معالجة هذا الجزء.', 'blocked');
    throw new AiError('لم يُرجِع Gemini نتيجة.', 'empty');
  }
  return { txt, finish: cand.finishReason };
}
async function aiTry(build, say, signal, fast) {
  const models = await modelChain(fast); let last = null, sawBusy = false, sawQuota = false;
  for (let mi = 0; mi < models.length; mi++) {
    for (let at = 0; at < 3; at++) {
      if (at) {
        const q = last && last.code === 'quota';
        say(q ? 'بلغ الحدّ المؤقت، أنتظر قليلًا ثم أكمل…' : 'Gemini مشغول، أعيد المحاولة…');
        await sleep(q ? 40000 : (at === 1 ? 4000 : 10000), signal);
      }
      try { return await build(models[mi]); }
      catch (e) {
        last = e;
        if (['abort', 'toolarge', 'key', 'nokey', 'url', 'blocked'].includes(e.code)) throw e;
        if (e.code === 'busy') { sawBusy = true; continue; }
        if (e.code === 'empty' || e.code === 'parse' || e.code === 'net' || e.code === 'recitation') continue;
        if (e.code === 'quota') { sawQuota = true; if (e.zero) break; if (at < 1) continue; break; }
        if (e.code === 'model' || e.code === 'bad') break;
        throw e;
      }
    }
    if (mi + 1 < models.length) say('أجرّب نموذجًا آخر من Gemini…');
  }
  if (sawQuota) throw new AiError('بلغتَ الحدّ المجاني المؤقت. انتظر قليلًا ثم أعد، أو استعمل طريقة «تطبيق Gemini».', 'quota');
  if (sawBusy) throw new AiError('خدمة Gemini مشغولة الآن رغم إعادة المحاولة. أعد بعد قليل، أو استعمل طريقة «تطبيق Gemini».', 'busy');
  throw last || new AiError('تعذّر التوليد.', 'x');
}
function looseJSON(t, key) {
  key = key || 'pages';
  t = String(t || '').trim().replace(/^[\s\S]*?```(?:json)?\s*/i, m => /```/.test(m) ? '' : m).replace(/\s*```[\s\S]*$/, '');
  try { return JSON.parse(t); } catch (e) {}
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  if (s >= 0 && e > s) { try { return JSON.parse(t.slice(s, e + 1)); } catch (er) {} }
  const a = t.indexOf('['), z = t.lastIndexOf(']');
  if (a >= 0 && z > a && (s < 0 || a < s)) { try { return { [key]: JSON.parse(t.slice(a, z + 1)) }; } catch (er) {} }
  if (s >= 0) { // رد مقطوع: نحتفظ بما اكتمل
    const body = t.slice(s); let k = body.length, n = 0;
    while ((k = body.lastIndexOf('}', k - 1)) > 0 && n++ < 150) {
      for (const tail of [']}', ']}]}', '}]}', ']}}', ']}]}]}']) { try { const o = JSON.parse(body.slice(0, k + 1) + tail); if (o && o[key]) return o; } catch (er) {} }
    }
  }
  return null;
}
// رفع ملف كبير إلى Gemini (Files API) — للصوت الطويل
async function uploadToGemini(bytes, mime, name, onProg) {
  const key = (ST.key || '').trim();
  const start = await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files?key=' + encodeURIComponent(key), {
    method: 'POST', headers: { 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': mime, 'Content-Type': 'application/json' },
    body: JSON.stringify({ file: { display_name: name.slice(0, 60) } })
  });
  const url = start.headers.get('x-goog-upload-url');
  if (!start.ok || !url) throw new AiError('تعذّر رفع الملف إلى Gemini.', 'upload');
  onProg && onProg('يرفع الملف إلى Gemini…');
  const up = await fetch(url, { method: 'POST', headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }, body: bytes });
  const j = await up.json().catch(() => null);
  if (!up.ok || !j || !j.file) throw new AiError('تعذّر رفع الملف إلى Gemini.', 'upload');
  let f = j.file;
  for (let i = 0; i < 60 && f.state === 'PROCESSING'; i++) {
    onProg && onProg('يعالج Gemini الملف…');
    await sleep(4000);
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/${f.name}?key=${encodeURIComponent(key)}`); f = await g.json();
  }
  if (f.state && f.state !== 'ACTIVE') throw new AiError('لم يقبل Gemini الملف.', 'upload');
  return { uri: f.uri, mime: f.mimeType || mime, exp: Date.now() + 46 * 3600e3 };
}
