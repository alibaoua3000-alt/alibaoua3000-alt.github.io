'use strict';
/* ================= ورشة وورد والكتب =================
   المستند = HTML بسيط يُعدَّل مباشرة: h1 h2 h3 p ul ol table + فقرات مصنّفة (ayah/hadith/faida/tanbih/poem)
   والحواشي: <sup class="fn" data-fn="نص الحاشية"> */
LIBS.docx = 'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js';
LIBS.jszip = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';

let DOCS = [], WD = null; // WD: المستند المفتوح
const docMeta = d => ({ id: d.id, title: d.title, updated: d.updated, words: d.words || 0 });
async function loadDocs() { try { DOCS = (await DB.getBlob('docs_index')) || []; } catch (e) { DOCS = []; } }
async function saveDoc(d) {
  d.updated = Date.now(); d.words = countWords(d.html);
  await DB.putBlob('doc:' + d.id, d);
  DOCS = DOCS.filter(x => x.id !== d.id); DOCS.unshift(docMeta(d));
  await DB.putBlob('docs_index', DOCS);
}
async function delDoc(id) { await DB.delPrefix('doc:' + id); DOCS = DOCS.filter(x => x.id !== id); await DB.putBlob('docs_index', DOCS); }
const textOfHTML = h => { const d = new DOMParser().parseFromString(String(h || '').replace(/<\/(p|h1|h2|h3|li|tr|div)>/g, '$& '), 'text/html'); return d.body.textContent || ''; };
const countWords = h => (textOfHTML(h).match(/\S+/g) || []).length;

/* ---------- القراءة والتنظيف ---------- */
const OK_CLS = ['ayah', 'hadith', 'faida', 'tanbih', 'poem', 'center'];
const HEAD_RE = [
  [1, /^[\s«(]*(?:ال)?(?:كتاب|باب|مقدمة|تمهيد|خاتمة|الباب|الفصل الأول)(?=$|[\s:：»)])/],
  [2, /^[\s«(]*(?:ال)?(?:فصل|مبحث|درس)(?=$|[\s:：»)])/],
  [3, /^[\s«(]*(?:ال)?(?:مطلب|مسألة|فرع)(?=$|[\s:：»)])/]
];
const headLevel = t => { const s = noHarakat(t).trim(); if (!s || s.length > 80 || /[.؟!]$/.test(s)) return 0; const f = HEAD_RE.find(x => x[1].test(s)); return f ? f[0] : 0; };

// ينقّي أي HTML (من وورد أو اللصق أو الذكاء) إلى العناصر المعتمدة فقط
function sanitize(html) {
  const src = new DOMParser().parseFromString(String(html || ''), 'text/html').body;
  const notes = {};
  src.querySelectorAll('li[id^="footnote-"],li[id^="endnote-"]').forEach(li => {
    li.querySelectorAll('a[href^="#footnote-ref"],a[href^="#endnote-ref"]').forEach(a => a.remove());
    notes[li.id] = li.textContent.trim(); const ol = li.parentElement; li.remove(); if (!ol.children.length) ol.remove();
  });
  const inline = n => {
    if (n.nodeType === 3) return esc(n.nodeValue);
    if (n.nodeType !== 1) return '';
    const t = n.tagName;
    if (t === 'SUP') {
      const a = n.querySelector('a[href^="#footnote"],a[href^="#endnote"]');
      const note = n.dataset.fn != null ? n.dataset.fn : a ? notes[a.getAttribute('href').slice(1)] : null;
      if (note != null) return `<sup class="fn" data-fn="${esc(note)}" contenteditable="false">*</sup>`;
    }
    if (t === 'BR') return '<br>';
    if (t === 'IMG') { const s = n.getAttribute('src') || ''; return /^data:image\/(png|jpe?g|gif);base64,/.test(s) ? `<img src="${esc(s)}">` : ''; }
    if (/^(SCRIPT|STYLE|META|LINK|TITLE)$/.test(t)) return '';
    const inner = [...n.childNodes].map(inline).join('');
    if (t === 'B' || t === 'STRONG') return inner ? `<b>${inner}</b>` : '';
    if (t === 'I' || t === 'EM') return inner ? `<i>${inner}</i>` : '';
    if (t === 'U') return inner ? `<u>${inner}</u>` : '';
    if (/bold|[6-9]00/.test(n.style.fontWeight || '') && inner) return `<b>${inner}</b>`;
    return inner;
  };
  const out = [];
  const BLOCK = 'p,div,h1,h2,h3,h4,h5,h6,ul,ol,table,blockquote,section,article';
  const para = (tag, cls, h) => { if (h.replace(/<br>|&nbsp;|\s/g, '')) out.push(`<${tag}${cls ? ` class="${cls}"` : ''}>${h}</${tag}>`); };
  const walk = parent => {
    let loose = '';
    const flush = () => { para('p', '', loose); loose = ''; };
    parent.childNodes.forEach(n => {
      if (n.nodeType !== 1 || !n.matches(BLOCK)) { loose += inline(n); return; }
      flush();
      const t = n.tagName;
      const cls = OK_CLS.find(c => n.classList.contains(c)) || '';
      if (/^H[1-6]$/.test(t)) para('h' + Math.min(3, +t[1]), '', [...n.childNodes].map(inline).join(''));
      else if (t === 'UL' || t === 'OL') { const li = [...n.querySelectorAll('li')].map(l => [...l.childNodes].filter(c => !(c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName))).map(inline).join('')).filter(x => x.trim()); if (li.length) out.push(`<${t.toLowerCase()}>${li.map(x => `<li>${x}</li>`).join('')}</${t.toLowerCase()}>`); }
      else if (t === 'TABLE') { const rows = [...n.querySelectorAll('tr')].map(r => [...r.children].map(c => `<td${c.colSpan > 1 ? ` colspan="${c.colSpan}"` : ''}>${[...c.childNodes].map(inline).join(' ')}</td>`).join('')).filter(Boolean); if (rows.length) out.push(`<table><tbody>${rows.map(r => `<tr>${r}</tr>`).join('')}</tbody></table>`); }
      else if (n.querySelector(BLOCK)) walk(n);
      else para('p', cls, [...n.childNodes].map(inline).join(''));
    });
    flush();
  };
  walk(src);
  return out.join('');
}
const textToHTML = text => String(text || '').replace(/\r/g, '').split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => {
  const h = headLevel(l); return h ? `<h${h}>${esc(l)}</h${h}>` : `<p>${esc(l)}</p>`;
}).join('');
async function fileToHTML(f) {
  if (/\.docx$/i.test(f.name)) {
    await need('mammoth');
    const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() }, { styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='العنوان'] => h1:fresh"] });
    return sanitize(r.value);
  }
  if (/\.(html?|doc)$/i.test(f.name)) {
    const t = await f.text();
    if (!/<(html|body|p|div)[\s>]/i.test(t)) throw new AiError('ملف ‎.doc القديم لا يُقرأ هنا: افتحه في وورد واحفظه ‎.docx ثم أعد.');
    return sanitize(t);
  }
  return textToHTML(await f.text());
}

// عمليات على النص دون المساس بالوسوم
function mapText(html, fn) {
  const d = new DOMParser().parseFromString(html, 'text/html');
  const w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) n.nodeValue = fn(n.nodeValue);
  d.querySelectorAll('sup.fn').forEach(s => { s.dataset.fn = fn(s.dataset.fn || '').trim(); });
  return d.body.innerHTML;
}
const CLEANERS = {
  spaces: { label: 'المسافات الزائدة', fn: t => t.replace(/[ \t\u00a0]{2,}/g, ' ') },
  punct: { label: 'مسافات علامات الترقيم', fn: t => t.replace(/[ \u00a0]+([،؛:.؟!»)\]])/g, '$1').replace(/([«(\[])[ \u00a0]+/g, '$1').replace(/([،؛؟!])(?=[^\s»)\]"'.،؛؟!])/g, '$1 ') },
  arpunct: { label: 'الترقيم العربي (، ؛ ؟)', fn: t => t.replace(/([\u0600-\u06FF])\s*,/g, '$1،').replace(/([\u0600-\u06FF])\s*;/g, '$1؛').replace(/([\u0600-\u06FF])\s*\?/g, '$1؟') },
  waw: { label: 'الواو المنفصلة', fn: t => t.replace(/(^|[\s«(])و[ \u00a0]+(?=[\u0621-\u064A])/g, '$1و') },
  tatweel: { label: 'حذف التطويل (ـ)', fn: t => t.replace(/([\u0621-\u064A])ـ+(?=[\u0621-\u064A])/g, '$1') },
  salah: { label: 'توحيد «ﷺ»', fn: t => t.replace(/صل[َّى]*\s*الله[ُ]?\s*عليه\s*و[َ]?سل[َّ]?م[َ]?(?![\u0621-\u064A])/g, 'ﷺ') },
  nums: { label: 'أرقام عربية (١٢٣)', off: 1, fn: t => t.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) },
  harakat: { label: 'حذف التشكيل (عدا الآيات)', off: 1, fn: t => t.split(/(﴿[^﴾]*﴾)/).map((x, i) => i % 2 ? x : x.replace(/[\u064B-\u0652\u0670]/g, '')).join('') }
};
function autoHeadings(html) {
  const d = new DOMParser().parseFromString(html, 'text/html'); let n = 0;
  d.body.querySelectorAll(':scope>p:not([class])').forEach(p => { const h = headLevel(p.textContent); if (!h) return; const x = d.createElement('h' + h); x.innerHTML = p.innerHTML; p.replaceWith(x); n++; });
  return { html: d.body.innerHTML, n };
}
function splitByHeading(html, level) {
  const d = new DOMParser().parseFromString(html, 'text/html'); const parts = [];
  let cur = { title: 'المقدمة', html: '' };
  [...d.body.children].forEach(el => {
    const m = el.tagName.match(/^H([123])$/);
    if (m && +m[1] <= level) { if (cur.html) parts.push(cur); cur = { title: el.textContent.trim() || 'قسم', html: '' }; }
    cur.html += el.outerHTML;
  });
  if (cur.html) parts.push(cur);
  return parts;
}

/* ---------- صيغة نصية للذكاء الاصطناعي ---------- */
function htmlToMd(html) {
  const d = new DOMParser().parseFromString(html, 'text/html'); const notes = [], imgs = [];
  const inl = n => {
    if (n.nodeType === 3) return n.nodeValue;
    if (n.tagName === 'SUP' && n.classList.contains('fn')) { notes.push(n.dataset.fn || ''); return `[^${notes.length}]`; }
    if (n.tagName === 'BR') return ' ';
    if (n.tagName === 'IMG') { imgs.push(n.getAttribute('src')); return `[صورة ${imgs.length}]`; }
    const s = [...n.childNodes].map(inl).join('');
    return n.tagName === 'B' && s.trim() ? `**${s}**` : s;
  };
  const MARK = { ayah: '{آية} ', hadith: '{حديث} ', faida: '> ', tanbih: '! ', poem: '{شعر} ', center: '{وسط} ' };
  const out = [...d.body.children].map(el => {
    const t = el.tagName;
    if (/^H[123]$/.test(t)) return '#'.repeat(+t[1]) + ' ' + inl(el);
    if (t === 'UL') return [...el.children].map(li => '- ' + inl(li)).join('\n');
    if (t === 'OL') return [...el.children].map((li, i) => `${i + 1}. ${inl(li)}`).join('\n');
    if (t === 'TABLE') return [...el.querySelectorAll('tr')].map(r => '| ' + [...r.children].map(c => inl(c).replace(/\|/g, '/')).join(' | ') + ' |').join('\n');
    return (MARK[el.className] || '') + inl(el);
  });
  let md = out.join('\n\n');
  if (notes.length) md += '\n\n' + notes.map((n, i) => `[^${i + 1}]: ${n}`).join('\n');
  return { md, imgs };
}
function mdToHTML(md, imgs) {
  md = String(md || '').replace(/\r/g, '').trim();
  const fence = md.match(/```(?:\w+)?\n([\s\S]*?)```/g);
  if (fence) md = fence.map(b => b.replace(/^```\w*\n|```$/g, '')).join('\n\n');
  const notes = {};
  md = md.replace(/^\[\^(\d+)\]:\s*(.*)$/gm, (x, n, t) => { notes[n] = t.trim(); return ''; });
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[\^(\d+)\]/g, (x, n) => notes[n] != null ? `<sup class="fn" data-fn="${esc(notes[n])}" contenteditable="false">*</sup>` : '')
    .replace(/\[صورة (\d+)\]/g, (x, n) => imgs && imgs[n - 1] ? `<img src="${esc(imgs[n - 1])}">` : x);
  const out = []; let list = null, rows = null;
  const close = () => { if (list) { out.push(`<${list.t}>${list.i.join('')}</${list.t}>`); list = null; } if (rows) { out.push(`<table><tbody>${rows.join('')}</tbody></table>`); rows = null; } };
  for (const raw of md.split('\n')) {
    const l = raw.trim(); let m;
    if (!l) { close(); continue; }
    if (l.startsWith('|')) { if (list) close(); if (/^\|[\s:|-]+\|?$/.test(l)) continue; rows = rows || []; rows.push('<tr>' + l.replace(/^\||\|$/g, '').split('|').map(c => `<td>${inl(c.trim())}</td>`).join('') + '</tr>'); continue; }
    if ((m = l.match(/^(?:[-•*])\s+(.*)/)) || (m = l.match(/^(?:\d+[.)])\s+(.*)/))) { const t = /^\d/.test(l) ? 'ol' : 'ul'; if (rows || (list && list.t !== t)) close(); list = list || { t, i: [] }; list.i.push(`<li>${inl(m[1])}</li>`); continue; }
    close();
    if ((m = l.match(/^(#{1,6})\s*(.*)/))) { const h = Math.min(3, m[1].length); out.push(`<h${h}>${inl(m[2])}</h${h}>`); continue; }
    if ((m = l.match(/^\{(آية|حديث|شعر|وسط)\}\s*(.*)/))) { out.push(`<p class="${{ 'آية': 'ayah', 'حديث': 'hadith', 'شعر': 'poem', 'وسط': 'center' }[m[1]]}">${inl(m[2])}</p>`); continue; }
    if ((m = l.match(/^>\s*(.*)/))) { out.push(`<p class="faida">${inl(m[1])}</p>`); continue; }
    if ((m = l.match(/^!\s+(.*)/))) { out.push(`<p class="tanbih">${inl(m[1])}</p>`); continue; }
    out.push(`<p>${inl(l)}</p>`);
  }
  close();
  return out.join('');
}

/* ---------- إنشاء ملف وورد حقيقي (docx) ---------- */
const WFONTS = ['Traditional Arabic', 'Sakkal Majalla', 'Amiri', 'Simplified Arabic', 'Arabic Typesetting', 'Arial', 'Times New Roman'];
const WCOLORS = { green: ['أخضر', '0F5E4A', 'EAF4EF'], emerald: ['زيتوني', '4D6B1F', 'F1F5E6'], brown: ['بنّي', '6B3E12', 'F8F0E1'], navy: ['كحلي', '1A2A4F', 'ECEFF6'], red: ['عنّابي', '7A1F1F', 'FBECEB'], black: ['أسود للطباعة', '111111', 'EEEEEE'] };
const WPAGES = { A4: [11906, 16838], A5: [8391, 11906], B5: [9978, 14173], '17×24': [9638, 13606] };
const WMARG = { narrow: ['ضيّقة', 850], normal: ['عادية', 1417], wide: ['واسعة', 1800] };
const WPRESETS = {
  book: { n: '📗 كتاب', o: { font: 'Traditional Arabic', size: 16, line: 1, page: '17×24', margin: 'normal', toc: 'list', cover: 1, header: 1, pnum: 1, h1page: 1, indent: 1 } },
  research: { n: '🎓 بحث جامعي', o: { font: 'Traditional Arabic', size: 16, line: 1.15, page: 'A4', margin: 'normal', toc: 'list', cover: 1, header: 0, pnum: 1, h1page: 1, indent: 1 } },
  student: { n: '📒 مذكّرة طالب', o: { font: 'Sakkal Majalla', size: 16, line: 1.15, page: 'A4', margin: 'narrow', toc: 'list', cover: 1, header: 1, pnum: 1, h1page: 0, indent: 0 } },
  khutba: { n: '🎤 خطبة وإلقاء', o: { font: 'Traditional Arabic', size: 22, line: 1.15, page: 'A4', margin: 'narrow', toc: 0, cover: 0, header: 0, pnum: 1, h1page: 0, indent: 0 } }
};
const WDEF = Object.assign({ color: 'green', author: '' }, WPRESETS.book.o);

function imgInfo(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res(null); i.src = src; });
}
const b64Bytes = s => Uint8Array.from(atob(s.split(',')[1]), c => c.charCodeAt(0));

async function buildDocx(title, html, opt) {
  await need('docx');
  const D = window.docx, o = Object.assign({}, WDEF, opt);
  const [, color, soft] = WCOLORS[o.color] || WCOLORS.green;
  const [pw, ph] = WPAGES[o.page] || WPAGES.A4, marg = (WMARG[o.margin] || WMARG.normal)[1];
  const contentW = pw - marg * 2, sz = Math.round(o.size * 2);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const footnotes = {}; let fnN = 0;
  const sizes = new Map();
  for (const im of doc.body.querySelectorAll('img')) { const inf = await imgInfo(im.getAttribute('src')); if (inf) sizes.set(im, inf); }
  const run = (text, st) => new D.TextRun(Object.assign({ text, rightToLeft: true }, st));
  const inline = (node, st) => {
    const out = [];
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { if (n.nodeValue) out.push(run(n.nodeValue.replace(/[\n\r\t]+/g, ' '), st)); return; }
      const t = n.tagName;
      if (t === 'SUP' && n.classList.contains('fn')) {
        const id = ++fnN;
        footnotes[id] = { children: [new D.Paragraph({ bidirectional: true, style: 'FootnoteText', children: [run(' ' + (n.dataset.fn || ''))] })] };
        out.push(new D.FootnoteReferenceRun(id)); return;
      }
      if (t === 'BR') { out.push(new D.TextRun({ break: 1 })); return; }
      if (t === 'IMG') { const inf = sizes.get(n); if (!inf) return; const max = contentW / 15, w = Math.min(max, inf.w); out.push(new D.ImageRun({ data: b64Bytes(n.getAttribute('src')), transformation: { width: Math.round(w), height: Math.round(inf.h * w / inf.w) } })); return; }
      const s = Object.assign({}, st);
      if (t === 'B') s.bold = true; if (t === 'I') s.italics = true; if (t === 'U') s.underline = {};
      out.push(...inline(n, s));
    });
    return out;
  };
  const P = (props, children) => new D.Paragraph(Object.assign({ bidirectional: true }, props, { children }));
  const body = [], heads = [];
  const HL = [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3];
  let olN = 0, first = true;
  for (const el of doc.body.children) {
    const t = el.tagName;
    if (/^H[123]$/.test(t)) {
      const lv = +t[1]; heads.push([lv, el.textContent.trim()]);
      body.push(P({ heading: HL[lv - 1], pageBreakBefore: lv === 1 && !!o.h1page && !first }, inline(el, {})));
    } else if (t === 'UL' || t === 'OL') {
      const inst = ++olN;
      [...el.children].forEach(li => body.push(P({ numbering: { reference: t === 'OL' ? 'nums' : 'bul', level: 0, instance: inst } }, inline(li, {}))));
    } else if (t === 'TABLE') {
      const rows = [...el.querySelectorAll('tr')];
      const cols = Math.max(1, ...rows.map(r => [...r.children].reduce((s, c) => s + (c.colSpan || 1), 0)));
      const cw = Math.floor(contentW / cols);
      body.push(new D.Table({
        visuallyRightToLeft: true, width: { size: cw * cols, type: D.WidthType.DXA }, columnWidths: Array(cols).fill(cw),
        rows: rows.map((r, i) => new D.TableRow({ tableHeader: i === 0, children: [...r.children].map(c => new D.TableCell({
          columnSpan: c.colSpan > 1 ? c.colSpan : undefined, width: { size: cw * (c.colSpan || 1), type: D.WidthType.DXA },
          shading: i === 0 ? { fill: color, type: D.ShadingType.CLEAR, color: 'auto' } : undefined,
          margins: { top: 60, bottom: 60, left: 100, right: 100 },
          children: [P({ style: 'Cell' }, inline(c, i === 0 ? { bold: true, color: 'FFFFFF' } : {}))]
        })) }))
      }));
      body.push(P({ style: 'Cell' }, []));
    } else {
      const c = el.className;
      const style = { ayah: 'Ayah', hadith: 'Hadith', faida: 'Faida', tanbih: 'Tanbih', poem: 'Poem', center: 'Center' }[c] || 'Normal';
      let kids = inline(el, {});
      if (c === 'faida') kids = [run('فائدة: ', { bold: true, color })].concat(kids);
      if (c === 'tanbih') kids = [run('تنبيه: ', { bold: true, color: 'B42318' })].concat(kids);
      body.push(P({ style }, kids));
    }
    first = false;
  }
  const front = [];
  if (o.cover) {
    front.push(P({ style: 'Center', spacing: { before: Math.round(ph * 0.22) } }, [run(title, { bold: true, size: sz * 2.4, color })]));
    front.push(P({ style: 'Center', spacing: { before: 200 } }, [run('۞ ۞ ۞', { color: 'B7892E', size: sz * 1.4 })]));
    if (o.author) front.push(P({ style: 'Center', spacing: { before: Math.round(ph * 0.2) } }, [run('إعداد: ' + o.author, { bold: true, size: Math.round(sz * 1.25) })]));
    front.push(P({}, [new D.PageBreak()]));
  }
  if (o.toc && heads.length) {
    front.push(P({ style: 'Center' }, [run('فهرس المحتويات', { bold: true, size: Math.round(sz * 1.5), color })]));
    if (o.toc === 'list') heads.forEach(h => front.push(P({ indent: { start: (h[0] - 1) * 400 } }, [run(h[1], { bold: h[0] === 1 })])));
    else front.push(new D.TableOfContents('الفهرس', { hyperlink: true, headingStyleRange: '1-3' }));
    front.push(P({}, [new D.PageBreak()]));
  }
  const sizeAll = s => ({ font: o.font, size: s });
  const pst = (id, name, run_, para) => ({ id, name, basedOn: 'Normal', next: 'Normal', quickFormat: true, run: run_, paragraph: Object.assign({ alignment: D.AlignmentType.BOTH }, para) });
  const box = (fill, edge) => ({ shading: { fill, type: D.ShadingType.CLEAR, color: 'auto' }, border: { right: { style: D.BorderStyle.SINGLE, size: 24, color: edge, space: 8 } }, indent: { start: 240, end: 120 } });
  const hd = (id, name, mult, extra) => ({ id, name, basedOn: 'Normal', next: 'Normal', quickFormat: true, run: Object.assign({ bold: true, color }, sizeAll(Math.round(sz * mult))), paragraph: Object.assign({ keepNext: true, spacing: { before: 240, after: 160 } }, extra) });
  const document_ = new D.Document({
    creator: o.author || 'صانع المذكرات', title,
    features: { updateFields: o.toc === 1 || o.toc === true },
    footnotes,
    numbering: { config: [
      { reference: 'nums', levels: [{ level: 0, format: D.LevelFormat.DECIMAL, text: '%1.', alignment: D.AlignmentType.START, style: { paragraph: { indent: { start: 720, hanging: 360 } } } }] },
      { reference: 'bul', levels: [{ level: 0, format: D.LevelFormat.BULLET, text: '•', alignment: D.AlignmentType.START, style: { paragraph: { indent: { start: 720, hanging: 360 } } } }] }
    ] },
    styles: {
      default: { document: { run: sizeAll(sz), paragraph: { spacing: { line: Math.round(240 * o.line), after: 100 } } } },
      paragraphStyles: [
        { id: 'Normal', name: 'Normal', quickFormat: true, run: sizeAll(sz), paragraph: { alignment: D.AlignmentType.BOTH, indent: o.indent ? { firstLine: 397 } : undefined } },
        hd('Heading1', 'heading 1', 1.6, { alignment: D.AlignmentType.CENTER, outlineLevel: 0, border: { bottom: { style: D.BorderStyle.DOUBLE, size: 6, color: 'B7892E', space: 6 } } }),
        hd('Heading2', 'heading 2', 1.35, { outlineLevel: 1 }),
        hd('Heading3', 'heading 3', 1.15, { outlineLevel: 2 }),
        pst('Ayah', 'آية', Object.assign({ bold: true, color: '1B5E20' }, sizeAll(Math.round(sz * 1.1))), { alignment: D.AlignmentType.CENTER, indent: { firstLine: 0 } }),
        pst('Hadith', 'حديث', { color: '6B4A02', bold: true }, box('FFF7E3', 'C58B0C')),
        pst('Faida', 'فائدة', {}, box(soft, color)),
        pst('Tanbih', 'تنبيه', {}, box('FDECEC', 'C0392B')),
        pst('Poem', 'شعر', { bold: true }, { alignment: D.AlignmentType.CENTER, indent: { firstLine: 0 } }),
        pst('Center', 'وسط', {}, { alignment: D.AlignmentType.CENTER, indent: { firstLine: 0 } }),
        pst('Cell', 'خلية جدول', sizeAll(Math.round(sz * 0.88)), { alignment: D.AlignmentType.START, indent: { firstLine: 0 }, spacing: { after: 0 } }),
        pst('FootnoteText', 'footnote text', sizeAll(Math.round(sz * 0.75)), { indent: { firstLine: 0 }, spacing: { after: 0, line: 220 } })
      ]
    },
    sections: [{
      properties: { titlePage: !!o.cover, page: { size: { width: pw, height: ph }, margin: { top: marg, bottom: marg, left: marg, right: marg } } },
      headers: o.header ? { default: new D.Header({ children: [P({ style: 'Center', border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color, space: 4 } } }, [run(title, { color, size: Math.round(sz * 0.75) })])] }), first: new D.Header({ children: [P({}, [])] }) } : undefined,
      footers: o.pnum ? { default: new D.Footer({ children: [P({ style: 'Center' }, [new D.TextRun({ children: [D.PageNumber.CURRENT], rightToLeft: true })])] }), first: new D.Footer({ children: [P({}, [])] }) } : undefined,
      children: front.concat(body.length ? body : [P({}, [])])
    }]
  });
  return D.Packer.toBlob(document_);
}
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const safeName = s => S(s).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) || 'مستند';
async function zipBlob(files) {
  await need('jszip'); const z = new JSZip();
  files.forEach(f => z.file(f.name, f.blob));
  return z.generateAsync({ type: 'blob' });
}

/* ================= واجهة الورشة ================= */
const WD_CSS_CLS = [['p', '', 'فقرة'], ['h1', '', 'باب'], ['h2', '', 'فصل'], ['h3', '', 'مطلب'], ['p', 'ayah', 'آية'], ['p', 'hadith', 'حديث'], ['p', 'faida', 'فائدة'], ['p', 'tanbih', 'تنبيه'], ['p', 'poem', 'شعر'], ['p', 'center', 'وسط']];
function renderWordHome() {
  VIEW = { name: 'wordHome', id: null };
  $('#app').innerHTML = `<div class="top"><button class="icon-btn" data-act="home" aria-label="رجوع">→</button><div class="grow"><h1>📘 ورشة وورد والكتب</h1><div class="sub">تعديل · تنظيف · تنسيق · دمج وتقسيم · تلخيص</div></div></div>
  <div class="add-grid">
    <button class="add" data-act="wdOpen"><span class="ai">📂</span><span><b>افتح ملفًّا وعدّله</b><small>docx · txt</small></span></button>
    <button class="add" data-act="wdPaste"><span class="ai">✍️</span><span><b>الصق نصًّا</b><small>من أي مكان</small></span></button>
    <button class="add" data-act="wdMerge"><span class="ai">🧩</span><span><b>ادمج ملفات في كتاب</b><small>عدّة ملفات بفهرس واحد</small></span></button>
    <button class="add" data-act="wdNew"><span class="ai">📄</span><span><b>كتاب جديد</b><small>ابدأ من صفحة فارغة</small></span></button>
  </div>
  <input type="file" id="wdFile" class="hidden" accept=".docx,.txt,.md,.html,.htm,.doc">
  <input type="file" id="wdFiles" class="hidden" multiple accept=".docx,.txt,.md,.html,.htm,.doc">
  ${DOCS.length ? `<div class="section-h">ملفاتي <small>${AR(DOCS.length)}</small></div>` + DOCS.map(d => `<div class="bk" data-act="wdDoc" data-id="${d.id}"><div class="cv" style="background:#1d5fa8">📘</div><div class="mn"><div class="tt">${esc(d.title)}</div><div class="mt">${AR(d.words)} كلمة · ${new Date(d.updated).toLocaleDateString('ar-DZ')}</div></div></div>`).join('') : '<div class="card hint" style="text-align:center;margin-top:16px">لا توجد ملفات بعد.</div>'}`;
}
function renderEditor() {
  const d = WD; if (!d) return renderWordHome();
  VIEW = { name: 'word', id: null };
  $('#app').innerHTML = `<div class="top"><button class="icon-btn" data-act="wdBack" aria-label="رجوع">→</button><div class="grow"><input id="wdTitle" class="wd-title" value="${esc(d.title)}"><div class="sub" id="wdStat"></div></div></div>
  <div class="wd-actions">
    <button data-act="wdExport" class="gold"><span>⬇</span>تنسيق وتصدير</button>
    <button data-act="wdAI"><span>🤖</span>تلخيص وتحسين</button>
    <button data-act="wdClean"><span>🧹</span>تنظيف</button>
    <button data-act="wdFind"><span>🔎</span>بحث واستبدال</button>
    <button data-act="wdOutline"><span>🗂️</span>الفهرس</button>
    <button data-act="wdMore"><span>⋯</span>المزيد</button>
  </div>
  <div class="wd-bar">${WD_CSS_CLS.map((x, i) => `<button data-act="wdStyle" data-i="${i}">${x[2]}</button>`).join('')}<button data-act="wdBold"><b>غامق</b></button><button data-act="wdFoot">حاشية</button><button data-act="wdUndo">↶ تراجع</button></div>
  <div id="ed" class="wd-ed" contenteditable="true" dir="rtl" spellcheck="false">${d.html || '<p><br></p>'}</div>`;
  wdStat();
}
const edEl = () => $('#ed');
function wdStat() { const h = edEl(); if (!h || !WD) return; const n = countWords(h.innerHTML); $('#wdStat').textContent = `${AR(n)} كلمة · نحو ${AR(Math.max(1, Math.round(n / 250)))} صفحة · يُحفظ تلقائيًّا`; }
let wdT, UNDO = [];
function wdCollect() { if (WD && edEl()) { WD.html = edEl().innerHTML; if ($('#wdTitle')) WD.title = $('#wdTitle').value.trim() || 'بلا عنوان'; } }
async function wdSaveNow() { clearTimeout(wdT); if (!WD) return; wdCollect(); await saveDoc(WD); }
function wdDirty() { clearTimeout(wdT); wdT = setTimeout(() => { wdSaveNow(); wdStat(); }, 900); }
function wdPush() { wdCollect(); UNDO.push(WD.html); if (UNDO.length > 25) UNDO.shift(); }
async function wdSet(html, msg) { wdPush(); WD.html = html; if (edEl()) edEl().innerHTML = html; await saveDoc(WD); wdStat(); if (msg) toast(msg, 3000); }
async function wdCreate(title, html) {
  const d = { id: uid(), title: title || 'بلا عنوان', html, opt: Object.assign({}, WDEF, { author: ST.author }) };
  await saveDoc(d); WD = d; UNDO = []; closeSheet(); window.scrollTo(0, 0); renderEditor();
}
// الفقرة التي فيها المؤشّر
let lastRange = null;
document.addEventListener('selectionchange', () => { const s = getSelection(), e = edEl(); if (e && s.rangeCount && e.contains(s.anchorNode)) lastRange = s.getRangeAt(0).cloneRange(); });
function curBlocks() {
  const e = edEl(); if (!e || !lastRange || !e.contains(lastRange.startContainer)) return [];
  const top = n => { while (n && n.parentNode !== e) n = n.parentNode; return n; };
  let a = top(lastRange.startContainer); const z = top(lastRange.endContainer); const out = [];
  while (a) { out.push(a); if (a === z) break; a = a.nextSibling; }
  return out;
}
function wdStyle(i) {
  const [tag, cls] = WD_CSS_CLS[i]; const bl = curBlocks();
  if (!bl.length) { toast('ضع المؤشّر في الفقرة أولًا'); return; }
  wdPush();
  bl.forEach(b => {
    if (b.nodeType === 1 && /^(UL|OL|TABLE)$/.test(b.tagName)) return;
    const x = document.createElement(tag); if (cls) x.className = cls;
    if (b.nodeType === 1) x.innerHTML = b.innerHTML; else x.textContent = b.textContent;
    b.replaceWith(x);
    const r = document.createRange(); r.selectNodeContents(x); r.collapse(false); lastRange = r;
  });
  wdDirty();
}
function wdFoot() {
  const e = edEl(); if (!lastRange || !e.contains(lastRange.startContainer)) { toast('ضع المؤشّر بعد الكلمة التي تريد تحشيتها'); return; }
  const t = prompt('نص الحاشية'); if (!t || !t.trim()) return;
  wdPush();
  const s = document.createElement('sup'); s.className = 'fn'; s.dataset.fn = t.trim(); s.contentEditable = 'false'; s.textContent = '*';
  const r = lastRange.cloneRange(); r.collapse(false); r.insertNode(s); wdDirty();
}
document.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('#ed sup.fn'); if (!s) return;
  const t = prompt('نص الحاشية (امسحه لحذفها)', s.dataset.fn || ''); if (t === null) return;
  wdPush(); if (t.trim()) s.dataset.fn = t.trim(); else s.remove(); wdDirty();
});
document.addEventListener('input', e => { if (e.target.id === 'ed' || e.target.id === 'wdTitle') wdDirty(); });
document.addEventListener('paste', e => {
  const ed = e.target.closest && e.target.closest('#ed'); if (!ed) return;
  e.preventDefault();
  const h = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain');
  const clean = h ? sanitize(h) : /\n/.test(t) ? textToHTML(t) : esc(t);
  wdPush(); document.execCommand('insertHTML', false, clean); wdDirty();
});
document.addEventListener('change', async e => {
  const id = e.target.id; if (id !== 'wdFile' && id !== 'wdFiles') return;
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  if (id === 'wdFile') {
    runUI(true, 'يقرأ الملف…', files[0].name, 40);
    try { const h = await fileToHTML(files[0]); runUI(false); if (!h) { toast('الملف فارغ'); return; } await wdCreate(files[0].name.replace(/\.[a-z]+$/i, '').replace(/_+/g, ' '), h); }
    catch (er) { runUI(false); toast(er.message || 'تعذّرت قراءة الملف', 4500); }
    return;
  }
  MERGE = files.sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true })); mergeSheet();
});
let MERGE = [];
function mergeSheet() {
  openSheet(`<h3>🧩 دمج ${AR(MERGE.length)} ملفات</h3><p class="hint" style="margin-top:-6px">رتّبها بالسهمين، وكل ملف يصير بابًا.</p>
    <label class="fld"><span>عنوان الكتاب</span><input id="mgTitle" value="${esc($('#mgTitle') ? $('#mgTitle').value : 'الكتاب الجامع')}"></label>
    <div class="flist">${MERGE.map((f, i) => `<div class="fi"><span class="n" dir="auto">${AR(i + 1)}. ${esc(f.name)}</span><button class="btn sm" data-act="mgMove" data-i="${i}" data-v="-1">▲</button><button class="btn sm" data-act="mgMove" data-i="${i}" data-v="1">▼</button><button class="btn sm" data-act="mgDel" data-i="${i}">✕</button></div>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="mgHead" checked> أضف اسم كل ملف عنوانَ باب</label>
    <div class="sheet-actions"><button class="btn primary" data-act="mgGo">ادمج</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
}
async function mergeGo() {
  const title = $('#mgTitle').value.trim() || 'الكتاب الجامع', heads = $('#mgHead').checked; closeSheet();
  let out = '', bad = [];
  for (let i = 0; i < MERGE.length; i++) {
    runUI(true, 'يدمج الملفات…', MERGE[i].name, (i + 1) / MERGE.length * 100);
    try {
      let h = await fileToHTML(MERGE[i]); const name = MERGE[i].name.replace(/\.[a-z]+$/i, '').replace(/_+/g, ' ');
      if (heads) h = `<h1>${esc(name)}</h1>` + h.replace(/<(\/?)h2>/g, '<$1h3>').replace(/<(\/?)h1>/g, '<$1h2>');
      out += h;
    } catch (e) { bad.push(MERGE[i].name); }
  }
  runUI(false);
  if (!out) { toast('لم أستطع قراءة أي ملف'); return; }
  await wdCreate(title, out);
  if (bad.length) alert('لم تُقرأ هذه الملفات ولم تدخل في الكتاب:\n' + bad.join('\n'));
}
function cleanSheet() {
  openSheet(`<h3>🧹 تنظيف النص</h3><p class="hint" style="margin-top:-6px">يعمل في جهازك فورًا دون ذكاء اصطناعي، ويمكنك التراجع. والتنسيق والحواشي باقية.</p>
    ${Object.entries(CLEANERS).map(([k, c]) => `<label class="chk"><input type="checkbox" class="clk" value="${k}" ${c.off ? '' : 'checked'}> ${c.label}</label>`).join('')}
    <label class="chk"><input type="checkbox" id="clHead" checked> اكتشاف العناوين (باب، فصل، مطلب، مسألة…)</label>
    <div class="sheet-actions"><button class="btn primary" data-act="cleanGo">نظّف</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
}
async function cleanGo() {
  const keys = $$('.clk').filter(x => x.checked).map(x => x.value), hd = $('#clHead').checked; closeSheet(); wdCollect();
  let h = WD.html; keys.forEach(k => { h = mapText(h, CLEANERS[k].fn); });
  let n = 0; if (hd) { const r = autoHeadings(h); h = r.html; n = r.n; }
  await wdSet(h, `تمّ التنظيف ✓${n ? ` · ${AR(n)} عنوانًا` : ''}`);
}
function findSheet() {
  openSheet(`<h3>🔎 بحث واستبدال</h3>
    <label class="fld"><span>ابحث عن</span><input id="fdQ"></label><label class="fld"><span>استبدل به</span><input id="fdR"></label>
    <label class="chk"><input type="checkbox" id="fdH" checked> تجاهل التشكيل والهمزات</label>
    <div class="hint" id="fdN"></div>
    <div class="sheet-actions"><button class="btn" data-act="findCount">عُدّ</button><button class="btn primary" data-act="findRep">استبدل الكل</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`);
}
function findRe(q, loose) {
  const e = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!loose) return new RegExp(e(q), 'g');
  const H = '[\\u064B-\\u065F\\u0670ـ]*';
  return new RegExp([...noHarakat(q)].map(c => (/[اأإآ]/.test(c) ? '[اأإآ]' : e(c)) + H).join(''), 'g');
}
async function findDo(replace) {
  const q = $('#fdQ').value; if (!noHarakat(q).trim()) { toast('اكتب كلمة'); return; }
  const re = findRe(q, $('#fdH').checked), r = $('#fdR').value; let n = 0; wdCollect();
  const h = mapText(WD.html, t => t.replace(re, x => { n++; return replace ? r : x; }));
  if (!replace) { $('#fdN').textContent = `ورد ${AR(n)} مرة`; return; }
  closeSheet(); await wdSet(h, `استُبدل ${AR(n)} موضعًا ✓`);
}
function outlineSheet() {
  const hs = [...edEl().querySelectorAll(':scope>h1,:scope>h2,:scope>h3')];
  openSheet(`<h3>🗂️ فهرس الملف</h3>${hs.length ? `<div class="flist">${hs.map((h, i) => `<button class="fi" data-act="olGo" data-i="${i}" style="padding-inline-start:${(+h.tagName[1] - 1) * 22 + 12}px"><span class="n">${esc(h.textContent)}</span></button>`).join('')}</div>` : '<p class="hint">لا عناوين بعد. حدّد الفقرة ثم اضغط «باب» أو «فصل»، أو استعمل «تنظيف» لاكتشافها.</p>'}
    <button class="btn block" data-act="closeSheet">إغلاق</button>`);
}
function wdMore() {
  openSheet(`<h3>⋯ المزيد</h3>
    <button class="menu-item" data-act="wdHeads">🪄 اكتشف العناوين تلقائيًّا</button>
    <button class="menu-item" data-act="wdSplit">✂️ قسّم الملف إلى ملفات (بحسب العناوين)</button>
    <button class="menu-item" data-act="wdToMemo">🎨 اصنع منه مذكّرة ملوّنة</button>
    <button class="menu-item" data-act="wdCopy">📋 انسخ النص كلّه</button>
    <button class="menu-item" data-act="wdDup">🗐 انسخ الملف (نسخة احتياطية)</button>
    <button class="menu-item danger" data-act="wdDel">🗑 حذف الملف</button>`);
}
function splitSheet() {
  wdCollect();
  openSheet(`<h3>✂️ تقسيم الملف</h3><p class="hint" style="margin-top:-6px">كل قسم يصير ملف وورد مستقلًّا، وتنزل كلها في ملف مضغوط واحد.</p>
    ${[1, 2, 3].map(l => { const n = splitByHeading(WD.html, l).length; return `<button class="menu-item" data-act="splitGo" data-v="${l}" ${n < 2 ? 'disabled' : ''}>عند ${['الأبواب', 'الأبواب والفصول', 'كل العناوين'][l - 1]} — ${AR(n)} ملفات</button>`; }).join('')}
    <button class="btn block" data-act="closeSheet">إغلاق</button>`);
}
async function splitGo(level) {
  closeSheet(); wdCollect(); const parts = splitByHeading(WD.html, level); let blob = null;
  await task('يقسّم الملف…', async (sig, say) => {
    const files = [];
    for (let i = 0; i < parts.length; i++) {
      say(parts[i].title, (i + 1) / parts.length * 100);
      files.push({ name: `${String(i + 1).padStart(2, '0')} ${safeName(parts[i].title)}.docx`, blob: await buildDocx(parts[i].title, parts[i].html, Object.assign({}, WD.opt, { cover: 0, toc: 0, h1page: 0 })) });
    }
    blob = await zipBlob(files);
  });
  if (blob) fileReady(blob, safeName(WD.title) + '.zip');
}
function exportDocSheet() {
  wdCollect(); const o = Object.assign({}, WDEF, { author: ST.author }, WD.opt);
  const sel = (id, list, val) => `<select id="${id}">${list.map(([v, n]) => `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const chk = (id, label, v) => `<label class="chk"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${label}</label>`;
  openSheet(`<h3>⬇ تنسيق وتصدير</h3>
    <div class="lab">قالب جاهز</div><div class="chips">${Object.entries(WPRESETS).map(([k, p]) => `<button data-act="wdPreset" data-v="${k}">${p.n}</button>`).join('')}</div>
    <div class="two"><label class="fld"><span>الخط</span>${sel('xFont', WFONTS.map(f => [f, f]), o.font)}</label><label class="fld"><span>حجم الخط</span>${sel('xSize', [12, 14, 16, 18, 20, 22, 24].map(n => [n, AR(n)]), o.size)}</label></div>
    <div class="two"><label class="fld"><span>مقاس الصفحة</span>${sel('xPage', Object.keys(WPAGES).map(k => [k, k]), o.page)}</label><label class="fld"><span>الهوامش</span>${sel('xMargin', Object.entries(WMARG).map(([k, v]) => [k, v[0]]), o.margin)}</label></div>
    <div class="two"><label class="fld"><span>تباعد الأسطر</span>${sel('xLine', [[1, 'مفرد'], [1.15, '١٫١٥'], [1.5, 'سطر ونصف']], o.line)}</label><label class="fld"><span>اللون</span>${sel('xColor', Object.entries(WCOLORS).map(([k, v]) => [k, v[0]]), o.color)}</label></div>
    <label class="fld"><span>الفهرس</span>${sel('xToc', [[1, 'فهرس وورد بأرقام الصفحات'], ['list', 'قائمة العناوين فقط'], [0, 'بلا فهرس']], o.toc)}</label>
    <label class="fld"><span>الاسم في «إعداد:»</span><input id="xAuthor" value="${esc(o.author)}"></label>
    ${chk('xCover', 'صفحة غلاف', o.cover)}${chk('xHeader', 'رأس الصفحة بعنوان الكتاب', o.header)}${chk('xPnum', 'ترقيم الصفحات', o.pnum)}${chk('xH1', 'كل باب في صفحة جديدة', o.h1page)}${chk('xInd', 'مسافة في أول الفقرة', o.indent)}
    <p class="hint">إن سألك وورد عند الفتح عن تحديث الحقول فاضغط «نعم» ليمتلئ الفهرس. وفي الآيفون اختر «قائمة العناوين».</p>
    <div class="sheet-actions"><button class="btn primary" data-act="wdDocx">ملف وورد</button><button class="btn" data-act="wdPrint">طباعة / PDF</button></div>`);
}
function readOpt() {
  const toc = $('#xToc').value;
  return { font: $('#xFont').value, size: +$('#xSize').value, page: $('#xPage').value, margin: $('#xMargin').value, line: +$('#xLine').value, color: $('#xColor').value, toc: toc === 'list' ? 'list' : +toc, author: $('#xAuthor').value.trim(), cover: +$('#xCover').checked, header: +$('#xHeader').checked, pnum: +$('#xPnum').checked, h1page: +$('#xH1').checked, indent: +$('#xInd').checked };
}
async function exportDocx() {
  WD.opt = readOpt(); closeSheet(); await wdSaveNow(); let blob = null;
  await task('يصنع ملف وورد…', async (s, say) => { say('ينسّق الصفحات…', 50); blob = await buildDocx(WD.title, WD.html, WD.opt); });
  if (blob) fileReady(new Blob([blob], { type: DOCX_MIME }), safeName(WD.title) + '.docx');
}
function printDoc() {
  const o = readOpt(); WD.opt = o; closeSheet(); wdSaveNow();
  const d = new DOMParser().parseFromString(WD.html, 'text/html'); const notes = [];
  d.querySelectorAll('sup.fn').forEach(s => { notes.push(s.dataset.fn); s.textContent = `(${AR(notes.length)})`; });
  const [, color] = WCOLORS[o.color] || WCOLORS.green, marg = Math.round((WMARG[o.margin] || WMARG.normal)[1] / 56.7);
  const size = { A4: 'A4', A5: 'A5', B5: '176mm 250mm', '17×24': '170mm 240mm' }[o.page];
  const root = $('#printRoot');
  root.innerHTML = `<style>@page{size:${size};margin:${marg}mm}#printRoot .wd-pr{font-family:'${o.font}',Amiri,serif;font-size:${o.size}pt;line-height:${1.6 * o.line};direction:rtl;--c:${color}}</style><div class="wd-pr wd-ed">${o.cover ? `<div class="cv1"><h1>${esc(WD.title)}</h1>${o.author ? `<p>إعداد: ${esc(o.author)}</p>` : ''}</div>` : ''}${d.body.innerHTML}${notes.length ? `<hr><ol class="fns">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ol>` : ''}</div>`;
  const done = () => { root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 400);
}

/* ---------- أدوات الذكاء الاصطناعي على الملف ---------- */
const VOICE = 'اكتب بلساني أنا المُعِدّ بصيغة المتكلّم، ولا تكتب «قال الشيخ» ولا «ذكر المؤلّف»، وأبقِ أقوال العلماء منسوبةً إليهم. واشكُل النصّ شكلًا تامًّا ولا سيّما أواخر الكلمات.';
const WAI = {
  proof: { g: 'edit', n: '✅ تدقيق إملائي ونحوي', p: 'صحّح الأخطاء الإملائية والنحوية وعلامات الترقيم فقط. لا تغيّر الأسلوب ولا تحذف ولا تزد.' },
  tash: { g: 'edit', n: '✨ تشكيل تامّ', p: 'اشكُل النصّ كلّه شكلًا تامًّا صحيحًا ولا سيّما أواخر الكلمات بحسب الإعراب، والآيات بضبط المصحف. لا تغيّر أي كلمة.' },
  book: { g: 'edit', n: '📖 حوّل الكلام الشفهي إلى لغة كتاب', p: 'هذا تفريغ كلام شفهي: حوّله إلى فصحى مكتوبة محكمة، احذف التكرار والحشو دون حذف أي معنى أو دليل.', free: 1 },
  org: { g: 'edit', n: '🗂️ رتّب وأضف العناوين', p: 'قسّم النصّ وأضف عناوين مناسبة (# للباب، ## للفصل، ### للمطلب)، وميّز الآيات والأحاديث والفوائد بعلاماتها. لا تغيّر كلام النصّ ولا تحذف منه.' },
  sShort: { g: 'sum', n: '📌 ملخّص مختصر', p: 'لخّصه تلخيصًا مركّزًا في نحو عُشر حجمه: رؤوس المسائل وأهمّ الأدلّة.' },
  sFull: { g: 'sum', n: '📚 ملخّص شامل', p: 'لخّصه تلخيصًا شاملًا مرتّبًا في نحو ثلث حجمه، لا يفوت مسألةً ولا قولًا ولا دليلًا مهمًّا.' },
  sQA: { g: 'sum', n: '❓ سؤال وجواب', p: 'حوّل مسائله كلّها إلى أسئلة وأجوبة: كل سؤال عنوان ### وتحته جوابه.' },
  sTbl: { g: 'sum', n: '📊 جداول ومقارنات', p: 'لخّصه في جداول (| عمود | عمود |): التعريفات، والأقوال وأدلّتها، والشروط والأركان.' },
  sDiv: { g: 'sum', n: '🌿 التقاسيم', p: 'استخرج كل التقسيمات (الأقسام، الشروط، الأركان، الفرائض، السنن…)، كلٌّ تحت عنوان وبقائمة مرقّمة.' },
  sFaw: { g: 'sum', n: '💎 الفوائد والقواعد', p: 'استخرج الفوائد والقواعد والضوابط والتنبيهات، كل واحدة في سطر يبدأ بـ «> » أو «! ».' },
  sKh: { g: 'sum', n: '🎤 خطبة أو درس منه', p: 'أعدّ منه خطبةً أو درسًا للإلقاء: مقدّمة، ثم عناصر بأدلّتها، ثم خاتمة عملية. استعمل الأدلّة الواردة في النصّ فقط.' }
};
const MD_RULES = `صيغة الكتابة (التزمها بدقة): العناوين # و## و###، القوائم - أو 1.، الجداول | … |، الآية سطر يبدأ بـ {آية}، الحديث {حديث}، بيت الشعر {شعر}، الفائدة > ، التنبيه ! ، الغامق **…**. والحواشي [^1] في موضعها ونصّها في آخر الرد [^1]: …`;
function aiSheet() {
  openSheet(`<h3>🤖 تلخيص وتحسين</h3>
    <div class="set-row" style="margin-top:4px"><div class="seg"><button class="${ST.via === 'app' ? 'on' : ''}" data-act="wdVia" data-v="app">📋 نسخ ولصق</button><button class="${ST.via === 'key' ? 'on' : ''}" data-act="wdVia" data-v="key">⚡ تلقائي بمفتاح Gemini</button></div></div>
    ${ST.via === 'app' ? `<div class="aipick"><span>يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${AI().n} ▾</button></div>` : ''}
    <div class="lab">ملخّصات (في ملف جديد)</div><div class="chips">${Object.entries(WAI).filter(x => x[1].g === 'sum').map(([k, v]) => `<button data-act="wdRun" data-v="${k}">${v.n}</button>`).join('')}</div>
    <div class="lab" style="margin-top:12px">تعديل هذا الملف</div><div class="chips">${Object.entries(WAI).filter(x => x[1].g === 'edit').map(([k, v]) => `<button data-act="wdRun" data-v="${k}">${v.n}</button>`).join('')}</div>
    <label class="fld"><span>أو اكتب طلبك (يعدّل هذا الملف)</span><textarea id="wdAsk" rows="2" placeholder="مثل: أضف عنوانًا جانبيًّا لكل مسألة"></textarea></label>
    <div class="sheet-actions"><button class="btn primary" data-act="wdRun" data-v="custom">نفّذ طلبي</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`);
}
// يقسّم الملف على حدود الفقرات
function htmlChunks(html, max) {
  const d = new DOMParser().parseFromString(html, 'text/html'); const out = []; let cur = '', n = 0;
  [...d.body.children].forEach(el => { const l = el.textContent.length; if (cur && n + l > max) { out.push(cur); cur = ''; n = 0; } cur += el.outerHTML; n += l; });
  if (cur) out.push(cur);
  return out;
}
function wdPrompt(kind, ask, md, i, n, app) {
  const t = WAI[kind];
  const part = n > 1 ? `هذا الجزء ${i + 1} من ${n} من الملف؛ اعمل عليه وحده دون مقدّمة ولا خاتمة للكتاب.` : '';
  const what = t ? t.p : ask;
  const rules = kind === 'proof' || kind === 'tash' || kind === 'org' ? '' : t && t.g === 'sum' ? VOICE : '';
  return `أنت محرّر كتب علمية شرعية بالعربية. ${part}
المطلوب: ${what}
${rules}
الأمانة: لا تخترع حديثًا ولا أثرًا ولا قولًا ولا مرجعًا ولا رقم صفحة ليس في النصّ.
${MD_RULES}
أعِد النصّ الناتج وحده${app ? ' داخل صندوق كود واحد' : ''}، بلا تعليق.

<<<
${md}
>>>`;
}
// يحمي من الاختصار في عمليات التعديل
function wdCheck(kind, srcHtml, outHtml) {
  const t = WAI[kind]; if (!t || t.g !== 'edit' || t.free) return;
  const len = h => noHarakat(textOfHTML(h)).replace(/\s+/g, '').length;
  if (len(outHtml) < len(srcHtml) * 0.85) throw new AiError('رجع النصّ ناقصًا (اختُصر). لم أغيّر ملفك؛ أعد المحاولة.', 'short');
  const fn = h => (h.match(/<sup class="fn"/g) || []).length;
  if (fn(outHtml) < fn(srcHtml)) throw new AiError('ضاعت بعض الحواشي في الرد. لم أغيّر ملفك؛ أعد المحاولة.', 'short');
}
async function wdRun(kind) {
  const ask = $('#wdAsk') ? $('#wdAsk').value.trim() : '';
  if (kind === 'custom' && !ask) { toast('اكتب طلبك'); return; }
  closeSheet(); await wdSaveNow();
  if (!countWords(WD.html)) { toast('الملف فارغ'); return; }
  const doc = WD, t = WAI[kind], isSum = t && t.g === 'sum';
  const chunks = htmlChunks(doc.html, ST.via === 'key' ? 12000 : 9000), done = [];
  const finish = async () => {
    const h = done.join('');
    if (isSum) { await wdCreate(`${t.n.replace(/^\S+\s/, '')}: ${doc.title}`, h); toast('حُفظ الملخّص في ملف جديد ✓', 3500); }
    else { WD = doc; await wdSet(h, 'تمّ التعديل ✓ (زر «تراجع» يعيد الأصل)'); renderEditor(); }
  };
  const take = (i, txt, imgs) => { const h = mdToHTML(txt, imgs); if (!h) throw new AiError('الرد فارغ.'); wdCheck(kind, chunks[i], h); done[i] = h; };
  if (ST.via === 'key') {
    let ok = false;
    await task('يعمل Gemini على الملف…', async (signal, say) => {
      for (let i = 0; i < chunks.length; i++) {
        say(`الجزء ${AR(i + 1)} من ${AR(chunks.length)}`, i / chunks.length * 100);
        const { md, imgs } = htmlToMd(chunks[i]);
        take(i, await askGemini([], wdPrompt(kind, ask, md, i, chunks.length, false), { json: false, temp: 0.2 }, signal, say), imgs);
      }
      ok = true;
    });
    if (ok) await finish();
    return;
  }
  const step = i => {
    const { md, imgs } = htmlToMd(chunks[i]);
    appSheet({
      kind: 'text', code: true, title: t ? t.n : 'طلبي', sub: chunks.length > 1 ? `الجزء ${AR(i + 1)} من ${AR(chunks.length)}` : '',
      prompt: wdPrompt(kind, ask, md, i, chunks.length, true),
      apply: async txt => {
        take(i, txt, imgs);
        if (i + 1 < chunks.length) setTimeout(() => step(i + 1), 300); else await finish();
      }
    });
  };
  step(0);
}

Object.assign(ACT, {
  wordHome: async () => { if (VIEW.name === 'word') await wdSaveNow(); WD = null; window.scrollTo(0, 0); renderWordHome(); },
  wdBack: () => ACT.wordHome(),
  wdOpen: () => $('#wdFile').click(),
  wdMerge: () => $('#wdFiles').click(),
  wdNew: () => wdCreate('كتاب جديد', '<h1>الباب الأول</h1><p>اكتب هنا…</p>'),
  wdPaste: () => openSheet(`<h3>✍️ الصق نصًّا</h3><label class="fld"><span>العنوان</span><input id="pTitle"></label><label class="fld"><textarea id="pText" rows="9" placeholder="الصق هنا…"></textarea></label><div class="sheet-actions"><button class="btn primary" data-act="wdPasteGo">افتحه</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`),
  wdPasteGo: () => { const t = $('#pText').value; if (!t.trim()) { toast('الصق النص أولًا'); return; } wdCreate($('#pTitle').value.trim() || t.trim().split('\n')[0].slice(0, 40), textToHTML(t)); },
  wdDoc: async el => { const d = await DB.getBlob('doc:' + el.dataset.id); if (!d) { toast('لم أجد الملف'); return; } WD = d; UNDO = []; window.scrollTo(0, 0); renderEditor(); },
  mgMove: el => { const i = +el.dataset.i, j = i + +el.dataset.v; if (j < 0 || j >= MERGE.length) return; [MERGE[i], MERGE[j]] = [MERGE[j], MERGE[i]]; mergeSheet(); },
  mgDel: el => { MERGE.splice(+el.dataset.i, 1); if (MERGE.length) mergeSheet(); else closeSheet(); },
  mgGo: mergeGo,
  wdStyle: el => wdStyle(+el.dataset.i),
  wdBold: () => { const e = edEl(); if (!lastRange) { toast('حدّد الكلام أولًا'); return; } wdPush(); e.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(lastRange); document.execCommand('bold'); wdDirty(); },
  wdFoot,
  wdUndo: async () => { if (!UNDO.length) { toast('لا شيء للتراجع عنه'); return; } WD.html = UNDO.pop(); edEl().innerHTML = WD.html; await saveDoc(WD); wdStat(); },
  wdClean: cleanSheet, cleanGo,
  wdFind: findSheet, findCount: () => findDo(false), findRep: () => findDo(true),
  wdOutline: outlineSheet,
  olGo: el => { const h = edEl().querySelectorAll(':scope>h1,:scope>h2,:scope>h3')[+el.dataset.i]; closeSheet(); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  wdMore,
  wdHeads: async () => { closeSheet(); wdCollect(); const r = autoHeadings(WD.html); await wdSet(r.html, r.n ? `صار ${AR(r.n)} سطرًا عناوين ✓` : 'لم أجد عناوين جديدة'); },
  wdSplit: splitSheet, splitGo: el => splitGo(+el.dataset.v),
  wdToMemo: async () => {
    closeSheet(); await wdSaveNow();
    const m = newMemo('text', { title: WD.title, author: '', short: '', density: 'mid' });
    try { await saveText(m, htmlToMd(WD.html).md, ''); await finishMemo(m); } catch (e) { toast(e.message, 4000); }
  },
  wdCopy: () => { closeSheet(); copyText(edEl().innerText, 'نُسخ النص ✓'); },
  wdDup: async () => { closeSheet(); await wdSaveNow(); await saveDoc(Object.assign(clone(WD), { id: uid(), title: WD.title + ' (نسخة)' })); toast('حُفظت نسخة في «ملفاتي» ✓'); },
  wdDel: async () => { if (!confirm('حذف «' + WD.title + '» نهائيًّا؟')) return; clearTimeout(wdT); await delDoc(WD.id); WD = null; closeSheet(); renderWordHome(); },
  wdExport: exportDocSheet,
  wdPreset: el => { const p = WPRESETS[el.dataset.v].o; WD.opt = Object.assign(readOpt(), p); exportDocSheet(); toast('طُبّق القالب ✓'); },
  wdDocx: exportDocx, wdPrint: printDoc,
  wdAI: aiSheet,
  wdVia: el => { ST.via = el.dataset.v; saveST(); aiSheet(); },
  wdRun: el => wdRun(el.dataset.v)
});
