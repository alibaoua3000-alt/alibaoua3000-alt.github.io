'use strict';
/* ================= أدوات PDF (كلها في الجهاز دون إنترنت للملف) ================= */
let PF = [];
const PDF_TOOLS = {
  merge: { n: '🧩 دمج ملفات PDF', d: 'عدّة ملفات في ملف واحد', multi: 1 },
  pick: { n: '📑 استخراج صفحات', d: 'مثل: ١-٥، ٨، ١٢-٢٠', field: 'الصفحات المطلوبة' },
  del: { n: '🗑 حذف صفحات', d: 'احذف الزائد من الكتاب', field: 'الصفحات المحذوفة' },
  split: { n: '✂️ تقسيم الكتاب', d: 'أجزاء متساوية في ملف مضغوط', field: 'كم صفحة في كل جزء؟' },
  rot: { n: '🔄 تدوير الصفحات', d: 'للكتب المصوّرة المقلوبة', field: 'الصفحات (اتركها فارغة للكل)' },
  num: { n: '🔢 ترقيم الصفحات', d: 'رقم أسفل كل صفحة', field: 'ابدأ الترقيم من (اتركه فارغًا لـ ١)' },
  stamp: { n: '🖋️ وضع اسمي على الصفحات', d: 'أسفل كل صفحة', field: 'النص' }
};
function renderPdfHome() {
  VIEW = { name: 'pdf', id: null };
  $('#app').innerHTML = `<div class="top"><button class="icon-btn" data-act="home" aria-label="رجوع">→</button><div class="grow"><h1>📕 أدوات الكتب PDF</h1><div class="sub">ملفك لا يُرسل إلى أي مكان</div></div></div>
  ${Object.entries(PDF_TOOLS).map(([k, t]) => `<div class="bk" data-act="pdfTool" data-v="${k}"><div class="mn"><div class="tt">${t.n}</div><div class="mt">${t.d}</div></div></div>`).join('')}`;
}
function pdfSheet(k) {
  const t = PDF_TOOLS[k];
  openSheet(`<h3>${t.n}</h3><label class="fld"><span>${t.multi ? 'اختر الملفات (تُرتَّب بأسمائها)' : 'اختر ملف PDF'}</span><input id="pdfIn" type="file" accept="application/pdf,.pdf" ${t.multi ? 'multiple' : ''}></label>
    ${t.field ? `<label class="fld"><span>${t.field}</span><input id="pdfArg" value="${k === 'stamp' ? esc('إعداد: ' + ST.author) : ''}"></label>` : ''}
    <div class="sheet-actions"><button class="btn primary" data-act="pdfGo" data-v="${k}">نفّذ</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
}
const westNum = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function pageList(s, n) {
  const out = [];
  for (const part of westNum(s).split(/[,،;؛\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:[-–](\d+))?$/); if (!m) throw new AiError('لم أفهم «' + part + '». اكتب مثل: 1-5، 8');
    let a = +m[1], z = +(m[2] || m[1]); if (a > z) [a, z] = [z, a];
    if (a < 1 || z > n) throw new AiError(`في الملف ${n} صفحة فقط.`);
    for (let i = a; i <= z; i++) if (!out.includes(i - 1)) out.push(i - 1);
  }
  return out;
}
async function textPng(text) {
  await loadFonts();
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = 'bold 40px Amiri,serif';
  x.font = F; c.width = Math.ceil(x.measureText(text).width) + 20; c.height = 70;
  x.font = F; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#444'; x.fillText(text, c.width / 2, 36);
  const b = await canvasBlob(c, 'image/png'); return { bytes: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height };
}
async function pdfRun(k, files, arg) {
  await need('pdflib');
  const P = PDFLib, load = async f => P.PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: false });
  const base = safeName(files[0].name.replace(/\.pdf$/i, ''));
  const pdfBlob = async d => new Blob([await d.save()], { type: 'application/pdf' });
  const take = async (src, idx) => { const d = await P.PDFDocument.create(); (await d.copyPages(src, idx)).forEach(p => d.addPage(p)); return d; };
  if (k === 'merge') {
    const out = await P.PDFDocument.create();
    for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name, 'ar', { numeric: true }))) { const s = await load(f); (await out.copyPages(s, s.getPageIndices())).forEach(p => out.addPage(p)); }
    return { blob: await pdfBlob(out), name: base + ' - مدموج.pdf' };
  }
  const src = await load(files[0]), n = src.getPageCount();
  if (k === 'pick' || k === 'del') {
    const list = pageList(arg, n); if (!list.length) throw new AiError('اكتب أرقام الصفحات.');
    const idx = k === 'pick' ? list : src.getPageIndices().filter(i => !list.includes(i));
    if (!idx.length) throw new AiError('لا يبقى في الملف شيء.');
    return { blob: await pdfBlob(await take(src, idx)), name: base + (k === 'pick' ? ' - صفحات مختارة' : ' - بعد الحذف') + '.pdf' };
  }
  if (k === 'split') {
    const size = parseInt(westNum(arg), 10); if (!(size > 0)) throw new AiError('اكتب عدد الصفحات في كل جزء.');
    const parts = [];
    for (let a = 0, i = 1; a < n; a += size, i++) parts.push({ name: `${base} - جزء ${String(i).padStart(2, '0')}.pdf`, blob: await pdfBlob(await take(src, Array.from({ length: Math.min(size, n - a) }, (_, j) => a + j))) });
    return { blob: await zipBlob(parts), name: base + ' - أجزاء.zip' };
  }
  const pages = src.getPages();
  if (k === 'rot') {
    const list = S(arg) ? pageList(arg, n) : src.getPageIndices();
    list.forEach(i => pages[i].setRotation(P.degrees((pages[i].getRotation().angle + 90) % 360)));
    return { blob: await pdfBlob(src), name: base + ' - مُدار.pdf' };
  }
  // ختم أسفل الصفحة مع مراعاة تدوير الصفحة
  const font = await src.embedFont(P.StandardFonts.Helvetica);
  const png = k === 'stamp' ? await textPng(S(arg) || ST.author) : null, img = png && await src.embedPng(png.bytes);
  const from = parseInt(westNum(arg), 10) || 1;
  pages.forEach((pg, i) => {
    const r = ((pg.getRotation().angle % 360) + 360) % 360, box = pg.getCropBox(), W = r % 180 ? box.height : box.width;
    const h = k === 'num' ? 11 : 16, w = k === 'num' ? font.widthOfTextAtSize(String(from + i), 11) : png.w * h / png.h;
    const u = k === 'num' ? (W - w) / 2 : W - w - 30, v = k === 'num' ? 18 : 14;
    const pos = r === 90 ? { x: box.x + box.width - v, y: box.y + u } : r === 180 ? { x: box.x + box.width - u, y: box.y + box.height - v } : r === 270 ? { x: box.x + v, y: box.y + box.height - u } : { x: box.x + u, y: box.y + v };
    if (k === 'num') pg.drawText(String(from + i), Object.assign(pos, { size: 11, font, rotate: P.degrees(r) }));
    else pg.drawImage(img, Object.assign(pos, { width: w, height: h, rotate: P.degrees(r) }));
  });
  return { blob: await pdfBlob(src), name: base + (k === 'num' ? ' - مرقّم' : ' - باسمي') + '.pdf' };
}

/* ================= تصنيف المذكّرات والنسخ الاحتياطي ================= */
let FOLDER = '';
const folders = () => [...new Set(MEMOS.map(m => m.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
async function backup() {
  toast('يجهّز النسخة…');
  const docs = []; for (const d of DOCS) { const x = await DB.getBlob('doc:' + d.id); if (x) docs.push(x); }
  const memos = MEMOS.map(m => { const c = Object.assign({}, m); delete c._li; delete c._liN; delete c.gfile; return c; });
  const texts = {}; for (const m of MEMOS) if (m.kind === 'text') texts[m.id] = await DB.getBlob(m.id + ':text');
  const blob = new Blob([JSON.stringify({ app: 'mudhakkira', v: 1, at: Date.now(), memos, texts, docs })], { type: 'application/json' });
  fileReady(blob, `نسخة احتياطية ${new Date().toISOString().slice(0, 10)}.json`);
}
async function restore(file) {
  let j; try { j = JSON.parse(await file.text()); } catch (e) {}
  if (!j || j.app !== 'mudhakkira') { toast('ليس ملف نسخة احتياطية من هذا التطبيق', 4000); return; }
  let a = 0, b = 0;
  for (const m of j.memos || []) { const old = M(m.id); if (old && (old.updated || 0) >= (m.updated || 0)) continue; await DB.put(m); if (old) Object.assign(old, m); else MEMOS.push(m); if (j.texts && j.texts[m.id]) await DB.putBlob(m.id + ':text', j.texts[m.id]); a++; }
  for (const d of j.docs || []) { const old = DOCS.find(x => x.id === d.id); if (old && old.updated >= d.updated) continue; await DB.putBlob('doc:' + d.id, d); DOCS = DOCS.filter(x => x.id !== d.id); DOCS.unshift(docMeta(d)); b++; }
  await DB.putBlob('docs_index', DOCS); closeSheet(); go('home'); toast(`استُعيدت ${AR(a)} مذكّرة و${AR(b)} ملفًّا ✓`, 4000);
}
document.addEventListener('change', e => { if (e.target.id === 'bkIn' && e.target.files[0]) restore(e.target.files[0]); });

Object.assign(ACT, {
  pdfHome: () => { window.scrollTo(0, 0); renderPdfHome(); },
  pdfTool: el => pdfSheet(el.dataset.v),
  pdfGo: async el => {
    const k = el.dataset.v, files = [...$('#pdfIn').files], arg = $('#pdfArg') ? $('#pdfArg').value : '';
    if (!files.length) { toast('اختر الملف أولًا'); return; }
    closeSheet(); let r = null;
    await task('يعمل على الكتاب…', async (s, say) => {
      say('قد يستغرق الكتاب الكبير قليلًا…', 40);
      try { r = await pdfRun(k, files, arg); } catch (e) { if (/encrypted/i.test(e.message)) throw new AiError('هذا الملف محميّ بقيود من صاحبه، فلا أعدّله.'); throw e; }
    });
    if (r) fileReady(r.blob, r.name);
  },
  folder: el => { FOLDER = el.dataset.v; renderHome(); },
  setFolder: () => {
    const m = cur();
    openSheet(`<h3>📁 تصنيف المذكّرة</h3><div class="chips">${folders().concat(['العقيدة', 'الفقه', 'الحديث', 'التفسير', 'النحو', 'السيرة']).filter((v, i, a) => a.indexOf(v) === i).map(f => `<button data-act="pickFolder" data-v="${esc(f)}">${esc(f)}</button>`).join('')}</div>
      <label class="fld"><span>أو اسم جديد (اتركه فارغًا لإزالة التصنيف)</span><input id="fdName" value="${esc(m.folder || '')}"></label>
      <div class="sheet-actions"><button class="btn primary" data-act="saveFolder">حفظ</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
  },
  pickFolder: el => { $('#fdName').value = el.dataset.v; },
  saveFolder: async () => { const m = cur(); m.folder = $('#fdName').value.trim(); await save(m); closeSheet(); toast('حُفظ التصنيف ✓'); },
  backup,
  restore: () => $('#bkIn').click()
});
loadDocs();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
