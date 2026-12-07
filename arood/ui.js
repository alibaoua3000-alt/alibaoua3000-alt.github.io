'use strict';
/* ================= الواجهات ================= */
let VIEW = { name: 'home', id: null };
function go(name, id) { VIEW = { name, id }; window.scrollTo(0, 0); render(); }
function render() { const m = VIEW.id && M(VIEW.id); if (VIEW.name === 'memo' && m) renderMemo(m); else renderHome(); }
const pc = m => { const t = totalUnits(m); return m.kind === 'web' ? (m.slides.length ? 100 : 0) : t ? Math.round((m.cursor || 0) / t * 100) : 0; };
function renderHome() {
  VIEW = { name: 'home', id: null };
  const list = MEMOS.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const tot = MEMOS.reduce((s, m) => s + (m.slides || []).length, 0);
  $('#app').innerHTML = `<div class="top"><div class="grow"><h1>صانع العروض</h1><div class="sub">عروض PowerPoint للدروس والمحاضرات — من أيّ مصدر</div></div><button class="icon-btn" data-act="settings" aria-label="الإعدادات">⚙️</button></div>
  <div class="hero"><div class="hero-in"><h2>درسك… عرضٌ جاهز للإلقاء</h2><p>من كتاب أو درس يوتيوب أو تسجيل صوتي أو مقال أو ملف وورد: شرائح منوّعة (تقسيمات، مقارنات، جداول، أدلة، مراحل) بتصميم تختاره، مع <b>ملاحظات المحاضر</b> تحت كل شريحة، ثم ملف PowerPoint قابل للتعديل.</p>
  ${tot ? `<div class="hero-st"><span><b>${AR(MEMOS.length)}</b> عرض</span><span><b>${AR(tot)}</b> شريحة</span></div>` : ''}</div><div class="hero-sl">${heroDemo()}</div></div>
  <button class="add big" data-act="newLink"><span class="ai">🔗</span><span><b>من رابط</b><small>يوتيوب · أرشيف · ملف MP3 · مقال · إسلام ويب · أي موقع</small></span></button>
  <div class="add-grid">
    <button class="add" data-act="newFile" data-k="pdf"><span class="ai">📕</span><span><b>كتاب PDF</b><small>من جهازك</small></span></button>
    <button class="add" data-act="newFile" data-k="doc"><span class="ai">📝</span><span><b>ملف وورد أو نص</b><small>docx · txt</small></span></button>
    <button class="add" data-act="newFile" data-k="audio"><span class="ai">🎧</span><span><b>ملف صوتي أو مرئي</b><small>mp3 · m4a · mp4</small></span></button>
    <button class="add" data-act="newFile" data-k="images"><span class="ai">📸</span><span><b>صور صفحات</b><small>كتاب أو كرّاس</small></span></button>
    <button class="add wide" data-act="newFile" data-k="paste"><span class="ai">✍️</span><span><b>الصق نصًّا</b><small>تفريغ درس، مقال، رؤوس أقلام المحاضرة…</small></span></button>
  </div>
  ${list.length ? `<div class="section-h">عروضي <small>${AR(list.length)}</small></div>
  ${list.map(m => { const k = KINDS[m.kind] || KINDS.pdf, p = pc(m); return `<div class="bk" data-act="open" data-id="${m.id}"><div class="cv" style="background:${(PALS[lookOf(m).c] || PALS.green).a}">${k.icon}</div><div class="mn"><div class="tt">${esc(m.title)}</div><div class="mt">${k.label} · ${AR((m.slides || []).length)} شريحة · ${DENS[m.density].label}</div><div class="bar"><i style="width:${p}%"></i></div></div></div>`; }).join('')}`
  : `<div class="card hint" style="text-align:center;margin-top:16px">لا توجد عروض بعد. ابدأ من أحد الأزرار في الأعلى ✨</div>`}`;
}
function heroDemo() {
  const dk = { title: 'أشراط الساعة', short: 'أشراط الساعة', by: ST.author, look: { d: 'info', c: 'teal' } };
  const s = { t: 'tree', title: 'أقسام أشراط الساعة', root: 'أشراط الساعة', kids: [{ k: 'الصغرى', d: 'تتقدّم الساعة بزمن طويل' }, { k: 'الكبرى', d: 'أمور عظام قرب قيامها' }, { k: 'المتوسطة', d: 'عند بعض أهل العلم' }], sec: 1 };
  return `<div class="sv" style="width:300px;height:169px"><div class="sc" style="transform:scale(${300 / 1280})">${slideHTML(dk, s, 3)}</div></div>`;
}

let ZOOM = 1, OBS = null;
function slideW() { return Math.min(document.documentElement.clientWidth - 32, 760) * ZOOM; }
function svHTML(i, W, extra) { const H = Math.round(W * 720 / 1280); return `<div class="sv" data-i="${i}" style="width:${W}px;height:${H}px"><div class="sc" style="transform:scale(${W / 1280})"></div>${extra || ''}</div>`; }
function fillSlide(el, dk) {
  const i = +el.dataset.i, all = deckSlides(dk); if (!all[i]) return;
  el.querySelector('.sc').innerHTML = slideHTML(dk, all[i], i + 1); el.dataset.done = 1;
}
function lazySlides(dk) {
  if (OBS) OBS.disconnect();
  OBS = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.dataset.done) fillSlide(e.target, dk); }), { rootMargin: '600px 0px' });
  $$('.sv[data-i]').forEach(el => OBS.observe(el));
}
const TYPE_N = { section: 'فاصل باب', bullets: 'نقاط', cards: 'بطاقات', tree: 'تقسيم', compare: 'مقارنة', steps: 'مراحل', table: 'جدول', verse: 'دليل', quote: 'قول', question: 'سؤال', summary: 'خلاصة', text: 'نص', cover: 'الغلاف', end: 'الختام' };
function renderMemo(dk, keepScroll) {
  VIEW = { name: 'memo', id: dk.id };
  const y = window.scrollY, t = totalUnits(dk), p = pc(dk), K = KINDS[dk.kind];
  const nb = nextBatch(dk, ST.via === 'key' ? 'key' : 'app'), W = slideW(), all = deckSlides(dk);
  const L = lookOf(dk), dn = (DESIGNS.concat(MIXES).find(d => d.id === L.d) || {}).name, cn = L.c === 'multi' ? 'ألوان متعدّدة' : (PALS[L.c] || {}).name;
  $('#app').innerHTML = `<div class="top"><button class="icon-btn" data-act="home" aria-label="رجوع">→</button><div class="grow"><h1>${esc(dk.title)}</h1><div class="sub">${K.icon} ${K.label} · ${DENS[dk.density].label} · ${esc(dn)} · ${esc(cn)}</div></div><button class="icon-btn" data-act="memoMenu" aria-label="خيارات">⋯</button></div>
  <div class="card"><div class="stat"><span>الشرائح: <b>${AR(dk.slides.length)}</b>${estPages(dk) ? ` من نحو ${AR(estPages(dk))}` : ''}</span>${dk.kind !== 'web' ? `<span>المنجز: <b>${t ? AR(p) + '٪' : '—'}</b>${t ? ` (${K.unit} ${AR(dk.cursor || 0)} من ${AR(t)})` : ''}</span>` : ''}</div><div class="bar"><i style="width:${p}%"></i></div>
  <div class="set-row" style="margin-bottom:0"><div class="seg"><button class="${ST.via === 'app' ? 'on' : ''}" data-act="setVia" data-v="app">📋 نسخ ولصق</button><button class="${ST.via === 'key' ? 'on' : ''}" data-act="setVia" data-v="key">⚡ تلقائي بمفتاح Gemini</button></div>
  ${ST.via === 'app' ? `<div class="aipick"><span>يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${AI().n} ▾</button>${aiCan(dk.kind) ? '' : `<span class="aiwarn">⚠️ ${AI().n} ${AI_NEED[dk.kind] || ''}</span>`}</div>` : ''}</div></div>
  <div class="tools">
    <button class="btn primary" data-act="genNext" ${nb ? '' : 'disabled'}><span>▶</span>${dk.slides.length ? 'الجزء التالي' : 'ابدأ التوليد'}</button>
    <button class="btn" data-act="genAll" ${nb && ST.via === 'key' && dk.kind !== 'web' ? '' : 'disabled'}><span>⏩</span>توليد الكل</button>
    <button class="btn gold" data-act="export" ${dk.slides.length ? '' : 'disabled'}><span>⬇</span>PowerPoint</button>
  </div>
  <div class="xtools">
    <button data-act="design"><span>🎨</span>التصميم</button>
    <button data-act="present" ${dk.slides.length ? '' : 'disabled'}><span>📽️</span>اعرض الآن</button>
    <button data-act="review" ${dk.slides.length > 3 ? '' : 'disabled'}><span>🧭</span>شرائح المراجعة</button>
    <button data-act="addSlide"><span>➕</span>شريحة جديدة</button>
    <button data-act="toggleNotes"><span>🗒️</span>${ST.showNotes === false ? 'أظهر الملاحظات' : 'أخفِ الملاحظات'}</button>
    <button data-act="slideImg" data-i="0" ${dk.slides.length ? '' : 'disabled'}><span>🖼️</span>صورة للنشر</button>
  </div>
  ${!nb && dk.slides.length ? '<div class="banner ok">اكتمل العرض ✓ صدّره PowerPoint، أو أضف «شرائح المراجعة»، أو اعرضه الآن.</div>' : ''}
  ${ST.via === 'key' && !ST.key ? '<div class="banner">الطريقة التلقائية تحتاج مفتاح Gemini — أضفه من ⚙️، أو اختر «نسخ ولصق».</div>' : ''}
  <div class="row" style="justify-content:center;margin:6px 0 12px"><button class="btn sm" data-act="zoom" data-v="-1">－</button><span class="hint" style="margin:0">حجم العرض</span><button class="btn sm" data-act="zoom" data-v="1">＋</button></div>
  <div id="slides">${all.map((s, i) => `<div class="sbox">${svHTML(i, W, `<div class="pt"><button data-act="slMenu" data-i="${i}">⋯</button></div>`)}<div class="scap"><b>${AR(i + 1)}</b> <span class="ty">${TYPE_N[s.t] || ''}</span>${s.src ? ` <small>${esc(s.src)}</small>` : ''}</div>${s.note && ST.showNotes !== false ? `<div class="snote">🗒️ ${esc(plainT(s.note))}</div>` : ''}</div>`).join('')}</div>
  ${dk.slides.length ? '' : `<div class="card hint" style="text-align:center">اضغط «ابدأ التوليد» لتُصمَّم أول دفعة من الشرائح.${estPages(dk) ? `<br>المتوقّع نحو ${AR(estPages(dk))} شريحة للمصدر كاملًا.` : ''}</div>`}`;
  lazySlides(dk);
  if (keepScroll) window.scrollTo(0, y);
}

/* ================= التصميم والخط ================= */
function designSheet(dk) {
  const L = lookOf(dk), sample = dk.slides.find(s => ['tree', 'cards', 'bullets', 'compare'].includes(s.t)) || { t: 'cards', title: 'معاينة التصميم', items: [{ k: 'التعريف', d: 'شرح قصير للمعاينة' }, { k: 'الحكم', d: 'شرح آخر' }, { k: 'الدليل', d: 'نص الدليل' }], sec: 1 };
  const W = Math.min(165, (document.documentElement.clientWidth - 62) / 2), H = Math.round(W * 720 / 1280);
  const prev = d => { const tmp = Object.assign({}, dk, { look: { d, c: L.c } }); return slideHTML(tmp, sample, 4); };
  openSheet(`<h3>🎨 تصميم العرض</h3><p class="hint" style="margin-top:-6px">اختر التصميم واللون والخط؛ يتغيّر العرض كله فورًا، والملف المصدَّر مثله تمامًا.</p>
    <div class="dgrid">${DESIGNS.concat(MIXES).map(d => `<button class="dsg ${L.d === d.id ? 'on' : ''}" data-act="pickDesign" data-v="${d.id}"><div class="dpv" style="width:${W}px;height:${H}px"><div class="sc" style="transform:scale(${W / 1280})">${prev(d.id === 'mixS' ? 'split' : d.id)}</div>${d.id === 'mixS' ? '<span class="mixb">🔀</span>' : ''}</div><b>${d.ic} ${d.name}</b></button>`).join('')}</div>
    <div class="set-row"><div class="lab">الألوان</div><div class="pals"><button class="pal ${L.c === 'multi' ? 'on' : ''}" data-act="pickPal" data-v="multi" style="background:conic-gradient(#0f5e4a,#8e1b1b,#123c7a,#4a1f74,#c9a227,#0f5e4a)" title="متعدّدة"></button>${Object.entries(PALS).map(([k, p]) => `<button class="pal ${L.c === k ? 'on' : ''}" data-act="pickPal" data-v="${k}" style="background:linear-gradient(135deg,${p.a} 55%,${p.a2} 55%)" title="${p.name}"></button>`).join('')}</div>
    <p class="hint">${L.c === 'multi' ? 'ألوان متعدّدة: كل باب بلون.' : 'اللون: ' + PALS[L.c].name}</p></div>
    <div class="set-row"><div class="lab">خط PowerPoint</div><div class="seg">${Object.entries(FONTS).map(([k, f]) => `<button class="${FONT() === k ? 'on' : ''}" data-act="pickFont" data-v="${k}">${esc(f.name)}</button>`).join('')}</div>
    <p class="hint">Arial موجود في كل الأجهزة (آيفون وحاسوب). Sakkal Majalla وTraditional Arabic أجمل للنصوص الشرعية لكنهما في ويندوز فقط.</p></div>
    <label class="chk"><input type="checkbox" id="lookDefault"> اجعله التصميم الافتراضي للعروض الجديدة</label>
    <div class="sheet-actions"><button class="btn primary" data-act="closeSheet">تمّ</button></div>`);
}
function applyLook(dk, patch) {
  dk.look = Object.assign(lookOf(dk), patch);
  if ($('#lookDefault') && $('#lookDefault').checked) { ST.look = clone(dk.look); saveST(); }
  save(dk); renderMemo(dk, true); designSheet(dk);
}

/* ================= التصدير ================= */
function exportSheet(dk) {
  openSheet(`<h3>⬇ تصدير العرض</h3><p class="hint" style="margin-top:-6px">${AR(deckSlides(dk).length)} شريحة (مع الغلاف والختام).</p>
    <div class="exo"><b>📊 ملف PowerPoint (.pptx)</b><small>قابل للتعديل كاملًا: كل نص وشكل يمكنك تحريكه وتغييره، وملاحظات المحاضر داخل الملف تحت كل شريحة. يُفتح في PowerPoint وKeynote وGoogle Slides.</small><button class="btn primary block" data-act="doPPTX">صنع ملف PowerPoint</button></div>
    <div class="exo"><b>📄 ملف PDF</b><small>للطباعة أو الإرسال للطلاب.</small><div class="seg" id="pdfQ"><button class="on" data-act="pickOne" data-v="mid">عادي</button><button data-act="pickOne" data-v="hi">عالي الجودة</button></div><button class="btn block" style="margin-top:8px" data-act="doSlidesPDF">صنع ملف PDF</button></div>
    <div class="exo"><b>🗒️ ورقة المحاضر (وورد)</b><small>كل شريحة بعنوانها ومحتواها وملاحظاتها، لتطبعها وتحضّر بها.</small><button class="btn block" data-act="doNotes">تنزيل ورقة المحاضر</button></div>`);
}
async function doPPTX(dk) {
  closeSheet(); let blob = null;
  await task('يصنع ملف PowerPoint…', async (signal, say) => { blob = await buildPPTX(dk, (i, n) => say(`الشريحة ${AR(i)} من ${AR(n)}`, i / n * 100)); });
  if (blob) fileReady(new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }), fname(dk, 'pptx'));
}
async function doSlidesPDF(dk) {
  const q = ($('#pdfQ .on') || { dataset: { v: 'mid' } }).dataset.v; closeSheet(); let bytes = null;
  await task('يصنع ملف PDF…', async (signal, say) => { bytes = await buildSlidesPDF(dk, q, (i, n) => say(`الشريحة ${AR(i)} من ${AR(n)}`, i / n * 100), signal); });
  if (bytes) fileReady(new Blob([bytes], { type: 'application/pdf' }), fname(dk, 'pdf'));
}
function notesDoc(dk) {
  const body = dk.slides.map((s, i) => `${s.t === 'section' ? `<h2>${esc(s.title)}</h2>` : ''}<div class="s"><h3>الشريحة ${AR(i + 2)}: ${esc(s.title || TYPE_N[s.t])}</h3><p class="c">${esc(slideText(s)).replace(/\n/g, '<br>')}</p>${s.note ? `<p class="n"><b>🗒️ ما أقوله:</b> ${esc(plainT(s.note))}</p>` : ''}${s.src ? `<p class="r">المصدر: ${esc(s.src)}</p>` : ''}</div>`).join('');
  const css = 'body{direction:rtl;font-family:"Traditional Arabic","Sakkal Majalla",serif;font-size:16pt;line-height:1.6}h1{text-align:center;color:#0f5e4a}h2{background:#0f5e4a;color:#fff;padding:3px 10px}h3{color:#7a1f1f;border-bottom:1px solid #c9a227;margin-bottom:4px}.c{color:#333}.n{background:#fff8e1;border-right:5px solid #f9a825;padding:4px 8px}.r{font-size:11pt;color:#888}';
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>${css}</style></head><body dir="rtl"><h1>ورقة المحاضر: ${esc(dk.title)}</h1><p style="text-align:center">إعداد: ${esc(dk.by || ST.author)}</p>${body}</body></html>`;
}
async function slideImage(dk, i) {
  let blob = null; const all = deckSlides(dk);
  await task('يصنع صورة الشريحة…', async () => { const c = await snapSlide(slideHTML(dk, all[i], i + 1), 2); blob = await canvasBlob(c, 'image/png'); });
  if (blob) fileReady(blob, S(all[i].title || dk.title).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 50) + '.png');
}

/* ================= العرض المباشر (وضع المحاضر) ================= */
let PRES = null;
function openPresent(dk, start) {
  PRES = { dk, i: Math.max(0, start || 0), all: deckSlides(dk), notes: !!ST.presNotes };
  $('#pres').classList.remove('hidden'); document.body.style.overflow = 'hidden'; presDraw();
  try { const ov = $('#pres'); if (ov.requestFullscreen && !isIOS()) ov.requestFullscreen().catch(() => {}); } catch (e) {}
}
function presDraw() {
  if (!PRES) return;
  const n = PRES.all.length; PRES.i = Math.max(0, Math.min(n - 1, PRES.i));
  const s = PRES.all[PRES.i], noteOn = PRES.notes && s.note;
  $('#pres').classList.toggle('withnotes', !!PRES.notes);
  const vw = window.innerWidth, vh = window.innerHeight - 58 - (PRES.notes ? Math.min(220, window.innerHeight * 0.3) : 0), sc = Math.min(vw / 1280, vh / 720);
  $('#presStage').innerHTML = `<div class="pst" style="width:${1280 * sc}px;height:${720 * sc}px"><div class="sc" style="transform:scale(${sc})">${slideHTML(PRES.dk, s, PRES.i + 1)}</div></div>`;
  $('#presNotes').innerHTML = PRES.notes ? (noteOn ? `🗒️ ${esc(plainT(s.note))}` : '<span style="opacity:.5">لا ملاحظات لهذه الشريحة</span>') : '';
  $('#presN').textContent = `${AR(PRES.i + 1)} / ${AR(n)}`;
  $('#presBar').style.width = ((PRES.i + 1) / n * 100) + '%';
  $('#presNt').classList.toggle('on', !!PRES.notes);
}
function presMove(d) { if (!PRES) return; PRES.i += d; presDraw(); }
function closePresent() { PRES = null; stopSpeak(); $('#pres').classList.add('hidden'); document.body.style.overflow = ''; try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} }

/* ================= محرّر الشريحة ================= */
const EDIT_HELP = {
  bullets: 'كل نقطة في سطر', summary: 'كل نقطة في سطر', cards: 'كل بطاقة في سطر: العنوان: الشرح', steps: 'كل مرحلة في سطر: العنوان: الشرح',
  tree: 'كل قسم في سطر: القسم: شرحه', table: 'كل صف في سطر، وافصل الخانات بـ |  — السطر الأول رؤوس الأعمدة',
  compare: 'اكتب: ## العنوان الأول ثم نقاطه سطرًا سطرًا، ثم ## العنوان الثاني ثم نقاطه'
};
function itemsToText(s) {
  if (s.t === 'bullets' || s.t === 'summary') return (s.items || []).join('\n');
  if (s.t === 'cards' || s.t === 'steps') return (s.items || []).map(x => (x.k ? x.k + ': ' : '') + x.d).join('\n');
  if (s.t === 'tree') return (s.kids || []).map(x => x.k + ': ' + x.d).join('\n');
  if (s.t === 'table') return [(s.head || []).join(' | ')].concat((s.rows || []).map(r => r.join(' | '))).join('\n');
  if (s.t === 'compare') return `## ${s.a.k}\n${s.a.items.join('\n')}\n## ${s.b.k}\n${s.b.items.join('\n')}`;
  return '';
}
function textToSlide(t, title, x, sx, items, note) {
  const lines = items.split('\n').map(l => l.trim()).filter(Boolean), kd = l => { const i = l.search(/[:：]/); return i > 0 ? { k: l.slice(0, i).trim(), d: l.slice(i + 1).trim() } : { k: l, d: '' }; };
  const s = { t, title, note };
  if (t === 'bullets' || t === 'summary') s.items = lines;
  else if (t === 'cards' || t === 'steps') s.items = lines.map(kd);
  else if (t === 'tree') { s.root = x; s.kids = lines.map(kd); }
  else if (t === 'table') { const rows = lines.map(l => l.split('|').map(c => c.trim())); s.head = rows.shift() || []; s.rows = rows; }
  else if (t === 'compare') { const parts = items.split(/^##\s*/m).filter(p => p.trim()).map(p => { const ls = p.split('\n').map(l => l.trim()).filter(Boolean); return { k: ls.shift() || '', items: ls }; }); s.a = parts[0] || { k: '', items: [] }; s.b = parts[1] || { k: '', items: [] }; }
  else { s.x = x; if (sx) s.s = sx; }
  return s;
}
function editSheet(dk, i, isNew) {
  const s = isNew ? { t: 'bullets', title: '', items: [] } : dk.slides[i];
  const t = s.t, hasItems = ['bullets', 'summary', 'cards', 'steps', 'tree', 'table', 'compare'].includes(t);
  openSheet(`<h3>${isNew ? '➕ شريحة جديدة' : '✏️ تعديل الشريحة ' + AR(i + 2)}</h3>
    <label class="fld"><span>نوع الشريحة</span><select id="eT" data-in="etype">${STYPES.map(k => `<option value="${k}" ${k === t ? 'selected' : ''}>${TYPE_N[k]}</option>`).join('')}</select></label>
    <label class="fld"><span>العنوان</span><input id="eTitle" value="${esc(s.title || '')}"></label>
    <label class="fld ${['tree', 'verse', 'quote', 'question', 'text', 'section'].includes(t) ? '' : 'hidden'}" id="eXw"><span>${t === 'tree' ? 'المقسوم (أعلى الشجرة)' : t === 'section' ? 'سطر تعريفي' : 'النص'}</span><textarea id="eX" rows="3">${esc(t === 'tree' ? s.root || '' : s.x || '')}</textarea></label>
    <label class="fld ${['verse', 'quote'].includes(t) ? '' : 'hidden'}" id="eSw"><span>المصدر / القائل</span><input id="eS" value="${esc(s.s || '')}"></label>
    <label class="fld ${hasItems ? '' : 'hidden'}" id="eIw"><span id="eIh">${EDIT_HELP[t] || ''}</span><textarea id="eI" rows="6">${esc(itemsToText(s))}</textarea></label>
    <label class="fld"><span>🗒️ ملاحظات المحاضر</span><textarea id="eN" rows="3">${esc(s.note || '')}</textarea></label>
    <p class="hint">للتغميق ضع الكلمة بين ** **، وللتمييز بلون العرض بين == ==.</p>
    <div class="sheet-actions"><button class="btn primary" data-act="saveEdit" data-i="${isNew ? -1 : i}">حفظ</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
}
async function saveEdit(dk, i) {
  const t = $('#eT').value, raw = textToSlide(t, $('#eTitle').value.trim(), $('#eX').value.trim(), $('#eS').value.trim(), $('#eI').value, $('#eN').value.trim());
  const n = normSlide(raw); if (!n) { toast('الشريحة فارغة — أكمل محتواها'); return; }
  if (i < 0) { n.id = uid(); n.manual = 1; dk.slides.push(n); } else { const old = dk.slides[i]; Object.assign(n, { id: old.id, batch: old.batch, extra: old.extra, src: old.src }); dk.slides[i] = n; }
  renumberSecs(dk); await save(dk); closeSheet(); renderMemo(dk, true); toast('حُفظت الشريحة ✓');
}
