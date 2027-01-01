'use strict';
/* ================= الواجهات ================= */
let VIEW = { name: 'home', id: null };
function go(name, id) { VIEW = { name, id }; window.scrollTo(0, 0); render(); }
function render() {
  const m = VIEW.id && M(VIEW.id);
  if (VIEW.name === 'memo' && m) renderMemo(m);
  else if (VIEW.name === 'transcript' && m) renderTranscript(m);
  else if (VIEW.name === 'wordHome') renderWordHome();
  else if (VIEW.name === 'word') { wdCollect(); renderEditor(); }
  else if (VIEW.name === 'pdf') renderPdfHome();
  else renderHome();
}
const pc = m => { const t = totalUnits(m); return t ? Math.round((m.cursor || 0) / t * 100) : 0; };
function renderHome() {
  VIEW = { name: 'home', id: null };
  if (FOLDER && !folders().includes(FOLDER)) FOLDER = '';
  const list = MEMOS.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const totP = MEMOS.reduce((s, m) => s + m.pages.length, 0);
  $('#app').innerHTML = `<div class="top"><div class="grow"><h1>صانع المذكّرات الملوّنة</h1><div class="sub">كتب · دروس صوتية ومرئية · مقالات · وورد — بقوّة Gemini</div></div><button class="icon-btn" data-act="settings" aria-label="الإعدادات">⚙️</button></div>
  <div class="hero"><div class="hero-in"><h2>حوّل أيّ مصدر إلى مذكّرة ملوّنة</h2><p>الصق رابط درس من يوتيوب أو أرشيف أو إسلام ويب أو أي موقع، أو اختر كتابًا أو ملف وورد أو تسجيلًا صوتيًّا — فتُكتب الصفحات بتصميم تختاره، ثم تصدّرها PDF من هاتفك.</p>
  ${totP ? `<div class="hero-st"><span><b>${AR(MEMOS.length)}</b> مذكّرة</span><span><b>${AR(totP)}</b> صفحة</span><span><b>${AR(MEMOS.filter(m => !nextBatch(m, 'key')).length)}</b> مكتملة</span></div>` : ''}</div></div>
  <button class="add big" data-act="newLink"><span class="ai">🔗</span><span><b>من رابط</b><small>يوتيوب · أرشيف · ملف MP3 · مقال · إسلام ويب · أي موقع</small></span></button>
  <div class="add-grid">
    <button class="add" data-act="newFile" data-k="pdf"><span class="ai">📕</span><span><b>كتاب PDF</b><small>من جهازك</small></span></button>
    <button class="add" data-act="newFile" data-k="doc"><span class="ai">📝</span><span><b>ملف وورد أو نص</b><small>docx · txt</small></span></button>
    <button class="add" data-act="newFile" data-k="audio"><span class="ai">🎧</span><span><b>ملف صوتي أو مرئي</b><small>mp3 · m4a · mp4 من جهازك</small></span></button>
    <button class="add" data-act="newFile" data-k="images"><span class="ai">📸</span><span><b>صور صفحات</b><small>كتاب أو كرّاس بخط اليد</small></span></button>
    <button class="add wide" data-act="newFile" data-k="paste"><span class="ai">✍️</span><span><b>الصق نصًّا</b><small>مقال، تفريغ درس، ملاحظات…</small></span></button>
  </div>
  <div class="section-h">الورشة</div>
  <div class="add-grid">
    <button class="add wide" data-act="wordHome"><span class="ai">📘</span><span><b>ورشة وورد والكتب</b><small>تعديل · تنسيق · دمج · تقسيم · تلخيص</small></span></button>
    <button class="add" data-act="pdfHome"><span class="ai">📕</span><span><b>أدوات PDF</b><small>دمج · تقسيم · ترقيم</small></span></button>
    <button class="add" data-act="backup"><span class="ai">💾</span><span><b>نسخة احتياطية</b><small>احفظ عملك كلّه</small></span></button>
  </div>
  <input type="file" id="bkIn" class="hidden" accept=".json,application/json">
  <button class="btn block sm" data-act="restore" style="margin-top:8px">↩️ استعادة من نسخة احتياطية</button>
  ${list.length ? `<div class="section-h">مذكّراتي <small>${AR(list.length)}</small></div>
  ${folders().length ? `<div class="chips" style="margin-bottom:10px">${[''].concat(folders()).map(f => `<button class="${FOLDER === f ? 'on' : ''}" data-act="folder" data-v="${esc(f)}">${f ? '📁 ' + esc(f) : 'الكل'}</button>`).join('')}</div>` : ''}
  <label class="fld search"><input id="q" type="search" placeholder="🔍 ابحث في كل مذكّراتك…" data-in="search"></label><div id="sres"></div>
  ${list.filter(m => !FOLDER || m.folder === FOLDER).map(m => { const k = KINDS[m.kind] || KINDS.pdf, p = pc(m); return `<div class="bk" data-act="open" data-id="${m.id}"><div class="cv" style="background:${k.color}">${k.icon}</div><div class="mn"><div class="tt">${esc(m.title)}</div><div class="mt">${k.label} · ${AR(m.pages.length)} صفحة · ${DENS[m.density].label}${m.quiz ? ' · 🧠' : ''}${m.transcript && m.transcript.length ? ' · 📝' : ''}</div><div class="bar"><i style="width:${m.kind === 'web' ? (m.pages.length ? 100 : 0) : p}%"></i></div></div></div>`; }).join('')}`
  : `<div class="card hint" style="text-align:center;margin-top:16px">لا توجد مذكّرات بعد. ابدأ من أحد الأزرار في الأعلى ✨</div>`}`;
}
function doSearch(q) {
  q = normAr(q); const box = $('#sres'); if (!box) return;
  if (q.length < 2) { box.innerHTML = ''; return; }
  const res = [];
  for (const m of MEMOS) m.pages.forEach((p, i) => { if (p.cont) return; const t = normAr(p.title + ' ' + pageText(p)); const at = t.indexOf(q); if (at >= 0) res.push({ m, i, p, snip: pageText(p).slice(Math.max(0, at - 30), at + 70) }); });
  box.innerHTML = res.length ? res.slice(0, 30).map(r => `<div class="sr" data-act="openAt" data-id="${r.m.id}" data-i="${r.i}"><b>${esc(r.p.title)}</b><small>${esc(r.m.title)} · ص ${AR(r.i + 2)}</small><div>…${esc(r.snip)}…</div></div>`).join('') : '<p class="hint">لا نتائج.</p>';
}
const normAr = s => String(s || '').replace(/[ً-ْٰـ]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();

let ZOOM = 1;
function pvHTML(html, i, W) {
  const sc = W / 794;
  return `<div class="pv" data-pi="${i}" style="width:${W}px;height:${Math.round(1123 * sc)}px;contain-intrinsic-size:${W}px ${Math.round(1123 * sc)}px"><div class="sc" style="transform:scale(${sc})">${html}</div>${i >= 0 ? `<div class="pt"><button data-act="pgMenu" data-i="${i}">⋯</button></div>` : ''}</div>`;
}
function renderMemo(m, keepScroll) {
  VIEW = { name: 'memo', id: m.id };
  const y = window.scrollY, t = totalUnits(m), p = pc(m), K = KINDS[m.kind];
  const nb = nextBatch(m, ST.via === 'key' ? 'key' : 'app');
  const W = Math.min(document.documentElement.clientWidth - 32, 760) * ZOOM;
  const L = lookOf(m), dn = (DESIGNS.concat(MIXES).find(d => d.id === L.d) || {}).name, cn = L.c === 'multi' ? 'ألوان متعدّدة' : (PALS[L.c] || {}).name;
  const timed = m.kind === 'yt' || m.kind === 'audio';
  $('#app').innerHTML = `<div class="top"><button class="icon-btn" data-act="home" aria-label="رجوع">→</button><div class="grow"><h1>${esc(m.title)}</h1><div class="sub">${K.icon} ${K.label} · ${DENS[m.density].label} · ${esc(dn)} · ${esc(cn)}</div></div><button class="icon-btn" data-act="memoMenu" aria-label="خيارات">⋯</button></div>
  <div class="card"><div class="stat"><span>الصفحات: <b>${AR(m.pages.length)}</b>${estPages(m) ? ` من نحو ${AR(estPages(m))}` : ''}</span>${m.kind !== 'web' ? `<span>المنجز: <b>${t ? AR(p) + '٪' : '—'}</b>${t ? ` (${K.unit} ${AR(m.cursor || 0)} من ${AR(t)})` : ''}</span>` : ''}</div><div class="bar"><i style="width:${m.kind === 'web' ? (nb ? 0 : 100) : p}%"></i></div>
  <div class="set-row" style="margin-bottom:0"><div class="seg"><button class="${ST.via === 'app' ? 'on' : ''}" data-act="setVia" data-v="app">📋 نسخ ولصق</button><button class="${ST.via === 'key' ? 'on' : ''}" data-act="setVia" data-v="key">⚡ تلقائي بمفتاح Gemini</button></div></div>
  ${ST.via === 'app' ? `<div class="aipick"><span>يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${AI().n} ▾</button>${aiCan(m.kind) ? '' : `<span class="aiwarn">⚠️ ${AI().n} ${AI_NEED[m.kind]} — اختر جيميناي</span>`}</div>` : ''}</div>
  <div class="tools">
    <button class="btn primary" data-act="genNext" ${nb ? '' : 'disabled'}><span>▶</span>${m.pages.length ? 'الجزء التالي' : 'ابدأ التوليد'}</button>
    <button class="btn" data-act="genAll" ${nb && ST.via === 'key' && m.kind !== 'web' ? '' : 'disabled'}><span>⏩</span>توليد الكل</button>
    <button class="btn gold" data-act="export" ${m.pages.length ? '' : 'disabled'}><span>⬇</span>تصدير</button>
  </div>
  <div class="xtools">
    <button data-act="design"><span>🎨</span>التصميم</button>
    <button data-act="present" ${m.pages.length ? '' : 'disabled'}><span>🎓</span>وضع العرض</button>
    <button data-act="quiz" ${m.pages.length ? '' : 'disabled'}><span>🧠</span>اختبر نفسك</button>
    <button data-act="summary" ${m.pages.length > 2 ? '' : 'disabled'}><span>🗺️</span>الخلاصة والخريطة</button>
    <button data-act="listen" ${m.pages.length ? '' : 'disabled'}><span>🔊</span>استمع</button>
    ${timed ? `<button data-act="openTranscript"><span>📝</span>التفريغ</button>` : `<button data-act="share1" ${m.pages.length ? '' : 'disabled'}><span>🖼️</span>صورة للنشر</button>`}
  </div>
  ${!nb && m.pages.length ? '<div class="banner ok">اكتملت المذكّرة ✓ صدّرها، أو أضف «الخلاصة والخريطة»، أو اختبر نفسك.</div>' : ''}
  ${ST.via === 'key' && !ST.key ? '<div class="banner">الطريقة التلقائية تحتاج مفتاح Gemini — أضفه من ⚙️، أو اختر «نسخ ولصق».</div>' : ''}
  ${m.kind === 'web' ? '<div class="banner">هذه الصفحة سيقرؤها الذكاء الاصطناعي بنفسه من الرابط؛ إن لم يستطع فانسخ نص المقال وأنشئ مذكّرة من «الصق نصًّا».</div>' : ''}
  <div class="row" style="justify-content:center;margin:6px 0 12px"><button class="btn sm" data-act="zoom" data-v="-1">－</button><span class="hint" style="margin:0">حجم العرض</span><button class="btn sm" data-act="zoom" data-v="1">＋</button></div>
  <div id="pages">${pvHTML(coverHTML(m), -1, W)}${m.pages.map((pg, i) => pvHTML(pageHTML(m, pg, i, i + 2), i, W)).join('')}</div>
  ${m.pages.length ? '' : `<div class="card hint" style="text-align:center">اضغط «ابدأ التوليد» لتُكتب أول دفعة من الصفحات.${estPages(m) ? `<br>المتوقّع نحو ${AR(estPages(m))} صفحة للمصدر كاملًا.` : ''}</div>`}`;
  if (keepScroll) window.scrollTo(0, y);
}

/* ================= إضافة مصدر ================= */
const FORM_HEAD = { link: '🔗 مذكّرة من رابط', pdf: '📕 مذكّرة من كتاب PDF', doc: '📝 مذكّرة من ملف وورد أو نص', audio: '🎧 مذكّرة من ملف صوتي أو مرئي', images: '📸 مذكّرة من صور صفحات', paste: '✍️ مذكّرة من نص ملصق' };
function sourceInput(k) {
  if (k === 'link') return `<label class="fld"><span>الرابط</span><input id="fUrl" dir="ltr" inputmode="url" placeholder="https://…"></label>
    <p class="hint" style="margin-top:-4px">يقبل: يوتيوب، صفحة مادة في أرشيف (archive.org)، رابط ملف MP3 مباشر، رابط PDF، أو أي مقال أو صفحة درس (إسلام ويب، طريق الإسلام، الدرر…).</p>`;
  if (k === 'pdf') return `<label class="fld"><span>ملف الكتاب (PDF)</span><input id="fFile" type="file" accept="application/pdf,.pdf"></label>`;
  if (k === 'doc') return `<label class="fld"><span>ملف وورد أو نص</span><input id="fFile" type="file" accept=".docx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"></label><p class="hint" style="margin-top:-4px">ملفات ‎.doc القديمة: افتحها في وورد واحفظها ‎.docx أولًا.</p>`;
  if (k === 'audio') return `<label class="fld"><span>الملف الصوتي أو المرئي</span><input id="fFile" type="file" accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.aac,.opus,.mp4"></label>`;
  if (k === 'images') return `<label class="fld"><span>صور الصفحات (بالترتيب)</span><input id="fFile" type="file" accept="image/*" multiple></label>`;
  return `<label class="fld"><span>النص</span><textarea id="fText" rows="7" placeholder="الصق النص هنا…"></textarea></label>`;
}
function memoForm(k, m) {
  m = m || {};
  const d = m.density || 'mid', cls = m.kind ? kindCls(m) : (k === 'audio' ? 'timed' : k === 'link' ? 'paged' : 'paged');
  openSheet(`<h3>${m.id ? 'تعديل بيانات المذكّرة' : FORM_HEAD[k]}</h3>
    ${m.id ? '' : sourceInput(k)}
    <label class="fld"><span>عنوان المذكّرة</span><input id="fTitle" value="${esc(m.title || '')}" placeholder="يُؤخذ من المصدر إن تركته"></label>
    <div class="two"><label class="fld"><span>المؤلف أو الشيخ</span><input id="fAuthor" value="${esc(m.author || '')}"></label>
    <label class="fld"><span>الشعار (كلمة أو كلمتان)</span><input id="fShort" value="${esc(m.short || '')}" placeholder="مثل: أشراط الساعة"></label></div>
    <label class="fld"><span>سطر تحت العنوان في الغلاف (اختياري)</span><input id="fSub" value="${esc(m.subtitle || '')}"></label>
    <div class="set-row"><div class="lab">نوع المذكّرة</div><div class="seg" id="fStyle">${Object.entries(STYLES).map(([key, v]) => `<button class="${(m.style || 'full') === key ? 'on' : ''}" data-act="pickOne" data-v="${key}">${v.n}</button>`).join('')}</div></div>
    <div class="set-row"><div class="lab">حجم المذكّرة</div><div class="seg" id="fDens">${Object.entries(DENS).map(([key, v]) => `<button class="${d === key ? 'on' : ''}" data-act="pickOne" data-v="${key}">${v.label}</button>`).join('')}</div>
    <p class="hint">${m.id ? `المختصرة صفحة لكل ${AR(DENS.short[cls])} ${cls === 'timed' ? 'دقائق' : 'صفحات'}، والموسّعة صفحة لكل ${AR(DENS.long[cls])}.` : 'مختصرة: رؤوس المسائل · متوسطة: متوازنة · موسّعة: تفصيل كامل يصلح للتدريس.'}</p></div>
    <label class="fld"><span>ملاحظات للذكاء الاصطناعي (اختياري)</span><textarea id="fNote" rows="2" placeholder="مثل: ركّز على الأدلة والترجيح، واذكر قول المالكية">${esc(m.note || '')}</textarea></label>
    <div class="sheet-actions"><button class="btn primary" data-act="saveMemo" data-k="${k}" data-id="${m.id || ''}">${m.id ? 'حفظ' : 'إنشاء المذكّرة'}</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
}
const formVals = () => ({ title: $('#fTitle').value.trim(), author: $('#fAuthor').value.trim(), short: $('#fShort').value.trim(), subtitle: $('#fSub').value.trim(), note: $('#fNote').value.trim(), density: ($('#fDens .on') || { dataset: { v: 'mid' } }).dataset.v, style: ($('#fStyle .on') || { dataset: { v: 'full' } }).dataset.v });
function newMemo(kind, v) {
  return Object.assign({ id: uid(), kind, raw: [], pages: [], batches: [], cursor: 0, created: Date.now(), v2: 1, look: clone(ST.look), by: ST.author }, v);
}
async function finishMemo(m) {
  if (!m.title) m.title = 'مذكّرة جديدة';
  if (!m.short) m.short = m.title.replace(/[«»"()]/g, '').split(/\s+/).slice(0, 2).join(' ');
  await save(m); if (!M(m.id)) MEMOS.push(m);
  closeSheet(); runUI(false); go('memo', m.id);
  toast('أُنشئت المذكّرة ✓ اضغط «ابدأ التوليد»', 3500);
}
async function saveText(m, text, title) {
  text = String(text || '').trim();
  if (arabicLen(text) + text.length / 3 < 150) throw new AiError('النص قصير جدًا أو فارغ.');
  await DB.putBlob(m.id + ':text', text); TXC = null;
  m.pageCount = splitText(text).length; m.kind = 'text'; m.chars = text.length;
  if (!m.title && title) m.title = title;
}
async function saveAudio(m, bytes, mime, name) {
  m.kind = 'audio'; m.mime = mime || mimeOf(name); m.ext = (String(name).match(/\.([a-z0-9]+)(\?|#|$)/i) || [, 'mp3'])[1].toLowerCase();
  m.isMp3 = /mpeg|mp3/.test(m.mime) || m.ext === 'mp3'; m.size = bytes.length;
  const dur = await mediaDuration(new Blob([bytes], { type: m.mime }));
  if (!dur) throw new AiError('لم أستطع قراءة مدة التسجيل. تأكّد أن الملف صوتي سليم.');
  m.duration = Math.round(dur);
  const perMin = bytes.length / Math.max(1, dur / 60);
  if (bytes.length > 14e6 && m.isMp3) m.mp3Slice = Math.max(3, Math.floor(13e6 / perMin));
  await DB.putBlob(m.id + ':file', bytes);
  if (!m.title) m.title = decodeURIComponent(String(name).split('/').pop()).replace(/\.[a-z0-9]+$/i, '').replace(/[_+-]+/g, ' ').trim();
}
async function compressImage(file) {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const b = await canvasBlob(c, 'image/jpeg', 0.85); return new Uint8Array(await b.arrayBuffer());
  } catch (e) { return new Uint8Array(await file.arrayBuffer()); }
}
async function saveMemo(k, id) {
  const v = formVals();
  if (id) { const m = M(id); const oldD = m.density; Object.assign(m, v); if (m.spanCut) m.spanCut = 0; await save(m); closeSheet(); renderMemo(m); toast('حُفظ ✓'); return; }
  const m = newMemo(k === 'doc' || k === 'paste' ? 'text' : k === 'link' ? 'text' : k, v);
  try {
    if (k === 'link') { const url = $('#fUrl').value.trim(); if (!/^https?:\/\//i.test(url)) { toast('الصق رابطًا يبدأ بـ https://'); return; } closeSheet(); await fromLink(m, url); return; }
    const f = $('#fFile') && $('#fFile').files;
    if (k !== 'paste' && (!f || !f.length)) { toast('اختر الملف أولًا'); return; }
    runUI(true, 'يقرأ المصدر…', '', 30);
    if (k === 'pdf') {
      await need('pdflib');
      const buf = new Uint8Array(await f[0].arrayBuffer());
      const doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false });
      m.pageCount = doc.getPageCount(); await DB.putBlob(m.id + ':file', buf);
      if (!m.title) m.title = f[0].name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    } else if (k === 'doc') {
      const file = f[0]; const txt = /\.docx$/i.test(file.name) ? await readDocx(file) : await file.text();
      await saveText(m, txt, file.name.replace(/\.[a-z]+$/i, '').replace(/[_-]+/g, ' '));
    } else if (k === 'paste') {
      await saveText(m, $('#fText').value, '');
    } else if (k === 'audio') {
      await saveAudio(m, new Uint8Array(await f[0].arrayBuffer()), f[0].type, f[0].name);
    } else if (k === 'images') {
      const files = [...f].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
      for (let i = 0; i < files.length; i++) { runUI(true, 'يجهّز الصور…', `${AR(i + 1)} من ${AR(files.length)}`, (i + 1) / files.length * 100); await DB.putBlob(m.id + ':img:' + (i + 1), await compressImage(files[i])); }
      m.pageCount = files.length; if (!m.title) m.title = 'صفحات مصوّرة';
    }
    await finishMemo(m);
  } catch (e) { runUI(false); toast(e.message || 'تعذّرت قراءة المصدر', 4500); }
}
/* ---------- الروابط: يوتيوب، أرشيف، ملفات صوتية، PDF، مقالات ---------- */
async function fromLink(m, url) {
  const yt = ytId(url);
  if (yt && /youtu/.test(url)) {
    m.kind = 'yt'; m.vid = yt; m.url = url; runUI(true, 'يتعرّف على الدرس…', 'من يوتيوب', 40);
    const inf = await ytInfo(yt); runUI(false);
    if (inf.dur) m.duration = Math.round(inf.dur);
    if (!m.title && inf.title) m.title = inf.title;
    if (!m.duration) { askDuration(m); return; }
    return finishMemo(m);
  }
  const arc = url.match(/archive\.org\/(?:details|download|embed)\/([^/?#]+)(?:\/([^?#]+))?/i);
  if (arc && !(arc[2] && /\.[a-z0-9]{2,4}$/i.test(arc[2]))) {
    runUI(true, 'يفتح المادة في أرشيف…', '', 30);
    try {
      const a = await archiveFiles(decodeURIComponent(arc[1])); runUI(false);
      if (!m.author && a.creator) m.author = a.creator;
      if (!a.files.length) { m.title = m.title || a.title; return fromWebPage(m, url); }
      if (a.files.length === 1) return fromFileUrl(m, a.files[0].url, a.files[0].title || a.title);
      PICK = { m, files: a.files, title: a.title };
      openSheet(`<h3>📚 ${esc(a.title)}</h3><p class="hint" style="margin-top:-6px">في هذه المادة ${AR(a.files.length)} ملفات. اختر الدرس الذي تريد مذكّرته:</p>
        <div class="flist">${a.files.map((f, i) => `<button class="fi" data-act="pickFile" data-i="${i}"><span>${AUDIO_RE.test(f.name) ? '🎧' : /\.pdf$/i.test(f.name) ? '📕' : '📄'}</span><span class="n" dir="auto">${esc(f.title || decodeURIComponent(f.name.split('/').pop()))}</span><small>${f.len ? AR(Math.round(f.len / 60)) + ' د · ' : ''}${f.size ? fmtSize(f.size) : ''}</small></button>`).join('')}</div>`);
    } catch (e) { runUI(false); return fromWebPage(m, url); }
    return;
  }
  if (AUDIO_RE.test(url) || /\.pdf(\?|#|$)/i.test(url) || /\.(docx|txt)(\?|#|$)/i.test(url)) return fromFileUrl(m, url, '');
  return fromWebPage(m, url);
}
let PICK = null;
async function fromFileUrl(m, url, title) {
  closeSheet();
  const name = decodeURIComponent(url.split('?')[0].split('/').pop() || 'file');
  let got;
  try {
    runUI(true, 'ينزّل الملف…', name, 5);
    got = await download(url, (n, len) => runUI(true, null, `${name} · ${fmtSize(n)}${len ? ' من ' + fmtSize(len) : ''}`, len ? n / len * 100 : 50));
  } catch (e) {
    runUI(false);
    openSheet(`<h3>الموقع لم يسمح بالتنزيل المباشر</h3><p>بعض المواقع تمنع التطبيقات من تنزيل ملفاتها. الحلّ سهل:</p>
      <div class="step"><b>١</b><div>اضغط «فتح الملف» ونزّله إلى هاتفك (من زر المشاركة ← حفظ في الملفات).<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">⬇ فتح الملف</a></div></div>
      <div class="step"><b>٢</b><div>ارجع واختر «${AUDIO_RE.test(url) ? 'ملف صوتي أو مرئي' : 'كتاب PDF'}» من الصفحة الرئيسية، ثم اختر الملف الذي نزّلته.</div></div>
      ${AUDIO_RE.test(url) ? '' : `<div class="step"><b>أو</b><div><button class="btn" data-act="useWeb" data-url="${esc(url)}">🌐 دع Gemini يفتح الرابط بنفسه</button></div></div>`}
      <button class="btn block" data-act="closeSheet">إغلاق</button>`);
    PICK = { m }; return;
  }
  try {
    runUI(true, 'يجهّز المصدر…', '', 90);
    const type = got.type || '';
    if (/\.pdf(\?|#|$)/i.test(url) || /pdf/.test(type)) {
      await need('pdflib'); const doc = await PDFLib.PDFDocument.load(got.bytes, { ignoreEncryption: true, updateMetadata: false });
      m.kind = 'pdf'; m.pageCount = doc.getPageCount(); await DB.putBlob(m.id + ':file', got.bytes); if (!m.title) m.title = title || name.replace(/\.pdf$/i, '');
    } else if (/\.docx(\?|#|$)/i.test(url)) {
      await saveText(m, await readDocx(new Blob([got.bytes])), title || name);
    } else if (/\.txt(\?|#|$)/i.test(url) || /^text\//.test(type)) {
      await saveText(m, new TextDecoder().decode(got.bytes), title || name);
    } else {
      await saveAudio(m, got.bytes, /audio|video/.test(type) ? type : mimeOf(name), name);
      if (title) m.title = m.title || title;
    }
    m.url = url;
    await finishMemo(m);
  } catch (e) { runUI(false); toast(e.message || 'تعذّرت قراءة الملف', 4500); }
}
async function fromWebPage(m, url) {
  runUI(true, 'يقرأ الصفحة…', url, 40);
  let w = null;
  try { w = await readWeb(url); } catch (e) {}
  runUI(false);
  const audios = w ? [...new Set(w.links.filter(l => AUDIO_RE.test(l)))] : [];
  if (!m.title && w && w.title) m.title = w.title.replace(/\s*[-|–]\s*[^-|–]+$/, '').trim() || w.title;
  m.url = url;
  const text = w ? cleanMarkdown(w.text) : '';
  if (audios.length) {
    PICK = { m, files: audios.map(u => ({ url: u, name: decodeURIComponent(u.split('?')[0].split('/').pop()) })), text };
    openSheet(`<h3>🎧 وجدتُ في الصفحة تسجيلًا صوتيًّا</h3><p class="hint" style="margin-top:-6px">ماذا تريد أن ألخّص؟</p>
      <div class="flist">${PICK.files.slice(0, 20).map((f, i) => `<button class="fi" data-act="pickFile" data-i="${i}"><span>🎧</span><span class="n" dir="auto">${esc(f.name)}</span><small>التسجيل الصوتي</small></button>`).join('')}
      ${arabicLen(text) > 600 ? `<button class="fi" data-act="useText"><span>📄</span><span class="n">النص المكتوب في الصفحة</span><small>${AR(Math.round(text.length / 1000))} ألف حرف</small></button>` : ''}</div>`);
    return;
  }
  if (arabicLen(text) > 600) { await saveText(m, text, ''); return finishMemo(m); }
  m.kind = 'web'; m.pageCount = 1;
  return finishMemo(m);
}
function askDuration(m) {
  PICK = { m };
  openSheet(`<h3>كم مدة الدرس؟</h3><p class="hint">لم أستطع معرفة مدة الفيديو تلقائيًّا.</p><label class="fld"><span>المدة بالدقائق</span><input id="fDur" type="number" inputmode="numeric" placeholder="90"></label>
    <div class="sheet-actions"><button class="btn primary" data-act="setDur">متابعة</button></div>`);
}

/* ================= التصميم ================= */
function designSheet(m) {
  const L = lookOf(m), sample = m.pages[0] || { lesson: 1, section: 'مثال', title: 'معاينة التصميم', src: '', blocks: [{ t: 'p', tag: 'التعريف', x: '**هذا** نصّ للمعاينة يظهر فيه ==شكل الصفحة== بالتصميم المختار.' }, { t: 'table', head: ['المسألة', 'بيانها'], rows: [['الأولى', 'شرح مختصر'], ['الثانية', 'شرح آخر']], w: [1, 2] }, { t: 'tree', root: 'الأقسام', kids: [{ k: 'الأول', d: '…' }, { k: 'الثاني', d: '…' }, { k: 'الثالث', d: '…' }] }] };
  const prev = (d, c) => { const mm = Object.assign({}, m, { look: { d, c }, _li: null, raw: m.raw.length ? m.raw : [sample] }); return pageHTML(mm, sample, 0, 2); };
  const W = Math.min(150, (document.documentElement.clientWidth - 60) / 2), sc = W / 794;
  openSheet(`<h3>🎨 تصميم الصفحات</h3><p class="hint" style="margin-top:-6px">اختر التصميم ثم اللون؛ تتغيّر كل الصفحات فورًا، ويمكنك الرجوع في أي وقت.</p>
    <div class="dgrid">${DESIGNS.concat(MIXES).map(d => `<button class="dsg ${L.d === d.id ? 'on' : ''}" data-act="pickDesign" data-v="${d.id}"><div class="dpv" style="width:${W}px;height:${Math.round(1123 * sc)}px"><div class="sc" style="transform:scale(${sc})">${prev(d.id === 'mixL' ? 'zumurrud' : d.id === 'mixP' ? 'mag' : d.id, L.c)}</div>${d.id.startsWith('mix') ? '<span class="mixb">' + d.ic + '</span>' : ''}</div><b>${d.ic} ${d.name}</b></button>`).join('')}</div>
    <div class="set-row"><div class="lab">الألوان</div><div class="pals"><button class="pal ${L.c === 'multi' ? 'on' : ''}" data-act="pickPal" data-v="multi" style="background:conic-gradient(#0f5e4a,#8e1b1b,#123c7a,#4a1f74,#c9a227,#0f5e4a)" title="متعدّدة"></button>${Object.entries(PALS).map(([k, p]) => `<button class="pal ${L.c === k ? 'on' : ''}" data-act="pickPal" data-v="${k}" style="background:linear-gradient(135deg,${p.a} 55%,${p.a2} 55%)" title="${p.name}"></button>`).join('')}</div>
    <p class="hint">${L.c === 'multi' ? 'ألوان متعدّدة: كل درس بلون، وكل صفحة بلون عنوان.' : 'اللون: ' + PALS[L.c].name}</p></div>
    <label class="chk"><input type="checkbox" id="lookDefault"> اجعله التصميم الافتراضي للمذكّرات الجديدة</label>
    <div class="sheet-actions"><button class="btn primary" data-act="closeSheet">تمّ</button></div>`);
}
async function applyLook(m, patch) {
  m.look = Object.assign(lookOf(m), patch);
  if ($('#lookDefault') && $('#lookDefault').checked) { ST.look = clone(m.look); saveST(); }
  closeSheet();
  if (m.raw.length) {
    await task('يعيد تنسيق الصفحات بالتصميم الجديد…', async (s, say) => { await relayout(m, (n, t) => say(`${AR(n)} من ${AR(t)}`, n / t * 100)); });
  }
  await save(m); renderMemo(m); designSheet(m);
}

/* ================= التصدير ================= */
let EXP = null;
function exportSheet(m) {
  openSheet(`<h3>⬇ تصدير المذكّرة</h3><p class="hint" style="margin-top:-6px">الغلاف + ${AR(m.pages.length)} صفحة + الفهرس، بمقاس A4.</p>
    <div class="exo"><b>📄 ملف PDF جاهز</b><small>يعمل على الآيفون والحاسوب: يُصنع الملف داخل التطبيق ثم تحفظه في «الملفات» أو ترسله.</small>
      <div class="seg" id="pdfQ"><button data-act="pickOne" data-v="lo">خفيف</button><button class="on" data-act="pickOne" data-v="mid">عادي</button><button data-act="pickOne" data-v="hi">عالي الجودة</button></div>
      <button class="btn primary block" data-act="doPDF">صنع ملف PDF</button></div>
    <div class="exo"><b>📝 ملف وورد</b><small>نصّ قابل للتعديل بالجداول والألوان، يُفتح في Word.</small><button class="btn block" data-act="doWord">تنزيل ملف وورد</button></div>
    <div class="exo"><b>🖨️ طباعة / PDF نصّي (للحاسوب)</b><small>من نافذة الطباعة اختر «حفظ بتنسيق PDF»، والهوامش «بلا»، وفعّل «رسومات الخلفية».</small><button class="btn block" data-act="doPrint">فتح نافذة الطباعة</button></div>`);
}
function fileReady(blob, name) {
  if (EXP && EXP.url) URL.revokeObjectURL(EXP.url);
  EXP = { blob, name, url: URL.createObjectURL(blob) };
  openSheet(`<div class="done-ic">✅</div><h3 style="text-align:center">الملف جاهز</h3><p class="hint" style="text-align:center;margin-top:-4px">${esc(name)} · ${fmtSize(blob.size)}</p>
    <button class="btn primary block" data-act="shareFile">📤 حفظ في «الملفات» أو إرسال</button>
    <a class="btn block" style="margin-top:8px" href="${EXP.url}" download="${esc(name)}">⬇ تنزيل</a>
    ${isIOS() ? '<p class="hint">في نافذة المشاركة اختر «حفظ في الملفات»، أو أرسله مباشرة إلى واتساب أو تيليغرام.</p>' : ''}
    <button class="btn block" style="margin-top:8px" data-act="closeSheet">إغلاق</button>`);
}
async function shareFile() {
  if (!EXP) return;
  const file = new File([EXP.blob], EXP.name, { type: EXP.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: EXP.name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = EXP.url; a.download = EXP.name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 3000);
}
const fname = (m, ext) => S(m.title).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60) + '.' + ext;
async function doPDF(m) {
  const q = ($('#pdfQ .on') || { dataset: { v: 'mid' } }).dataset.v; closeSheet();
  let bytes = null;
  await task('يصنع ملف PDF…', async (signal, say) => {
    bytes = await buildPDF(m, q, (i, n) => say(`الصفحة ${AR(i)} من ${AR(n)}`, i / n * 100), signal);
  });
  if (bytes) fileReady(new Blob([bytes], { type: 'application/pdf' }), fname(m, 'pdf'));
}
async function doPrint(m) {
  closeSheet(); toast('يجهّز الصفحات…');
  const root = $('#printRoot'); root.innerHTML = (await allPagesHTML(m)).join('');
  const old = document.title; document.title = m.title;
  const done = () => { root.innerHTML = ''; document.title = old; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  await new Promise(r => setTimeout(r, 500));
  try { window.print(); } catch (e) { toast('الطباعة غير متاحة هنا؛ استعمل «ملف PDF جاهز».', 4000); }
}
async function sharePageImage(m, i) {
  let blob = null;
  await task('يصنع صورة الصفحة…', async () => {
    const html = i < 0 ? coverHTML(m) : pageHTML(m, m.pages[i], i, i + 2);
    const c = await snap(html, 2); blob = await canvasBlob(c, 'image/png');
  });
  if (blob) fileReady(blob, S(i < 0 ? m.title : m.pages[i].title).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 50) + '.png');
}

/* ================= وضع العرض (للتدريس) ================= */
let PRES = null;
function openPresent(m, start) {
  PRES = { m, i: Math.max(0, start || 0), auto: false };
  const ov = $('#pres'); ov.classList.remove('hidden'); document.body.style.overflow = 'hidden';
  presDraw();
  try { if (ov.requestFullscreen && !isIOS()) ov.requestFullscreen().catch(() => {}); } catch (e) {}
}
function presPages() { const m = PRES.m; return [coverHTML(m)].concat(m.pages.map((p, i) => pageHTML(m, p, i, i + 2))); }
function presDraw() {
  if (!PRES) return;
  const all = PRES.all || (PRES.all = presPages()), n = all.length; PRES.i = Math.max(0, Math.min(n - 1, PRES.i));
  const vw = window.innerWidth, vh = window.innerHeight - 64, sc = Math.min(vw / 794, vh / 1123);
  $('#presStage').innerHTML = `<div class="pst" style="width:${794 * sc}px;height:${1123 * sc}px"><div class="sc" style="transform:scale(${sc})">${all[PRES.i]}</div></div>`;
  $('#presN').textContent = `${AR(PRES.i + 1)} / ${AR(n)}`;
  $('#presBar').style.width = ((PRES.i + 1) / n * 100) + '%';
}
function presMove(d) { if (!PRES) return; stopSpeak(); PRES.i += d; presDraw(); if (PRES.auto) presSpeak(); }
function closePresent() { stopSpeak(); PRES = null; $('#pres').classList.add('hidden'); document.body.style.overflow = ''; try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} }
function presSpeak() {
  if (!PRES) return; const m = PRES.m, i = PRES.i - 1;
  const txt = i < 0 ? `${m.title}. ${m.author || ''}. إعداد ${byName(m)}` : pageText(m.pages[i]);
  speak(txt, () => { if (PRES && PRES.auto && PRES.i < PRES.all.length - 1) { PRES.i++; presDraw(); presSpeak(); } else if (PRES) { PRES.auto = false; $('#presAuto').textContent = '🔊 اقرأ وانتقل'; } });
}

/* ================= القراءة الصوتية ================= */
let SPK = null;
function arVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^ar/i.test(v.lang));
  return vs.find(v => v.name === ST.voice) || vs.find(v => /Maged|Majed|Tarik|Laila|Hamed|Mariam|Google/i.test(v.name)) || vs[0] || null;
}
function speak(text, onEnd) {
  stopSpeak();
  if (!('speechSynthesis' in window)) { toast('القراءة الصوتية غير متاحة في هذا المتصفح'); return; }
  const parts = String(text).replace(/\s+/g, ' ').split(/(?<=[.!؟?:؛])\s+/).reduce((a, s) => { if (a.length && (a[a.length - 1] + s).length < 220) a[a.length - 1] += ' ' + s; else a.push(s); return a; }, []);
  const v = arVoice(); let k = 0; const id = uid(); SPK = id;
  const next = () => {
    if (SPK !== id) return;
    if (k >= parts.length) { SPK = null; onEnd && onEnd(); return; }
    const u = new SpeechSynthesisUtterance(parts[k++]); u.lang = v ? v.lang : 'ar-SA'; if (v) u.voice = v; u.rate = ST.rate || 0.95;
    u.onend = next; u.onerror = next; speechSynthesis.speak(u);
  };
  next();
}
function stopSpeak() { SPK = null; try { speechSynthesis.cancel(); } catch (e) {} }
let LISTEN = null;
function listenFrom(m, i) {
  LISTEN = { m, i };
  const bar = $('#lbar'); bar.classList.remove('hidden');
  const step = () => {
    if (!LISTEN) return;
    if (LISTEN.i >= m.pages.length) { closeListen(); toast('انتهت القراءة ✓'); return; }
    $('#lT').textContent = `🔊 ص ${AR(LISTEN.i + 2)}: ${m.pages[LISTEN.i].title}`;
    const el = $(`.pv[data-pi="${LISTEN.i}"]`); if (el) { $$('.pv.reading').forEach(x => x.classList.remove('reading')); el.classList.add('reading'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    speak(pageText(m.pages[LISTEN.i]), () => { if (LISTEN) { LISTEN.i++; step(); } });
  };
  LISTEN.step = step; step();
}
function closeListen() { LISTEN = null; stopSpeak(); $('#lbar').classList.add('hidden'); $$('.pv.reading').forEach(x => x.classList.remove('reading')); }

/* ================= الاختبار ================= */
let QZ = null;
function quizSheet(m) {
  openSheet(`<h3>🧠 اختبر نفسك</h3>
    ${m.quiz ? `<div class="card" style="margin:0 0 10px"><b>${AR(m.quiz.qs.length)} سؤالًا جاهزة</b>${m.quiz.best ? `<div class="hint">أفضل نتيجة: ${AR(m.quiz.best)}٪</div>` : ''}<div class="row" style="margin-top:8px"><button class="btn primary" data-act="quizGo" data-v="quiz">ابدأ الاختبار</button><button class="btn" data-act="quizGo" data-v="cards">🃏 بطاقات الحفظ</button></div></div>` : ''}
    <p class="hint">يصنع الذكاء الاصطناعي أسئلة اختيار من متعدّد من صفحات المذكّرة نفسها، مع شرح كل جواب وموضعه.</p>
    <div class="seg" id="qN">${[10, 20, 30, 50].map(n => `<button class="${n === 20 ? 'on' : ''}" data-act="pickOne" data-v="${n}">${AR(n)} سؤالًا</button>`).join('')}</div>
    <div class="sheet-actions"><button class="btn ${m.quiz ? '' : 'primary'}" data-act="quizMake">${m.quiz ? '↻ أسئلة جديدة' : '✨ اصنع الاختبار'}</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`);
}
function openQuiz(m, mode, only) {
  closeSheet();
  const qs = (only || m.quiz.qs.map((q, i) => i)).map(i => Object.assign({ i }, m.quiz.qs[i]));
  for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
  QZ = { m, qs, k: 0, score: 0, wrong: [], mode: mode || 'quiz', ans: null };
  $('#quiz').classList.remove('hidden'); document.body.style.overflow = 'hidden'; quizDraw();
}
function quizDraw() {
  const z = QZ, box = $('#quizBox'); if (!z) return;
  if (z.k >= z.qs.length) {
    const p = Math.round(z.score / z.qs.length * 100);
    if (z.mode === 'quiz' && p > (z.m.quiz.best || 0)) { z.m.quiz.best = p; save(z.m); }
    const stars = p >= 90 ? '🌟🌟🌟' : p >= 70 ? '🌟🌟' : p >= 50 ? '🌟' : '💪';
    box.innerHTML = `<div class="qend"><div class="qstars">${stars}</div><h2>${z.mode === 'quiz' ? `نتيجتك ${AR(p)}٪` : 'أنهيت البطاقات'}</h2><p>${z.mode === 'quiz' ? `${AR(z.score)} صحيحة من ${AR(z.qs.length)}` : `${AR(z.qs.length)} بطاقة`}</p>
      <div class="row" style="justify-content:center">${z.wrong.length ? `<button class="btn primary" data-act="quizWrong">↻ أعد الخاطئة (${AR(z.wrong.length)})</button>` : ''}<button class="btn" data-act="quizAgain">↻ من جديد</button><button class="btn" data-act="quizClose">إغلاق</button></div></div>`;
    if (p >= 80 && z.mode === 'quiz') celebrate();
    return;
  }
  const q = z.qs[z.k];
  const head = `<div class="qtop"><button class="icon-btn sm" data-act="quizClose">✕</button><div class="qprog"><i style="width:${z.k / z.qs.length * 100}%"></i></div><span>${AR(z.k + 1)}/${AR(z.qs.length)}</span></div>`;
  if (z.mode === 'cards') {
    box.innerHTML = head + `<div class="fcard ${z.ans != null ? 'flip' : ''}" data-act="cardFlip"><div class="fq">${esc(q.q)}</div>${z.ans != null ? `<div class="fa"><b>${esc(q.options[q.a])}</b>${q.why ? `<p>${esc(q.why)}</p>` : ''}${q.page ? `<small>📖 ${esc(q.page)}</small>` : ''}</div>` : '<div class="fhint">اضغط لترى الجواب</div>'}</div>
      ${z.ans != null ? `<div class="row"><button class="btn" data-act="cardRate" data-v="0">😕 لم أحفظها</button><button class="btn primary" data-act="cardRate" data-v="1">✅ حفظتها</button></div>` : ''}`;
    return;
  }
  box.innerHTML = head + `<div class="qq">${esc(q.q)}</div><div class="qopts">${q.options.map((o, i) => {
    let c = ''; if (z.ans != null) { if (i === q.a) c = 'ok'; else if (i === z.ans) c = 'bad'; }
    return `<button class="qo ${c}" data-act="quizAns" data-v="${i}" ${z.ans != null ? 'disabled' : ''}><span>${'أبجد'[i] || i + 1}</span>${esc(o)}</button>`; }).join('')}</div>
    ${z.ans != null ? `<div class="qwhy ${z.ans === q.a ? 'ok' : 'bad'}"><b>${z.ans === q.a ? 'أحسنت ✓' : 'الجواب الصحيح: ' + esc(q.options[q.a])}</b>${q.why ? `<p>${esc(q.why)}</p>` : ''}${q.page ? `<small>📖 ${esc(q.page)}</small>` : ''}</div><button class="btn primary block" data-act="quizNext">${z.k + 1 < z.qs.length ? 'التالي ←' : 'النتيجة'}</button>` : ''}`;
}
function closeQuiz() { QZ = null; $('#quiz').classList.add('hidden'); document.body.style.overflow = ''; }

/* ================= التفريغ ================= */
function renderTranscript(m) {
  VIEW = { name: 'transcript', id: m.id };
  const tr = m.transcript || [], tot = totalUnits(m), nb = nextTBatch(m);
  $('#app').innerHTML = `<div class="top"><button class="icon-btn" data-act="open" data-id="${m.id}" aria-label="رجوع">→</button><div class="grow"><h1>📝 تفريغ الدرس</h1><div class="sub">${esc(m.title)}</div></div></div>
  <div class="card"><div class="stat"><span>المفرَّغ: <b>${AR(m.tcur || 0)}</b> من ${AR(tot)} دقيقة</span></div><div class="bar"><i style="width:${tot ? (m.tcur || 0) / tot * 100 : 0}%"></i></div>
  <div class="set-row" style="margin-bottom:0"><div class="seg"><button class="${ST.via === 'app' ? 'on' : ''}" data-act="setVia" data-v="app">📋 نسخ ولصق</button><button class="${ST.via === 'key' ? 'on' : ''}" data-act="setVia" data-v="key">⚡ تلقائي بمفتاح Gemini</button></div></div>
  ${ST.via === 'app' ? `<div class="aipick"><span>يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${AI().n} ▾</button>${aiCan(m.kind) ? '' : `<span class="aiwarn">⚠️ ${AI().n} ${AI_NEED[m.kind]} — اختر جيميناي</span>`}</div>` : ''}</div>
  <div class="tools"><button class="btn primary" data-act="trNext" ${nb ? '' : 'disabled'}><span>▶</span>${tr.length ? 'المقطع التالي' : 'ابدأ التفريغ'}</button><button class="btn" data-act="trAll" ${nb && ST.via === 'key' ? '' : 'disabled'}><span>⏩</span>تفريغ الكل</button><button class="btn gold" data-act="trExport" ${tr.length ? '' : 'disabled'}><span>⬇</span>وورد</button></div>
  ${tr.length ? `<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="trCopy">📋 نسخ الكل</button><button class="btn sm" data-act="trMemo">📄 مذكّرة من التفريغ</button>${tr.length ? '<button class="btn sm" data-act="trUndo">↩️ احذف آخر مقطع</button>' : ''}</div>` : '<p class="hint">يُفرَّغ الدرس كل ١٥ دقيقة على حدة، بالتوقيتات، ثم تنسخه أو تصدّره وورد، أو تصنع منه مذكّرة.</p>'}
  ${tr.map(s => `<div class="card trs"><div class="trh">الدقائق ${AR(s.a - 1)}–${AR(s.z)}</div><div class="trt" dir="rtl">${esc(s.text).replace(/\[(\d+:\d+(?::\d+)?)\]/g, '<span class="ts">$1</span>').replace(/\n/g, '<br>')}</div></div>`).join('')}`;
}
const transcriptText = m => (m.transcript || []).map(s => s.text).join('\n\n');

/* ================= احتفال صغير ================= */
function celebrate() {
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const W = c.width = innerWidth, H = c.height = innerHeight, x = c.getContext('2d');
  const cols = ['#0f5e4a', '#b7892e', '#c62828', '#1565c0', '#6a1b9a', '#f9a825'];
  const ps = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * .5, r: 4 + Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)], vy: 2 + Math.random() * 3, vx: -1.5 + Math.random() * 3, a: Math.random() * 6, va: -.2 + Math.random() * .4 }));
  let t = 0; const tick = () => { x.clearRect(0, 0, W, H); ps.forEach(p => { p.y += p.vy; p.x += p.vx; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * .6); x.restore(); }); if (t++ < 200) requestAnimationFrame(tick); else c.remove(); };
  tick();
}

/* ================= الإعدادات ================= */
function settingsSheet() {
  const voices = ('speechSynthesis' in window) ? speechSynthesis.getVoices().filter(v => /^ar/i.test(v.lang)) : [];
  openSheet(`<h3>⚙️ الإعدادات</h3>
    <label class="fld"><span>الاسم في «إعداد:»</span><input id="sAuthor" value="${esc(ST.author)}"></label>
    <div class="set-row"><div class="lab">الطريقة الافتراضية</div><div class="seg"><button class="${ST.via === 'app' ? 'on' : ''}" data-act="setVia" data-v="app">📋 نسخ ولصق</button><button class="${ST.via === 'key' ? 'on' : ''}" data-act="setVia" data-v="key">⚡ تلقائي بمفتاح Gemini</button></div></div>
    <div class="aipick"><span>النسخ واللصق إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${AI().n} ▾</button></div>
    <label class="fld"><span>مفتاح Gemini API (للطريقة التلقائية)</span><input id="sKey" dir="ltr" value="${esc(ST.key)}" placeholder="AIza…"></label>
    <p class="hint" style="margin-top:-4px">من aistudio.google.com/apikey — إن كان عندك مفتاح في «مستخرج الفوائد» أو «مكتبتي الصوتية» أُخذ تلقائيًا.</p>
    <label class="fld"><span>النموذج</span><select id="sModel"><option value="auto">تلقائي: الأقوى المتاح، ثم الأسرع</option>${ST.model !== 'auto' ? `<option value="${esc(ST.model)}" selected>${esc(ST.model)}</option>` : ''}</select></label>
    <div class="row"><button class="btn" data-act="testKey">اختبار المفتاح وجلب النماذج</button></div>
    ${voices.length ? `<label class="fld"><span>صوت القراءة</span><select id="sVoice">${voices.map(v => `<option ${v.name === ST.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>` : ''}
    <div class="sheet-actions"><button class="btn primary" data-act="saveSettings">حفظ</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`);
}

/* ================= ترحيل المذكّرات القديمة ================= */
async function migrate(m) {
  if (m.v2) return;
  m.raw = (m.pages || []).map(p => ({ id: p.id || uid(), lesson: p.lesson, section: p.section, title: p.title, src: p.src, blocks: p.blocks, cont: p.cont }));
  let k = 0; (m.batches || []).forEach(b => { b.id = b.id || uid(); const n = b.n || 0; m.raw.slice(k, k + n).forEach(p => { p.batch = b.id; }); k += n; });
  m.v2 = 1; m.look = m.look || { d: 'classic', c: 'multi' };
  await relayout(m); await save(m);
}
