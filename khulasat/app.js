'use strict';
/* ================= الحالة ================= */
let VIEW = { tab: 'new', id: null };
let EDIT = false, CTRL = null, APP = null, LIBSEL = null;
if (!ST.seeded) { const have = new Set(ITEMS.map(x => x.id)); SEED.forEach(x => { if (!have.has(x.id)) ITEMS.push(x); }); ST.seeded = 1; saveAll(true); }
const optsNow = () => ({ kind: ST.kind, nSec: +ST.nSec, nIdeas: +ST.nIdeas, tash: ST.tash, evid: !!ST.evid, look: ST.look.th, extra: ST.extra });

function busy(on, t, s) { $('#busy').classList.toggle('hidden', !on); if (t) $('#busyT').textContent = t; $('#busyS').textContent = s || ''; }
async function task(title, fn) {
  CTRL = new AbortController(); busy(true, title);
  try { return await fn(CTRL.signal, s => busy(true, title, s)); }
  catch (e) { if (e.code !== 'abort') showErr(e); return null; }
  finally { busy(false); CTRL = null; }
}
function showErr(e) {
  const quota = ['quota', 'busy', 'nokey', 'key'].includes(e.code);
  openSheet(`<h3>⚠️ لم يكتمل</h3><div class="err">${esc(e.message || 'حدث خطأ')}</div>
  ${quota ? `<p class="hint">تستطيع الآن استعمال طريقة «نسخ ولصق» فتعمل باشتراكك في ${esc(AI().n)} دون مفتاح.</p><button class="btn primary big" data-act="switchApp">📋 استعمل «نسخ ولصق»</button>` : ''}
  <div class="row" style="margin-top:10px"><button class="btn" data-act="closeSheet">حسنًا</button></div>`);
}

/* ================= أجزاء الواجهة المشتركة ================= */
const seg = (k, list, cur) => `<div class="seg">${list.map(([v, n]) => `<button data-act="set" data-k="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
function themePicker(cur, act) {
  const sw = k => { const T = THEMES[k]; return `<div class="sw" style="background:${T.hb || T.base}">${T.pal.slice(0, 4).map(c => `<i style="background:${c}"></i>`).join('')}<span style="color:${T.hb ? T.t1 : T.t2};font-family:'${T.tf}'">أ ب ت</span></div>`; };
  return `<div class="themes">${THEME_KEYS.map(k => `<button class="th${cur === k ? ' on' : ''}" data-act="${act}" data-v="${k}">${sw(k)}${THEMES[k].n}</button>`).join('')}
  <button class="th${cur === 'mix' ? ' on' : ''}" data-act="${act}" data-v="mix"><div class="sw" style="background:linear-gradient(90deg,#fbf7ee,#0e1a2b,#f2e6c9,#22362c)"><span style="color:#c8357c">🎲</span></div>منوّع</button>
  <button class="th${cur === 'ai' ? ' on' : ''}" data-act="${act}" data-v="ai"><div class="sw" style="background:linear-gradient(135deg,#ffe5ec,#e3f0ff)"><span style="color:#7b4fb3">🤖</span></div>يختاره الذكاء</button></div>`;
}
const fontSel = (id, list, cur, auto) => `<select class="in" id="${id}"><option value="">${auto}</option>${list.map(f => `<option value="${esc(f)}"${f === cur ? ' selected' : ''} style="font-family:'${esc(f)}'">${esc(f)}</option>`).join('')}</select>`;
function optionsBlock() {
  return `<details class="opts"${ST._openOpts ? ' open' : ''} data-k="_openOpts"><summary>خيارات التلخيص</summary>
  <span class="lbl">عدد المحاور</span>${seg('nSec', [[4, '٤'], [6, '٦'], [8, '٨']], ST.nSec)}
  <span class="lbl">عدد الأفكار في الأسفل</span>${seg('nIdeas', [[6, '٦'], [9, '٩'], [12, '١٢'], [15, '١٥']], ST.nIdeas)}
  <span class="lbl">التشكيل</span>${seg('tash', [['none', 'بدون'], ['light', 'خفيف'], ['full', 'كامل']], ST.tash)}
  <span class="lbl">الأدلة</span>${seg('evid', [[1, 'مع الآيات والأحاديث'], [0, 'بلا إلزام']], ST.evid ? 1 : 0)}
  <span class="lbl">تعليمات إضافية للذكاء (اختياري)</span>
  <textarea class="in" id="extra" rows="2" placeholder="مثال: اجعل الأسلوب للشباب، وركّز على الجانب العملي">${esc(ST.extra)}</textarea>
  </details>`;
}
function designBlock() {
  return `<span class="lbl">التصميم</span>${themePicker(ST.look.th, 'lookTh')}
  <div class="grid2" style="margin-top:8px"><label><span class="lbl">خط العناوين</span>${fontSel('tfSel', TFONTS, ST.look.tf, 'خط التصميم')}</label>
  <label><span class="lbl">خط النص</span>${fontSel('bfSel', BFONTS, ST.look.bf, 'خط التصميم')}</label></div>`;
}
function viaBlock() {
  return `<span class="lbl">طريقة التلخيص</span>
  <div class="seg"><button data-act="set" data-k="via" data-v="key" class="${ST.via === 'key' ? 'on' : ''}">⚡ تلقائي (مفتاح Gemini)</button>
  <button data-act="set" data-k="via" data-v="app" class="${ST.via === 'app' ? 'on' : ''}">📋 نسخ ولصق</button></div>
  ${ST.via === 'app' ? `<div class="row" style="margin-top:8px"><span class="hint">يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${esc(AI().n)} ▾</button></div>` : !S(ST.key) ? `<p class="hint">لم تُضف مفتاح Gemini بعد. <button class="btn sm" data-act="settings">أضفه من الإعدادات</button></p>` : ''}`;
}

/* ================= صفحة: خلاصة جديدة ================= */
function renderNew() {
  const K = KINDS[ST.kind] || KINDS.book;
  const recent = ITEMS.slice().sort((a, b) => b.created - a.created).slice(0, 4);
  $('#app').innerHTML = `<section class="card">
  <h2>✨ ماذا تريد أن ألخّص؟</h2>
  ${seg('kind', Object.entries(KINDS).map(([k, v]) => [k, v.ic + ' ' + v.n]), ST.kind)}
  <span class="lbl">${ST.kind === 'book' ? 'عنوان الكتاب (ومؤلفه إن شئت)' : ST.kind === 'topic' ? 'عنوان الموضوع' : 'اسم العلَم'}</span>
  <input class="in" id="q" placeholder="${esc(K.ph)}" value="${esc(ST._q || '')}" autocomplete="off">
  ${optionsBlock()}
  ${designBlock()}
  ${viaBlock()}
  <div style="margin-top:14px"><button class="btn primary big" data-act="genOne">🪄 لخّص واصنع الورقة</button></div>
  <p class="hint" style="margin-top:8px">يبحث الذكاء عن ${ST.kind === 'book' ? 'الكتاب' : 'الموضوع'} ويلخّصه وحده، ثم تُبنى الورقة بالتصميم الذي اخترت، وتستطيع تغيير التصميم والخط وتعديل أي كلمة بعدها.</p>
  </section>
  ${recent.length ? `<div class="grp">🕘 آخر ما صنعت</div><div class="lib">${recent.map(libCard).join('')}</div>` : ''}`;
}

/* ================= التوليد ================= */
function newItem(q, kind, d, src, batch) {
  const it = { id: uid(), kind, q, data: d, look: clone(ST.look), created: Date.now(), batch: batch || '', src: src || [] };
  ITEMS.push(it); saveAll(true); return it;
}
async function genOne() {
  const q = S($('#q') && $('#q').value); if (!q) { toast('اكتب العنوان أولًا'); $('#q') && $('#q').focus(); return; }
  ST._q = ''; readExtra(); saveAll();
  const o = optsNow(), prompt = buildPrompt([q], o, ST.via === 'app');
  if (ST.via === 'app') {
    appSheet({ title: 'لخّص «' + q + '»', prompt, apply: txt => { const j = looseJSON(txt); if (!j) throw new AiError('الرد غير مكتمل أو غير مفهوم. انسخ صندوق الكود كاملًا.'); const { d, src } = normData(j.items ? j.items[0] : j, o); const it = newItem(q, o.kind, d, src); openItem(it.id); toast('صُنعت الورقة ✓'); } });
    return;
  }
  const it = await task('يبحث ويلخّص…', async (signal, say) => {
    say('قد يستغرق دقيقة');
    const j = await askAI(prompt, signal, s => say(s));
    const { d, src } = normData(j, o);
    return newItem(q, o.kind, d, src);
  });
  if (it) { openItem(it.id); toast('صُنعت الورقة ✓'); }
}
async function regen(id) {
  const it = IT(id); if (!it) return;
  const o = Object.assign(optsNow(), { kind: it.kind }), prompt = buildPrompt([it.q], o, ST.via === 'app');
  const put = (d, src) => { it.data = d; it.src = src; it.bad = ''; saveAll(true); openItem(it.id); toast('أُعيد التلخيص ✓'); };
  if (ST.via === 'app') { appSheet({ title: 'أعد تلخيص «' + it.q + '»', prompt, apply: txt => { const j = looseJSON(txt); if (!j) throw new AiError('الرد غير مفهوم.'); const r = normData(j.items ? j.items[0] : j, o); put(r.d, r.src); } }); return; }
  const r = await task('يعيد التلخيص…', async (signal, say) => normData(await askAI(prompt, signal, say), o));
  if (r) put(r.d, r.src);
}

/* ================= طريقة النسخ واللصق ================= */
function appSheet(o) {
  APP = o; const a = AI();
  openSheet(`<h3>📋 ${esc(o.title)}</h3>${o.sub ? `<p class="hint" style="margin-top:-6px">${o.sub}</p>` : ''}
  <div class="row"><span class="hint">يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${esc(a.n)} ▾</button></div>
  <div class="step"><b>١</b><div>انسخ التعليمات وافتح ${esc(a.n)}:<a class="btn primary" href="${a.u}" target="_blank" rel="noopener" data-act="appCopy">📋 انسخ التعليمات وافتح ${esc(a.n)}</a></div></div>
  <div class="step"><b>٢</b><div>في ${esc(a.n)}: الصق وأرسل${a.k === 'gemini' ? '' : ' (فعّل «البحث» إن وُجد)'}. انتظر اكتمال الرد ثم اضغط زر <b>النسخ</b> الذي في أعلى صندوق الكود.</div></div>
  <div class="step"><b>٣</b><div>ارجع إلى هنا واضغط:<button class="btn primary" data-act="appPaste">📥 الصق النتيجة</button></div></div>
  <textarea class="in" id="apIn" rows="3" dir="auto" placeholder="أو الصق الرد هنا بيدك ثم اضغط «إضافة»"></textarea>
  <div class="row" style="margin-top:8px"><button class="btn" data-act="appApply">إضافة</button><button class="btn" data-act="appCopyOnly">📋 انسخ التعليمات فقط</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`);
}
async function appApply(txt) {
  const o = APP; if (!o) { closeSheet(); return; }
  txt = S(txt); if (!txt) { toast('لم أجد نصًا. انسخ الرد أولًا', 3500); return; }
  try { closeSheet(); await o.apply(txt); APP = null; }
  catch (e) { toast(e.message || 'تعذّرت المعالجة', 4500); appSheet(o); }
}
function aiMenu(back) {
  openSheet(`<h3>🤖 أين تنسخ التعليمات؟</h3><p class="hint" style="margin-top:-6px">كلها لها نسخ مجانية. يُحفظ اختيارك.</p>
  <div class="ailist">${AIS.map(a => `<button class="aiopt${a.k === ST.ai ? ' on' : ''}" data-act="pickAI" data-v="${a.k}"><b>${a.k === ST.ai ? '✓ ' : ''}${esc(a.n)}</b><small>${esc(a.d)}</small></button>`).join('')}</div>
  <div class="row" style="margin-top:10px"><button class="btn" data-act="${back ? 'aiBack' : 'closeSheet'}">${back ? 'رجوع' : 'إغلاق'}</button></div>`);
}

/* ================= صفحة الورقة ================= */
function openItem(id) { VIEW = { tab: 'item', id }; EDIT = false; render(); window.scrollTo(0, 0); }
let RO = null;
async function mountPreview(box, it) {
  box.innerHTML = `<div class="scaler">${sheetHTML(it, { edit: EDIT })}</div>`;
  const sc = box.firstElementChild, ks = sc.firstElementChild;
  const fit = () => { fitTitles(ks); const s = box.clientWidth / 1150; sc.style.transform = `scale(${s})`; box.style.height = Math.ceil(ks.offsetHeight * s) + 'px'; };
  fit();
  if (EDIT) ks.querySelectorAll('[data-p]').forEach(el => { el.contentEditable = 'true'; el.spellcheck = false; });
  await fontsReady(lookOf(it)); fit();
  if (RO) RO.disconnect(); RO = new ResizeObserver(() => fit()); RO.observe(box);
}
function renderItem() {
  const it = IT(VIEW.id); if (!it) { VIEW = { tab: 'lib' }; render(); return; }
  const L = it.look || {};
  $('#app').innerHTML = `<div class="row" style="margin:6px 0"><button class="btn sm" data-act="back">→ رجوع</button><div style="flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.q)}</div></div>
  <div class="toolbar"><button class="btn primary" data-act="png">🖼️ احفظ الصورة</button><button class="btn" data-act="edit">${EDIT ? '✅ إنهاء التعديل' : '✏️ عدّل النص'}</button><button class="btn" data-act="design">🎨 التصميم</button></div>
  ${EDIT ? '<p class="hint">اضغط على أي نص في الورقة وعدّله، ثم اضغط «إنهاء التعديل».</p>' : ''}
  <div class="pv" id="pv"></div>
  <div class="toolbar"><button class="btn" data-act="regen">🔁 أعد التلخيص</button><button class="btn" data-act="copyTxt">📋 انسخ النص</button><button class="btn" data-act="del">🗑️ حذف</button></div>
  <div class="card" id="dsn" style="${ST._dsn ? '' : 'display:none'}"><h2>🎨 تصميم هذه الورقة</h2>${themePicker(L.th || ST.look.th, 'itTh')}
  <div class="grid2" style="margin-top:8px"><label><span class="lbl">خط العناوين</span>${fontSel('itTf', TFONTS, L.tf, 'خط التصميم')}</label><label><span class="lbl">خط النص</span>${fontSel('itBf', BFONTS, L.bf, 'خط التصميم')}</label></div>
  <div class="row" style="margin-top:10px"><button class="btn sm" data-act="lookAll">طبّق هذا التصميم على كل الدفعة</button></div></div>
  ${(it.src || []).length ? `<div class="card"><h2>🔗 المصادر التي رجع إليها الذكاء</h2>${it.src.map(s => `<div class="hint">• ${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t || s.u)}</a>` : esc(s.t)}</div>`).join('')}<p class="hint">راجع الورقة قبل نشرها؛ فالذكاء قد يخطئ.</p></div>` : '<p class="hint" style="text-align:center">راجع الورقة قبل نشرها؛ فالذكاء قد يخطئ في نسبة الأقوال والفصول.</p>'}`;
  mountPreview($('#pv'), it);
}
function setPath(o, p, v) { const ks = p.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]]; x[ks[ks.length - 1]] = v; }
function itemText(it) {
  const d = it.data, K = KINDS[it.kind] || KINDS.book;
  return [`${K.rib}: ${[d.t1, d.t2].filter(Boolean).join(' ')}${d.author ? ' — ' + d.author : ''}`, '', `${K.idea}: ${d.idea}`, `${K.kh}: ${d.khulasa}`, `تذكّر دائمًا: ${d.remember}`, '',
    `${d.sec || K.sec}:`, ...d.chapters.map((c, i) => `${i + 1}. ${c.t}\n${c.b.map(b => '- ' + b).join('\n')}${c.k ? '\n← ' + c.k : ''}`), '',
    ideasTitle(it.kind, d.ideas.length) + ':', ...d.ideas.map((x, i) => `${i + 1}. ${x[0]} ${x[1] || ''}`), '', d.note ? 'ملاحظة مهمة: ' + d.note : '', d.slogan ? '« ' + d.slogan + ' »' : ''].join('\n').trim();
}

/* ================= حفظ الصور ================= */
let LASTURLS = [];
function freeUrls() { LASTURLS.forEach(u => URL.revokeObjectURL(u)); LASTURLS = []; }
async function savePNG(id) {
  const it = IT(id); if (!it) return;
  const blob = await task('يصنع الصورة…', async () => makePNG(it)); if (!blob) return;
  freeUrls(); const u = URL.createObjectURL(blob); LASTURLS.push(u);
  OUT = [{ blob, name: safeName(it.q) + '.png' }];
  openSheet(`<h3>🖼️ الصورة جاهزة</h3>
  <div class="row"><button class="btn primary" data-act="shareOut">📤 حفظ في الصور / مشاركة</button><a class="btn" href="${u}" download="${esc(OUT[0].name)}">⬇️ تنزيل</a></div>
  <p class="hint">على الآيفون: اضغط «حفظ في الصور»، أو اضغط مطولًا على الصورة ثم «إضافة إلى الصور».</p>
  <img class="outimg" src="${u}" alt="">`);
}
let OUT = [];
async function shareOut() {
  if (!OUT.length) return;
  const files = OUT.map(o => new File([o.blob], o.name, { type: 'image/png' }));
  try {
    if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  if (files.length === 1) { const a = document.createElement('a'); a.href = URL.createObjectURL(files[0]); a.download = files[0].name; a.click(); }
  else zipOut();
}
async function zipOut() {
  if (!OUT.length) return;
  await need('zip'); const z = new JSZip(); OUT.forEach((o, i) => z.file(o.name, o.blob));
  const b = await z.generateAsync({ type: 'blob' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = safeName(OUT._name || 'خلاصات الكتب') + '.zip'; a.click();
}
async function saveMany(ids, name) {
  ids = ids.filter(id => IT(id) && !IT(id).bad); if (!ids.length) { toast('لا توجد أوراق جاهزة'); return; }
  const res = await task('يصنع الصور…', async (signal, say) => {
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      if (signal.aborted) break;
      const it = IT(ids[i]); say(`${AR(i + 1)} من ${AR(ids.length)}: ${it.q}`);
      try { out.push({ blob: await makePNG(it), name: `${String(i + 1).padStart(2, '0')} - ${safeName(it.q)}.png` }); } catch (e) {}
      await sleep(30);
    }
    return out;
  });
  if (!res || !res.length) return;
  OUT = res; OUT._name = name; freeUrls();
  const thumbs = res.slice(0, 40).map(o => { const u = URL.createObjectURL(o.blob); LASTURLS.push(u); return `<img src="${u}" alt="" style="width:31%;border-radius:6px;box-shadow:var(--shadow)">`; }).join('');
  openSheet(`<h3>🖼️ ${AR(res.length)} صورة جاهزة</h3>
  <div class="row"><button class="btn primary" data-act="shareOut">📤 حفظ الكل في الصور</button><button class="btn" data-act="zipOut">🗜️ تنزيل ملف ZIP</button></div>
  <p class="hint">على الآيفون: «حفظ الكل في الصور» ثم «حفظ ${AR(res.length)} صور». وعلى الحاسوب: ملف ZIP.</p>
  <div style="display:flex;flex-wrap:wrap;gap:3.5%;row-gap:8px">${thumbs}</div>`);
}

/* ================= صفحة: الدفعة ================= */
function renderBatch() {
  const B = ST.bq;
  const done = B ? B.list.filter(x => x.s === 'ok').length : 0;
  $('#app').innerHTML = `<section class="card"><h2>📚 دفعة كاملة (٢٠ ورقة أو أكثر)</h2>
  ${seg('kind', Object.entries(KINDS).map(([k, v]) => [k, v.ic + ' ' + v.n]), ST.kind)}
  <span class="lbl">💡 اقترح عليّ العناوين في مجال:</span>
  <div class="row"><input class="in" id="cat" style="flex:1" placeholder="${ST.kind === 'book' ? 'مثال: السيرة النبوية، خصائص النبي ﷺ، الرقائق، العقيدة' : ST.kind === 'topic' ? 'مثال: عيوب النفس، الأخلاق، إدارة الوقت' : 'مثال: الصحابة، أئمة المالكية'}" value="${esc(ST._cat || '')}">
  <select class="in" id="catN" style="width:90px">${[10, 20, 30].map(n => `<option value="${n}"${n === (ST._catN || 20) ? ' selected' : ''}>${AR(n)}</option>`).join('')}</select>
  <button class="btn" data-act="suggest">اقترح</button></div>
  <span class="lbl">العناوين (عنوان في كل سطر)</span>
  <textarea class="in" id="ql" rows="7" placeholder="الوسائل المفيدة للحياة السعيدة — السعدي&#10;صيد الخاطر — ابن الجوزي&#10;…">${esc(ST._ql || '')}</textarea>
  <span class="lbl">اسم الدفعة</span><input class="in" id="bname" value="${esc(ST._bname || '')}" placeholder="مثال: الدفعة ٢ — السيرة النبوية">
  ${optionsBlock()}
  ${designBlock()}
  ${viaBlock()}
  <div style="margin-top:14px"><button class="btn primary big" data-act="startBatch">🚀 ابدأ الدفعة</button></div>
  <p class="hint">${ST.via === 'app' ? 'في «نسخ ولصق» تُرسل العناوين ثلاثةً ثلاثة، فتنسخ وتلصق مرات قليلة.' : 'يلخّص الكتب واحدًا بعد واحد وحده، وتستطيع إيقافه ثم إكماله متى شئت.'}</p></section>
  ${B ? `<section class="card"><h2>⏳ ${esc(B.name)}</h2><div class="bar"><i style="width:${B.list.length ? done / B.list.length * 100 : 0}%"></i></div>
  <div class="hint">${AR(done)} من ${AR(B.list.length)} جاهزة</div>
  <div class="row" style="margin-top:10px">${B.list.some(x => x.s !== 'ok') ? `<button class="btn primary" data-act="runBatch">▶️ ${done ? 'أكمل' : 'ابدأ'}</button>` : ''}
  ${done ? `<button class="btn" data-act="batchPNG">🖼️ صور الدفعة</button><button class="btn" data-act="batchLib">🗂️ افتحها في المكتبة</button>` : ''}<button class="btn" data-act="clearBatch">✖️ إغلاق القائمة</button></div>
  <ul class="qlist">${B.list.map((x, i) => `<li><span class="s">${x.s === 'ok' ? '✅' : x.s === 'err' ? '⚠️' : x.s === 'run' ? '⏳' : '▫️'}</span><span class="t">${esc(x.q)}${x.e ? `<br><small>${esc(x.e)}</small>` : ''}</span>${x.id ? `<button class="btn sm" data-act="open" data-v="${x.id}">فتح</button>` : ''}</li>`).join('')}</ul></section>` : ''}`;
}
async function suggest() {
  const cat = S($('#cat').value), n = +$('#catN').value; if (!cat) { toast('اكتب المجال أولًا'); return; }
  ST._cat = cat; ST._catN = n; readBatchForm();
  const have = ITEMS.map(x => x.q).concat(S(ST._ql).split('\n').map(S).filter(Boolean));
  const put = j => { const arr = (j && (j.items || j)) || []; const lines = (Array.isArray(arr) ? arr : []).map(x => typeof x === 'string' ? x : [S(x.q || x.title), S(x.author)].filter(Boolean).join(' — ')).filter(Boolean); if (!lines.length) throw new AiError('لم تصل عناوين.'); ST._ql = [S(ST._ql), ...lines].filter(Boolean).join('\n'); if (!S(ST._bname)) ST._bname = cat; saveAll(); renderBatch(); toast(`أُضيف ${AR(lines.length)} عنوانًا ✓ راجعها واحذف ما لا تريد`, 4000); };
  const p = suggestPrompt(cat, n, ST.kind, have, ST.via === 'app');
  if (ST.via === 'app') { appSheet({ title: 'اقتراح العناوين', prompt: p, apply: txt => put(looseJSON(txt)) }); return; }
  const j = await task('يبحث عن أفضل العناوين…', (signal, say) => askAI(p, signal, say)); if (j) { try { put(j); } catch (e) { showErr(e); } }
}
function readBatchForm() { if ($('#ql')) ST._ql = $('#ql').value; if ($('#bname')) ST._bname = $('#bname').value; if ($('#cat')) ST._cat = $('#cat').value; readExtra(); }
function startBatch() {
  readBatchForm();
  const lines = S(ST._ql).split('\n').map(S).filter(Boolean);
  if (!lines.length) { toast('اكتب العناوين أو اضغط «اقترح»'); return; }
  if (ST.bq && ST.bq.list.some(x => x.s !== 'ok') && !ST._confirmNew) { ST._confirmNew = 1; toast('عندك دفعة لم تكتمل. اضغط مرة أخرى لبدء دفعة جديدة', 4000); return; }
  ST._confirmNew = 0;
  const name = S(ST._bname) || ('دفعة ' + new Date().toLocaleDateString('ar'));
  ST.bq = { name, opts: optsNow(), look: clone(ST.look), list: lines.map(q => ({ q, s: 'wait' })) };
  ST._ql = ''; ST._bname = ''; saveAll(true); renderBatch(); runBatch();
}
async function runBatch() {
  const B = ST.bq; if (!B) return;
  if (ST.via === 'app') { batchApp(); return; }
  await task('الدفعة تعمل…', async (signal, say) => {
    const todo = B.list.filter(x => x.s !== 'ok');
    for (let i = 0; i < todo.length; i++) {
      const x = todo[i]; if (signal.aborted) break;
      const done = B.list.filter(y => y.s === 'ok').length;
      say(`${AR(done + 1)} من ${AR(B.list.length)}: ${x.q}`);
      x.s = 'run'; x.e = '';
      try {
        const j = await askAI(buildPrompt([x.q], B.opts, false), signal, s => say(`${x.q} — ${s}`));
        const { d, src } = normData(j, B.opts);
        const it = newItem(x.q, B.opts.kind, d, src, B.name); it.look = clone(B.look);
        x.id = it.id; x.s = 'ok';
      } catch (e) {
        if (e.code === 'abort') { x.s = 'wait'; break; }
        x.s = 'err'; x.e = e.message;
        if (['nokey', 'key'].includes(e.code)) { saveAll(true); throw e; }
        if (e.code === 'quota') { saveAll(true); throw new AiError('توقّفت الدفعة: بلغتَ الحدّ المجاني المؤقت. اضغط «أكمل» بعد دقيقة، أو استعمل «نسخ ولصق».', 'quota'); }
      }
      saveAll(true);
      if (i + 1 < todo.length) await sleep(2500, signal).catch(() => {});
    }
  });
  B.list.forEach(x => { if (x.s === 'run') x.s = 'wait'; });
  saveAll(true); if (VIEW.tab === 'batch') renderBatch();
  if (B.list.every(x => x.s === 'ok')) toast('اكتملت الدفعة ✓ اضغط «صور الدفعة»', 4000);
}
function batchApp() {
  const B = ST.bq, todo = B.list.filter(x => x.s !== 'ok'); if (!todo.length) return;
  const grp = todo.slice(0, 3), left = todo.length;
  appSheet({ title: `الدفعة: ${grp.length === 1 ? 'عنوان' : AR(grp.length) + ' عناوين'}`, sub: `بقي ${AR(left)} من ${AR(B.list.length)} · ${grp.map(x => esc(x.q)).join('، ')}`,
    prompt: buildPrompt(grp.map(x => x.q), B.opts, true),
    apply: txt => {
      const j = looseJSON(txt); if (!j) throw new AiError('الرد غير مكتمل أو غير مفهوم. انسخ صندوق الكود كاملًا.');
      const arr = j.items || (grp.length === 1 ? [j] : []); let ok = 0;
      grp.forEach((x, i) => { try { const { d, src } = normData(arr[i], B.opts); const it = newItem(x.q, B.opts.kind, d, src, B.name); it.look = clone(B.look); x.id = it.id; x.s = 'ok'; x.e = ''; ok++; } catch (e) { x.s = 'err'; x.e = e.message; } });
      saveAll(true); if (VIEW.tab === 'batch') renderBatch();
      if (!ok) throw new AiError('لم أجد ملخّصات صالحة في الرد.');
      toast(`أُضيفت ${AR(ok)} ✓`);
      if (B.list.some(x => x.s !== 'ok')) setTimeout(batchApp, 400); else toast('اكتملت الدفعة ✓ اضغط «صور الدفعة»', 4000);
    } });
}

/* ================= صفحة: المكتبة ================= */
function libCard(it) {
  const L = lookOf(it), T = L.T, d = it.data || {};
  return `<button class="li${LIBSEL && LIBSEL.has(it.id) ? ' sel' : ''}" data-act="open" data-v="${it.id}">
  <div class="cv" style="background:${T.hb || T.base};color:${T.hb ? T.t1 : T.t2};font-family:'${L.tf}','Aref Ruqaa',serif">${esc([d.t1, d.t2].filter(Boolean).join(' ') || it.q)}</div>
  <div class="mt"><b>${esc(d.author || (KINDS[it.kind] || KINDS.book).n)}</b>${T.n}</div>${LIBSEL ? '<span class="ck">✓</span>' : ''}</button>`;
}
function renderLib() {
  const groups = {};
  ITEMS.slice().sort((a, b) => b.created - a.created).forEach(it => { const g = it.batch || 'أوراق مفردة'; (groups[g] = groups[g] || []).push(it); });
  const f = S(ST._lf).toLowerCase();
  const names = Object.keys(groups);
  $('#app').innerHTML = `<div class="row" style="margin:8px 0"><input class="in" id="lf" style="flex:1" placeholder="🔎 ابحث في مكتبتك" value="${esc(ST._lf || '')}">
  <button class="btn" data-act="libSel">${LIBSEL ? '✖️ إلغاء' : '☑️ تحديد'}</button></div>
  ${LIBSEL ? `<div class="row"><button class="btn primary" data-act="libPNG">🖼️ صور المحدّد (${AR(LIBSEL.size)})</button><button class="btn" data-act="libDel">🗑️ حذف المحدّد</button></div>` : ''}
  ${!ITEMS.length ? '<div class="empty">لا توجد أوراق بعد.</div>' : names.map(g => {
    const list = groups[g].filter(it => !f || (it.q + ' ' + (it.data.author || '')).toLowerCase().includes(f)); if (!list.length) return '';
    return `<div class="grp">${esc(g)} <span class="n">(${AR(list.length)})</span><span style="flex:1"></span>${LIBSEL ? `<button class="btn sm" data-act="selGrp" data-v="${esc(g)}">تحديد الكل</button>` : `<button class="btn sm" data-act="grpPNG" data-v="${esc(g)}">🖼️ صورها</button>`}</div><div class="lib">${list.map(libCard).join('')}</div>`;
  }).join('')}`;
}

/* ================= الإعدادات ================= */
async function settings() {
  openSheet(`<h3>⚙️ الإعدادات</h3>
  <span class="lbl">مفتاح Gemini (للطريقة التلقائية)</span>
  <input class="in" id="sKey" type="password" value="${esc(ST.key)}" placeholder="AIza…" autocomplete="off" dir="ltr">
  <p class="hint">مجاني من <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>. إن كان عندك في تطبيقاتك الأخرى فقد أخذتُه منها.</p>
  <span class="lbl">النموذج</span><select class="in" id="sModel"><option value="auto">تلقائي (الأسرع ثم الأقوى)</option>${ST.model !== 'auto' ? `<option value="${esc(ST.model)}" selected>${esc(ST.model)}</option>` : ''}</select>
  <span class="lbl">الذكاء الاصطناعي لطريقة «نسخ ولصق»</span><button class="btn" data-act="aiMenuS">🤖 ${esc(AI().n)} ▾</button>
  <span class="lbl">التوقيع أسفل الصورة</span>
  <div class="row"><label class="row" style="gap:6px"><input type="checkbox" id="sSig"${ST.sig ? ' checked' : ''} style="width:22px;height:22px"> أظهر «إعداد: …»</label><input class="in" id="sAuthor" style="flex:1" value="${esc(ST.author)}"></div>
  <span class="lbl">جودة الصورة</span>${seg('scale', [[1.5, 'خفيفة'], [2, 'عالية'], [3, 'عالية جدًا']], ST.scale)}
  <span class="lbl">محرّك صنع الصورة</span>${seg('engine', [['auto', 'تلقائي'], ['h2i', 'المحرّك أ'], ['h2c', 'المحرّك ب']], ST.engine)}
  <p class="hint">إن ظهرت الحروف في الصورة متقطعة أو بخط غير الخط المختار فجرّب المحرّك الآخر.</p>
  <span class="lbl">نسخة احتياطية</span>
  <div class="row"><button class="btn sm" data-act="backup">📋 انسخ المكتبة</button><button class="btn sm" data-act="restore">📥 استرجع من نص منسوخ</button></div>
  <div class="row" style="margin-top:14px"><button class="btn primary" data-act="saveSet">حفظ</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`);
  const list = await listModels();
  if (list.length && $('#sModel')) $('#sModel').innerHTML = `<option value="auto">تلقائي (الأسرع ثم الأقوى)</option>` + list.map(m => `<option value="${esc(m.id)}"${m.id === ST.model ? ' selected' : ''}>${esc(m.id)}</option>`).join('');
}

/* ================= العرض والتنقل ================= */
function render() {
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === (VIEW.tab === 'item' ? '' : VIEW.tab)));
  if (VIEW.tab !== 'item' && RO) { RO.disconnect(); RO = null; }
  if (VIEW.tab === 'new') renderNew(); else if (VIEW.tab === 'batch') renderBatch(); else if (VIEW.tab === 'lib') renderLib(); else renderItem();
}
function readExtra() { if ($('#extra')) ST.extra = $('#extra').value; if ($('#q')) ST._q = $('#q').value; }
function rerenderForm() { readExtra(); if (VIEW.tab === 'batch') readBatchForm(); saveAll(); render(); }

const ACTS = {
  tab: v => { readExtra(); if (VIEW.tab === 'batch') readBatchForm(); LIBSEL = null; VIEW = { tab: v }; saveAll(); render(); window.scrollTo(0, 0); },
  set: (v, b) => { const k = b.dataset.k; ST[k] = ['nSec', 'nIdeas', 'scale'].includes(k) ? +v : k === 'evid' ? v === '1' : v; if (sheetOpen() && ['scale', 'engine'].includes(k)) { saveAll(); $$(`#sheet [data-k="${k}"]`).forEach(x => x.classList.toggle('on', x.dataset.v === v)); return; } rerenderForm(); },
  lookTh: v => { ST.look.th = v; rerenderForm(); },
  genOne, suggest, startBatch, runBatch,
  open: v => openItem(v),
  back: () => { VIEW = { tab: IT(VIEW.id) && IT(VIEW.id).batch && ST._from === 'batch' ? 'batch' : (ST._from || 'lib') }; EDIT = false; render(); },
  png: () => savePNG(VIEW.id),
  edit: () => { EDIT = !EDIT; if (!EDIT) saveAll(true); renderItem(); },
  design: () => { ST._dsn = !ST._dsn; const d = $('#dsn'); if (d) d.style.display = ST._dsn ? '' : 'none'; if (ST._dsn) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  itTh: v => { const it = IT(VIEW.id); it.look = Object.assign({}, it.look, { th: v }); saveAll(); renderItem(); },
  lookAll: () => { const it = IT(VIEW.id); const g = it.batch; ITEMS.forEach(x => { if (g ? x.batch === g : x.id === it.id) x.look = clone(it.look); }); saveAll(true); toast('طُبّق على كل أوراق الدفعة ✓'); },
  regen: () => regen(VIEW.id),
  copyTxt: () => copyText(itemText(IT(VIEW.id)), 'نُسخ النص ✓'),
  del: (v, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '⚠️ اضغط للتأكيد'; return; } ITEMS = ITEMS.filter(x => x.id !== VIEW.id); saveAll(true); VIEW = { tab: 'lib' }; render(); toast('حُذفت'); },
  shareOut, zipOut,
  batchPNG: () => saveMany(ST.bq.list.filter(x => x.id).map(x => x.id), ST.bq.name),
  batchLib: () => { ST._lf = ''; VIEW = { tab: 'lib' }; render(); },
  clearBatch: () => { ST.bq = null; saveAll(true); renderBatch(); },
  grpPNG: v => saveMany(ITEMS.filter(x => (x.batch || 'أوراق مفردة') === v).sort((a, b) => a.created - b.created).map(x => x.id), v),
  libSel: () => { LIBSEL = LIBSEL ? null : new Set(); renderLib(); },
  selGrp: v => { ITEMS.forEach(x => { if ((x.batch || 'أوراق مفردة') === v) LIBSEL.add(x.id); }); renderLib(); },
  libPNG: () => saveMany(ITEMS.filter(x => LIBSEL.has(x.id)).sort((a, b) => a.created - b.created).map(x => x.id), 'خلاصات الكتب'),
  libDel: (v, b) => { if (!LIBSEL.size) return; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `⚠️ احذف ${AR(LIBSEL.size)}؟ اضغط للتأكيد`; return; } ITEMS = ITEMS.filter(x => !LIBSEL.has(x.id)); LIBSEL = new Set(); saveAll(true); renderLib(); },
  settings,
  saveSet: () => { ST.key = S($('#sKey').value); ST.model = $('#sModel').value || 'auto'; ST.sig = $('#sSig').checked; ST.author = S($('#sAuthor').value); MODEL_CACHE = null; saveAll(true); closeSheet(); toast('حُفظت الإعدادات ✓'); render(); },
  backup: () => copyText(JSON.stringify({ items: ITEMS }), 'نُسخت المكتبة ✓ احفظها في ملاحظة'),
  restore: () => openSheet(`<h3>📥 استرجاع المكتبة</h3><textarea class="in" id="rsIn" rows="6" dir="ltr" placeholder="الصق النسخة هنا"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-act="restoreGo">استرجاع</button><button class="btn" data-act="closeSheet">إغلاق</button></div>`),
  restoreGo: () => { try { const o = JSON.parse($('#rsIn').value); const have = new Set(ITEMS.map(x => x.id)); let n = 0; (o.items || []).forEach(x => { if (x && x.id && x.data && !have.has(x.id)) { ITEMS.push(x); n++; } }); saveAll(true); closeSheet(); render(); toast(`أُضيفت ${AR(n)} ورقة ✓`); } catch (e) { toast('النص غير صالح'); } },
  aiMenu: () => aiMenu(!!APP && sheetOpen()), aiMenuS: () => aiMenu(false),
  pickAI: v => { ST.ai = v; saveAll(); if (APP && sheetOpen() && $('#sheet .aiopt')) { appSheet(APP); } else { closeSheet(); } if (VIEW.tab !== 'item') render(); },
  aiBack: () => appSheet(APP),
  appCopy: (v, b, ev) => { copyText(APP.prompt, 'نُسخت التعليمات ✓ الصقها في ' + AI().n); },
  appCopyOnly: () => copyText(APP.prompt, 'نُسخت التعليمات ✓'),
  appPaste: async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) {} if (!S(t)) { toast('لم أستطع القراءة من الحافظة. الصق الرد في المربع ثم اضغط «إضافة»', 4500); $('#apIn') && $('#apIn').focus(); return; } appApply(t); },
  appApply: () => appApply($('#apIn').value),
  switchApp: () => { ST.via = 'app'; saveAll(); closeSheet(); render(); toast('اخترتُ «نسخ ولصق» ✓ أعد الضغط على الزر'); },
  closeSheet: () => { closeSheet(); },
  cancel: () => { if (CTRL) CTRL.abort(); }
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, f = ACTS[a]; if (!f) return;
  if (a === 'open' && LIBSEL && VIEW.tab === 'lib') { ev.preventDefault(); const id = b.dataset.v; LIBSEL.has(id) ? LIBSEL.delete(id) : LIBSEL.add(id); renderLib(); return; }
  if (a === 'open') ST._from = VIEW.tab;
  if (a !== 'appCopy') ev.preventDefault();
  f(b.dataset.v, b, ev);
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'tfSel' || t.id === 'bfSel') { ST.look[t.id === 'tfSel' ? 'tf' : 'bf'] = t.value; if (t.value) linkFont(t.value); saveAll(); }
  if (t.id === 'itTf' || t.id === 'itBf') { const it = IT(VIEW.id); it.look = Object.assign({}, it.look, { [t.id === 'itTf' ? 'tf' : 'bf']: t.value }); saveAll(); mountPreview($('#pv'), it); }
});
document.addEventListener('toggle', ev => { if (ev.target.matches && ev.target.matches('details.opts')) { ST._openOpts = ev.target.open; saveAll(); } }, true);
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'lf') { ST._lf = t.value; const pos = t.selectionStart; renderLib(); const n = $('#lf'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} return; }
  if (EDIT && t.closest && t.closest('[data-p]')) { const el = t.closest('[data-p]'); const it = IT(VIEW.id); setPath(it.data, el.dataset.p, el.textContent.replace(/\s+/g, ' ').trim()); saveAll(); }
  if (t.id === 'q') ST._q = t.value;
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'q') { ev.preventDefault(); genOne(); } });
render();
// نحمّل خطوط التصاميم في الخلفية لتظهر المعاينات بخطوطها
setTimeout(() => { THEME_KEYS.forEach(k => linkFont(THEMES[k].tf)); }, 1200);
