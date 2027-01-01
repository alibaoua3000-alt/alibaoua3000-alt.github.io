'use strict';
/* ================= التصاميم والألوان ================= */
const DESIGNS = [
  { id: 'classic', name: 'كلاسيكي', ic: '🎀' }, { id: 'andalus', name: 'أندلسي', ic: '🕌' }, { id: 'manus', name: 'مخطوط', ic: '📜' },
  { id: 'modern', name: 'عصري', ic: '▮' }, { id: 'info', name: 'إنفوجرافيك', ic: '🎨' }, { id: 'note', name: 'دفتر', ic: '📒' },
  { id: 'night', name: 'ليلي', ic: '🌙' }, { id: 'print', name: 'للطباعة', ic: '🖨️' },
  { id: 'zumurrud', name: 'زمرّدي', ic: '💚' }, { id: 'rawda', name: 'روضة', ic: '🌿' }, { id: 'royal', name: 'ملكي', ic: '👑' }, { id: 'mag', name: 'مجلّة', ic: '📰' },
  { id: 'cards', name: 'بطاقات', ic: '🗂️' }, { id: 'geo', name: 'هندسي', ic: '🔷' }, { id: 'board', name: 'سبّورة', ic: '🧑‍🏫' }, { id: 'calm', name: 'هادئ', ic: '🤍' }
];
const MIXES = [{ id: 'mixL', name: 'منوّع: كل درس بتصميم', ic: '🔀' }, { id: 'mixP', name: 'منوّع: كل صفحة بتصميم', ic: '🎲' }];
const MIX_SET = ['classic', 'andalus', 'modern', 'info', 'manus', 'note', 'zumurrud', 'rawda', 'royal', 'mag', 'cards', 'geo', 'calm'];
const PALS = {
  green: { name: 'أخضر', a: '#0f5e4a', a2: '#b7892e', s: '#eaf4ef' },
  olive: { name: 'زيتوني', a: '#4d6b1f', a2: '#a8741a', s: '#f1f5e6' },
  emerald: { name: 'زمرّدي', a: '#046c4e', a2: '#0e9f6e', s: '#e6f6ef' },
  black: { name: 'أسود وذهبي', a: '#1c1c1c', a2: '#b8912f', s: '#f4f1e8' },
  red: { name: 'أحمر', a: '#8e1b1b', a2: '#c98a2b', s: '#fbeceb' },
  blue: { name: 'أزرق', a: '#123c7a', a2: '#2a8fbd', s: '#eaf1fb' },
  purple: { name: 'بنفسجي', a: '#4a1f74', a2: '#c2185b', s: '#f3ecf9' },
  brown: { name: 'بنّي', a: '#6b3e12', a2: '#c9a227', s: '#f8f0e1' },
  teal: { name: 'فيروزي', a: '#00695c', a2: '#ef6c00', s: '#e4f4f1' },
  navy: { name: 'كحلي', a: '#1a2a4f', a2: '#d4a017', s: '#eceff6' },
  rose: { name: 'وردي', a: '#ad1457', a2: '#6a1b9a', s: '#fcebf2' }
};
const PAL_ORDER = ['navy', 'teal', 'red', 'purple', 'blue', 'brown', 'green', 'rose'];
const TITLES = ['#00695C', '#7A1F1F', '#1565C0', '#6A1B9A', '#BF360C', '#8D6E00', '#2E7D32', '#AD1457'];
const KIDC = ['#C62828', '#2E7D32', '#1565C0', '#D9822B'];
const BULC = ['#2E7D9A', '#C79A6B', '#7CB342', '#8E24AA', '#D9822B'];
const lookOf = m => Object.assign({ d: 'classic', c: 'multi' }, ST.look || {}, m.look || {});
function lessonIndex(m, lesson) {
  if (!m._li || m._liN !== m.raw.length) { m._li = new Map(); [...new Set(m.raw.map(p => p.lesson))].forEach((l, i) => m._li.set(l, i)); m._liN = m.raw.length; }
  return m._li.has(lesson) ? m._li.get(lesson) : 0;
}
function pageLook(m, pg, idx) {
  const L = lookOf(m), li = lessonIndex(m, pg.lesson);
  const d = L.d === 'mixL' ? MIX_SET[li % MIX_SET.length] : L.d === 'mixP' ? MIX_SET[idx % MIX_SET.length] : L.d;
  const pal = L.c === 'multi' ? PALS[PAL_ORDER[li % PAL_ORDER.length]] : (PALS[L.c] || PALS.green);
  let tc = pal.a;
  if (L.c === 'multi' && (d === 'classic' || d === 'andalus' || d === 'manus' || d === 'note')) tc = TITLES[(idx + li) % TITLES.length];
  if (d === 'print') tc = '#111';
  return { d, pal, tc };
}
const varsOf = (pal, tc) => `--a:${pal.a};--a2:${pal.a2};--s:${pal.s};--tc:${tc}`;

/* ================= الكتل ================= */
function md(s) {
  let h = esc(s);
  h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/==(.+?)==/g, '<span class="hl">$1</span>')
    .replace(/\{(r|g|b|o|pu|t)[:：]([^{}]+?)\}/g, '<span class="$1">$2</span>')
    .replace(/صلى الله عليه وسلم(?!\S)/g, 'ﷺ');
  return h;
}
const plain = s => String(s || '').replace(/\*\*|==/g, '').replace(/\{(?:r|g|b|o|pu|t)[:：]([^{}]+?)\}/g, '$1');
function blockHTML(b, i) {
  switch (b.t) {
    case 'p': return `<div class="p">${b.tag ? `<span class="tag">${esc(b.tag)}</span>` : ''}${md(b.x)}</div>`;
    case 'verse': return `<div class="v">${md(b.x)}${b.s ? `<div class="s">${esc(b.s)}</div>` : ''}</div>`;
    case 'dal': return `<div class="dal"><span class="h">${esc(b.h || 'الدليل')}</span><div>${md(b.x)}</div>${b.s ? `<div class="s">${esc(b.s)}</div>` : ''}</div>`;
    case 'tip': return `<div class="tip">${md(b.x)}</div>`;
    case 'warn': return `<div class="warn">${md(b.x)}</div>`;
    case 'table': {
      const st = ` style="grid-template-columns:${b.w.map(v => v + 'fr').join(' ')}"`;
      return `<div class="tbl">${b.head.some(Boolean) ? `<div class="tr th"${st}>${b.head.map(h => `<div class="td">${md(h)}</div>`).join('')}</div>` : ''}${b.rows.map(r => `<div class="tr"${st}>${r.map(c => `<div class="td">${md(c)}</div>`).join('')}</div>`).join('')}</div>`;
    }
    case 'tree': return `<div class="tree">${b.root ? `<div class="root">${md(b.root)}</div>` : ''}<div class="kids">${b.kids.map((k, j) => `<div class="kid" style="--kc:${KIDC[j % 4]}"><span class="k">${md(k.k)}</span>${md(k.d)}</div>`).join('')}</div></div>`;
    case 'pair': return `<div class="box2">${[b.a, b.b].map(o => `<div class="mini"><span class="k">${md(o.k)}</span> ${md(o.x)}</div>`).join('')}</div>`;
    case 'bullets': return `<div class="bls">${b.items.map((t, j) => `<div class="bl" style="--bc:${BULC[(i + j) % BULC.length]}"><i></i><div>${md(t)}</div></div>`).join('')}</div>`;
    case 'poem': return `<div class="v">${b.lines.map(l => `<div class="l"><span>${md(l[0])}</span><span>${md(l[1])}</span></div>`).join('')}</div>`;
  }
  return '';
}
function blockText(b) {
  switch (b.t) {
    case 'table': return [b.head.join('، ')].concat(b.rows.map(r => r.join('، '))).join('. ');
    case 'tree': return (b.root ? b.root + ': ' : '') + b.kids.map(k => k.k + '، ' + k.d).join('. ');
    case 'pair': return b.a.k + ': ' + b.a.x + '. ' + b.b.k + ': ' + b.b.x;
    case 'bullets': return b.items.join('. ');
    case 'poem': return b.lines.map(l => l.join('، ')).join('. ');
    default: return (b.tag ? b.tag + ': ' : '') + (b.x || '') + (b.s ? ' (' + b.s + ')' : '');
  }
}
const pageText = pg => plain(pg.title + '. ' + pg.blocks.map(blockText).join('. '));

/* ================= الصفحة ================= */
function embParts(m) { const w = S(m.short || m.title).split(/\s+/).filter(Boolean); return { a: w[0] || '', b: w.slice(1, 4).join(' ') }; }
function titleSize(t) { const n = S(t).length; return n <= 18 ? 46 : n <= 24 ? 40 : n <= 30 ? 34 : n <= 38 ? 29 : 25; }
const byName = m => m.by || ST.author;
function frameHTML(m, o) {
  // o: { d, pal, tc, k, tf, lesson, section, title, body, src, no }
  const e = embParts(m), L = AR(o.lesson);
  return `<div class="mp d-${o.d}" style="${varsOf(o.pal, o.tc)};--k:${o.k || 1};--tf:${o.tf || 46}px">
<div class="bg"></div><div class="orn"><i>۞</i><i>۞</i><i>۞</i><i>۞</i></div><div class="band"></div>
<div class="side"><span class="l1">${o.lesson === 'F' ? 'فهرس' : 'الدرس'}</span><span class="l2">${o.lesson === 'F' ? '' : L}</span><span class="l3">${esc(o.section || '')}</span><span class="l4"></span></div>
<div class="rib"><b>${o.lesson === 'F' ? 'الفهرس' : 'الدرس ' + L}</b><span>${esc(o.section || '')}<br></span>${esc(e.a)}</div>
<div class="emb"><div class="e1">${esc(e.a)}</div><div class="e2">${esc(e.b)}</div></div>
<div class="ttl">${esc(o.title)}</div>
<div class="lsub"><span>${o.lesson === 'F' ? esc(m.title) : 'الدرس ' + L + (o.section ? ' · ' + esc(o.section) : '')}</span></div><div class="bar2"></div>
<div class="body"><div class="inner">${o.body}</div></div>
<div class="foot"><span class="src"><b>المصدر:</b> ${esc(m.title)}${o.src ? ' — ' + esc(o.src) : ''}</span><span class="pn">${AR(o.no)}</span><span>إعداد: ${esc(byName(m))}</span></div></div>`;
}
function pageHTML(m, pg, idx, no, k) {
  const lk = pageLook(m, pg, idx);
  return frameHTML(m, { d: lk.d, pal: lk.pal, tc: lk.tc, k: k || pg.k || 1, tf: pg.tf || titleSize(pg.title), lesson: pg.lesson, section: pg.section, title: pg.title, body: pg.blocks.map(blockHTML).join(''), src: pg.src, no });
}
function coverHTML(m) {
  const L = lookOf(m), d = MIX_SET.includes(L.d) || DESIGNS.some(x => x.id === L.d) ? L.d : 'classic';
  const pal = L.c === 'multi' ? PALS.navy : (PALS[L.c] || PALS.green);
  const e = embParts(m), n = S(m.title).length;
  const cf = n <= 14 ? 68 : n <= 22 ? 58 : n <= 32 ? 48 : n <= 48 ? 40 : 34;
  const lines = Math.max(1, Math.ceil(n * cf * 0.52 / 640));
  const src = m.author ? `${m.kind === 'yt' || m.kind === 'audio' ? 'من دروس' : m.kind === 'web' ? 'عن' : 'عن كتاب'}: ${esc(m.author)}` : '';
  return `<div class="mp cover d-${d}" style="${varsOf(pal, pal.a)};--cf:${cf}px;--cst:${Math.round(350 + lines * cf * 1.32 + 24)}px"><div class="cfr"></div>
<div class="cemb">${esc(e.a)}</div>
<div class="ct">${esc(m.title)}</div>
<div class="cs">${m.subtitle ? esc(m.subtitle) + '<br>' : ''}${src ? `<span style="font-size:19px">${src}</span>` : ''}</div>
<div class="cb"><div class="k">إعداد: ${esc(byName(m))}</div><div class="d">مذكّرة ملوّنة · ${AR(m.pages.length)} صفحة</div></div></div>`;
}
function fahrasItems(m) {
  const items = []; let last = null;
  m.pages.forEach((p, i) => {
    if (p.lesson !== last) { last = p.lesson; items.push({ h: `الدرس ${AR(p.lesson)}${p.section ? ': ' + p.section : ''}` }); }
    if (!p.cont) items.push({ t: p.title, n: i + 2 });
  });
  return items;
}
function fahrasHTML(m, cols, k, nk) {
  const L = lookOf(m), d = DESIGNS.some(x => x.id === L.d) ? L.d : 'classic';
  const pal = L.c === 'multi' ? PALS.navy : (PALS[L.c] || PALS.green);
  const col = list => list.map(x => x.h ? `<div class="fh">${esc(x.h)}</div>` : `<div class="fr2"><span>${esc(x.t)}</span><i></i><b>${AR(x.n)}</b></div>`).join('');
  return frameHTML(m, { d, pal, tc: d === 'print' ? '#111' : pal.a, lesson: 'F', section: '', title: 'فهرس الموضوعات' + (nk > 1 ? ' (' + AR(k + 1) + ')' : ''), tf: 40,
    body: `<div class="fx"><div class="c">${col(cols[0] || [])}</div><div class="c">${col(cols[1] || [])}</div></div>`, src: '', no: m.pages.length + 2 + k });
}

/* ================= ضبط المساحة ================= */
let fontsReady = null;
function loadFonts() {
  return fontsReady || (fontsReady = Promise.all(['16px "Noto Sans Arabic"', 'bold 16px "Noto Sans Arabic"', 'bold 20px Amiri', '20px Amiri', '20px Lalezar', 'bold 20px "Aref Ruqaa"', 'bold 20px "Reem Kufi"']
    .map(f => document.fonts.load(f, 'العربية ۞').catch(() => {}))).then(() => document.fonts.ready));
}
function measure(html) {
  const ms = $('#measure'); ms.innerHTML = html;
  const b = ms.querySelector('.body'), t = ms.querySelector('.ttl');
  return { ov: b.scrollHeight - b.clientHeight, tov: t ? t.scrollWidth - t.clientWidth : 0 };
}
const KS = [1, 0.96, 0.92, 0.88, 0.85];
function fitOne(m, p, idx) {
  let tf = titleSize(p.title);
  for (let i = 0; i < 7; i++) { p.tf = tf; if (measure(pageHTML(m, p, idx, 1, 1)).tov <= 1) break; tf -= 3; }
  for (const k of KS) { if (measure(pageHTML(m, p, idx, 1, k)).ov <= 1) { p.k = k; return true; } }
  return false;
}
const contTitle = t => /\(تابع\)$/.test(t) ? t : t + ' (تابع)';
async function fitAll(m, pages, onProg) {
  await loadFonts();
  const out = [], queue = pages.map(p => Object.assign({}, p, { rawId: p.rawId || p.id }));
  let guard = 0, done = 0;
  while (queue.length && guard++ < 2000) {
    const p = queue.shift(), idx = out.length;
    if (!p.cont) { done++; if (onProg && done % 4 === 0) { onProg(done, pages.length); await new Promise(r => setTimeout(r, 0)); } }
    if (fitOne(m, p, idx)) { out.push(p); continue; }
    const carry = [];
    while (p.blocks.length > 1 && !fitOne(m, p, idx)) carry.unshift(p.blocks.pop());
    if (!fitOne(m, p, idx)) {
      const b = p.blocks[0];
      const key = b.t === 'table' ? 'rows' : b.t === 'bullets' ? 'items' : b.t === 'poem' ? 'lines' : null;
      if (key && b[key].length > 1) {
        const h = Math.ceil(b[key].length / 2);
        carry.unshift(Object.assign({}, b, { [key]: b[key].slice(h) })); b[key] = b[key].slice(0, h);
        queue.unshift(p, Object.assign({}, p, { title: contTitle(p.title), blocks: carry, cont: true }));
        continue;
      }
      p.k = 0.8;
    }
    out.push(p);
    if (carry.length) queue.unshift(Object.assign({}, p, { title: contTitle(p.title), blocks: carry, cont: true, k: 1 }));
  }
  $('#measure').innerHTML = '';
  return out;
}
async function relayout(m, onProg) {
  m._li = null;
  m.pages = await fitAll(m, clone(m.raw), onProg);
  m.pages.forEach(p => { p.id = uid(); });
}
function fahrasPages(m) {
  const items = fahrasItems(m), pages = [];
  let i = 0;
  while (i < items.length) {
    let lo = 1, hi = Math.min(items.length - i, 90), best = 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, chunk = items.slice(i, i + mid), h = Math.ceil(chunk.length / 2);
      if (measure(fahrasHTML(m, [chunk.slice(0, h), chunk.slice(h)], 0, 1)).ov <= 1) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    let chunk = items.slice(i, i + best);
    if (chunk.length > 1 && chunk[chunk.length - 1].h && i + best < items.length) chunk = chunk.slice(0, -1);
    pages.push(chunk); i += chunk.length;
  }
  $('#measure').innerHTML = '';
  return pages.map((c, k) => { const h = Math.ceil(c.length / 2), a = c.slice(0, h), b = c.slice(h); if (a.length > 1 && a[a.length - 1].h) b.unshift(a.pop()); return fahrasHTML(m, [a, b], k, pages.length); });
}
async function allPagesHTML(m) {
  await loadFonts();
  return [coverHTML(m)].concat(m.pages.map((p, i) => pageHTML(m, p, i, i + 2))).concat(m.pages.length ? fahrasPages(m) : []);
}

/* ================= تحويل الصفحة إلى صورة (للـPDF والمشاركة) ================= */
async function snap(html, scale) {
  await need('h2c'); await loadFonts();
  const box = $('#snap'); box.innerHTML = html;
  const el = box.firstElementChild;
  try {
    return await html2canvas(el, { scale, backgroundColor: '#ffffff', logging: false, useCORS: true, x: 0, y: 0, width: 794, height: 1123, scrollX: 0, scrollY: 0, windowWidth: 794, windowHeight: 1123, ignoreElements: n => n.id === 'app' || n.id === 'pres' || n.id === 'quiz' || n.id === 'sheet' || n.id === 'printRoot' || n.id === 'measure' });
  } finally { box.innerHTML = ''; }
}
const canvasBlob = (c, type, q) => new Promise(res => c.toBlob(b => res(b), type, q));
async function buildPDF(m, q, onProg, signal) {
  await need('pdflib');
  const htmls = await allPagesHTML(m);
  const doc = await PDFLib.PDFDocument.create();
  doc.setTitle(m.title); doc.setAuthor(byName(m)); doc.setCreator('صانع المذكرات الملوّنة');
  const scale = q === 'hi' ? 2 : q === 'lo' ? 1.15 : 1.5, jq = q === 'hi' ? 0.9 : q === 'lo' ? 0.72 : 0.82;
  for (let i = 0; i < htmls.length; i++) {
    if (signal && signal.aborted) throw new AiError('أُلغي.', 'abort');
    onProg && onProg(i + 1, htmls.length);
    const c = await snap(htmls[i], scale);
    const blob = await canvasBlob(c, 'image/jpeg', jq);
    const img = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
    const pg = doc.addPage([595.28, 841.89]); pg.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    c.width = c.height = 1;
    if (i % 3 === 2) await new Promise(r => setTimeout(r, 0));
  }
  return doc.save();
}

/* ================= تصدير وورد ================= */
function wordHTML(m) {
  const bk = b => {
    switch (b.t) {
      case 'p': return `<p>${b.tag ? `<span class="tag">${esc(b.tag)}</span> ` : ''}${md(b.x)}</p>`;
      case 'verse': return `<p class="v">${md(b.x)}${b.s ? `<br><span class="s">${esc(b.s)}</span>` : ''}</p>`;
      case 'dal': return `<p class="dal"><b>${esc(b.h || 'الدليل')}:</b> ${md(b.x)}${b.s ? ` <span class="s">(${esc(b.s)})</span>` : ''}</p>`;
      case 'tip': return `<p class="tip">💡 ${md(b.x)}</p>`;
      case 'warn': return `<p class="warn">⚠ ${md(b.x)}</p>`;
      case 'table': return `<table>${b.head.some(Boolean) ? `<tr>${b.head.map(h => `<th>${md(h)}</th>`).join('')}</tr>` : ''}${b.rows.map(r => `<tr>${r.map(c => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</table>`;
      case 'tree': return `<p class="root">${md(b.root)}</p><ul>${b.kids.map(k => `<li><b>${md(k.k)}:</b> ${md(k.d)}</li>`).join('')}</ul>`;
      case 'pair': return `<table><tr><th>${md(b.a.k)}</th><th>${md(b.b.k)}</th></tr><tr><td>${md(b.a.x)}</td><td>${md(b.b.x)}</td></tr></table>`;
      case 'bullets': return `<ul>${b.items.map(t => `<li>${md(t)}</li>`).join('')}</ul>`;
      case 'poem': return `<table class="poem">${b.lines.map(l => `<tr><td>${md(l[0])}</td><td>${md(l[1])}</td></tr>`).join('')}</table>`;
    }
    return '';
  };
  let last = null, body = `<div class="cover"><h1>${esc(m.title)}</h1>${m.author ? `<p>${esc(m.author)}</p>` : ''}<p class="by">إعداد: ${esc(byName(m))}</p></div>`;
  m.raw.forEach(p => {
    if (p.lesson !== last) { last = p.lesson; body += `<h2>الدرس ${AR(p.lesson)}${p.section ? ': ' + esc(p.section) : ''}</h2>`; }
    body += `<h3>${esc(p.title)}</h3>${p.blocks.map(bk).join('')}${p.src ? `<p class="ref">المصدر: ${esc(p.src)}</p>` : ''}`;
  });
  const css = `body{direction:rtl;font-family:"Traditional Arabic","Simplified Arabic",serif;font-size:16pt;line-height:1.6}
  h1{font-size:30pt;color:#0f5e4a;text-align:center}h2{font-size:20pt;color:#fff;background:#0f5e4a;padding:3px 10px;page-break-before:always}
  h3{font-size:17pt;color:#7a1f1f;border-bottom:2px solid #b7892e}.cover{text-align:center;page-break-after:always;padding-top:150px}.by{font-size:18pt;margin-top:60px}
  table{border-collapse:collapse;width:100%;margin:6px 0}th{background:#0f5e4a;color:#fff}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:top}
  .v{background:#fbe3c5;text-align:center;font-weight:bold;font-size:17pt;padding:4px}.s{font-size:12pt;color:#6b4a2a;font-weight:normal}
  .dal{border:2px solid #7cb342;background:#f6fbef;padding:4px 8px}.tip{background:#fff8e1;border-right:5px solid #f9a825;padding:4px 8px}.warn{background:#fdecea;border-right:5px solid #e53935;padding:4px 8px}
  .tag{background:#0f5e4a;color:#fff;padding:0 6px;font-size:13pt}.root{font-weight:bold;color:#0f5e4a}.hl{background:#fff2a8}.ref{font-size:11pt;color:#888}
  .r{color:#c62828;font-weight:bold}.g{color:#2e7d32;font-weight:bold}.b{color:#1565c0;font-weight:bold}.o{color:#d9822b;font-weight:bold}.pu{color:#8e24aa;font-weight:bold}.t{color:#00897b;font-weight:bold}
  .poem td{border:0;text-align:center;font-weight:bold}`;
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(m.title)}</title><style>${css}</style></head><body dir="rtl" lang="ar">${body}</body></html>`;
}
