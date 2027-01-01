'use strict';
/* ================= الأحداث ================= */
const cur = () => M(VIEW.id);
const ACT = {
  home: async () => { if (VIEW.name === 'word') await wdSaveNow(); go('home'); },
  open: async el => { const m = M(el.dataset.id); if (!m) return; if (!m.v2) await task('يحدّث المذكّرة إلى الإصدار الجديد…', async () => { await migrate(m); }); go('memo', m.id); },
  openAt: async el => { await ACT.open(el); setTimeout(() => { const p = $(`.pv[data-pi="${el.dataset.i}"]`); if (p) p.scrollIntoView({ block: 'start' }); }, 200); },
  settings: settingsSheet,
  closeSheet,
  newLink: () => memoForm('link'),
  newFile: el => memoForm(el.dataset.k),
  pickOne: el => { el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  saveMemo: el => saveMemo(el.dataset.k, el.dataset.id),
  pickFile: el => { const f = PICK.files[+el.dataset.i], nm = decodeURIComponent(String(f.name || '').split('/').pop()).replace(/\.[a-z0-9]+$/i, '').replace(/[_+-]+/g, ' '); fromFileUrl(PICK.m, f.url, f.title || (PICK.title ? PICK.title + ' — ' + nm : '')); },
  useText: async () => { try { await saveText(PICK.m, PICK.text, ''); await finishMemo(PICK.m); } catch (e) { toast(e.message, 4000); } },
  useWeb: async el => { const m = PICK.m; m.kind = 'web'; m.url = el.dataset.url; m.pageCount = 1; await finishMemo(m); },
  setDur: async () => { const d = parseInt($('#fDur').value, 10); if (!(d > 0)) { toast('اكتب المدة'); return; } PICK.m.duration = d * 60; await finishMemo(PICK.m); },
  setVia: el => { ST.via = el.dataset.v; saveST(); el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); if (!sheetOpen()) render(); },
  genNext: () => { closeSheet(); const m = cur(); if (!m) return; if (ST.via === 'key') genKey(m, false); else genApp(m).catch(e => toast(e.message, 4000)); },
  genAll: () => { const m = cur(); if (m) genKey(m, true); },
  viaApp: () => { ST.via = 'app'; saveST(); closeSheet(); render(); toast('اخترتُ «النسخ واللصق» — أعد الضغط على الزر'); },
  aiMenu: () => aiMenu(),
  aiBack: () => { if (APP) appSheet(APP); else closeSheet(); },
  pickAI: el => { ST.ai = el.dataset.v; saveST(); toast('🤖 ' + AI().n); if (AIFROM === 'app' && APP && sheetOpen()) appSheet(APP); else { closeSheet(); if (VIEW.name === 'memo' || VIEW.name === 'transcript') render(); } },
  appMore: () => copyText('أكمل من حيث توقفت تمامًا، بالصيغة نفسها، دون تكرار ما كتبته، ودون أي مقدمة.', 'نُسخ «أكمل» ✓ أرسله في المحادثة نفسها'),
  stopRun: () => { if (RUN) RUN.ctrl.abort(); },
  appCopy: () => APP && copyText(APP.prompt + aiGuard(appKind(APP)), `نُسخت التعليمات ✓ الصقها في ${AI().n}`),
  appShare: async () => {
    const fs = (APP && APP.files) || []; if (!fs.length) return;
    if (navigator.canShare && navigator.canShare({ files: fs })) { try { await navigator.share({ files: fs }); } catch (e) {} return; }
    fs.forEach(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 3000); });
    toast(`نُزّل الملف — أرفقه في ${AI().n}`, 3500);
  },
  appPasteGo: async () => {
    let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) {}
    if (!t) { toast('لم أستطع القراءة من الحافظة. الصق الرد في الخانة ثم اضغط «إضافة»', 4500); $('#apIn') && $('#apIn').focus(); return; }
    appApplyText(t);
  },
  appApply: () => appApplyText($('#apIn').value),
  export: () => exportSheet(cur()),
  doPDF: () => doPDF(cur()),
  doWord: () => { const m = cur(); closeSheet(); fileReady(new Blob(['﻿' + wordHTML(m)], { type: 'application/msword' }), fname(m, 'doc')); },
  doPrint: () => doPrint(cur()),
  shareFile,
  zoom: el => { ZOOM = Math.max(0.5, Math.min(1, ZOOM + (+el.dataset.v) * 0.25)); renderMemo(cur(), true); },
  share1: () => sharePageImage(cur(), -1),
  /* ---- قائمة الصفحة ---- */
  pgMenu: el => {
    const i = +el.dataset.i, m = cur(), p = m.pages[i];
    openSheet(`<h3>الصفحة ${AR(i + 2)}: ${esc(p.title)}</h3>
      <div class="xtools" style="margin:6px 0 10px">
        <button data-act="pgShare" data-i="${i}"><span>🖼️</span>صورة للنشر</button>
        <button data-act="pgPresent" data-i="${i}"><span>🎓</span>اعرض من هنا</button>
        <button data-act="pgListen" data-i="${i}"><span>🔊</span>استمع من هنا</button>
      </div>
      <div class="lab hint" style="margin:4px 0 6px">✨ أعد كتابة الصفحة بالذكاء الاصطناعي:</div>
      <div class="chips">${['بسّطها لعامّة الناس', 'اجعلها أوسع وأكثر تفصيلًا', 'اختصرها في نقاط', 'أضف جدولًا يلخّصها', 'حوّلها إلى شجرة تقسيم', 'أضف أمثلة توضيحية'].map(t => `<button data-act="pgRw" data-i="${i}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="row" style="margin:8px 0 6px"><input id="rwIn" class="inp" placeholder="أو اكتب طلبك…"><button class="btn sm" data-act="pgRwC" data-i="${i}">أرسل</button></div>
      <button class="menu-item" data-act="pgTash" data-i="${i}">✨ شكّل هذه الصفحة واجعلها بلساني — بالشكل نفسه</button>
      <button class="menu-item" data-act="pgTitle" data-i="${i}">✏️ تعديل العنوان</button>
      <button class="menu-item danger" data-act="pgDel" data-i="${i}">🗑 حذف هذه الصفحة</button>`);
  },
  pgShare: el => { closeSheet(); sharePageImage(cur(), +el.dataset.i); },
  pgPresent: el => { closeSheet(); openPresent(cur(), +el.dataset.i + 1); },
  pgListen: el => { closeSheet(); listenFrom(cur(), +el.dataset.i); },
  pgRw: el => { closeSheet(); rewritePage(cur(), +el.dataset.i, el.dataset.v); },
  pgRwC: el => { const t = $('#rwIn').value.trim(); if (!t) { toast('اكتب طلبك'); return; } closeSheet(); rewritePage(cur(), +el.dataset.i, t); },
  pgTitle: async el => {
    const m = cur(), dp = m.pages[+el.dataset.i], r = m.raw.find(p => p.id === dp.rawId); if (!r) return;
    const t = prompt('العنوان الجديد', r.title); if (!t || !t.trim()) return;
    r.title = t.trim(); closeSheet(); await relayout(m); await save(m); renderMemo(m, true);
  },
  pgDel: async el => {
    const m = cur(), dp = m.pages[+el.dataset.i]; if (!confirm('حذف هذه الصفحة؟')) return;
    const r = m.raw.find(p => p.id === dp.rawId); m.raw = m.raw.filter(p => p.id !== dp.rawId);
    const b = r && (m.batches || []).find(x => x.id === r.batch); if (b) b.n--;
    closeSheet(); await relayout(m); await save(m); renderMemo(m, true); toast('حُذفت الصفحة');
  },
  /* ---- قائمة المذكّرة ---- */
  memoMenu: () => {
    const m = cur(), lb = (m.batches || []).slice(-1)[0];
    openSheet(`<h3>${esc(m.title)}</h3>
      ${m.raw.some(p => !p.voc) ? `<button class="menu-item" data-act="tashMemo">✨ شكّل المذكّرة واجعلها بلساني — بالشكل نفسه (${AR(m.raw.filter(p => !p.voc).length)} صفحة)</button>` : ''}
      <button class="menu-item" data-act="editMemo">✏️ تعديل البيانات والحجم</button>
      <button class="menu-item" data-act="setFolder">📁 تصنيف المذكّرة${m.folder ? ' (' + esc(m.folder) + ')' : ''}</button>
      ${lb ? `<button class="menu-item" data-act="undoBatch">↩️ احذف آخر دفعة (${m.kind === 'web' ? 'الصفحة كلها' : KINDS[m.kind].unit + ' ' + AR(lb.a) + '–' + AR(lb.z)}) لإعادة توليدها</button>` : ''}
      ${m.raw.some(p => p.extra === 'summary') ? '<button class="menu-item" data-act="delSummary">🗺️ احذف صفحات الخلاصة</button>' : ''}
      <button class="menu-item" data-act="copyPrompt">📋 نسخ تعليمات الجزء التالي</button>
      ${m.url ? `<a class="menu-item" href="${esc(m.url)}" target="_blank" rel="noopener">🔗 فتح المصدر</a>` : ''}
      <button class="menu-item danger" data-act="delMemo">🗑 حذف المذكّرة</button>`);
  },
  editMemo: () => { const m = cur(); memoForm(m.kind, m); },
  tashMemo: () => { closeSheet(); tashMemo(cur()); },
  pgTash: el => { const m = cur(), r = m.raw.find(p => p.id === m.pages[+el.dataset.i].rawId); closeSheet(); if (!r) return; delete r.voc; tashMemo(m, [r]); },
  undoBatch: async () => {
    const m = cur(), lb = m.batches.pop(); if (!lb) return;
    m.raw = m.raw.filter(p => p.batch !== lb.id); m.cursor = lb.a - 1;
    closeSheet(); await relayout(m); await save(m); renderMemo(m, true); toast('حُذفت آخر دفعة ✓ اضغط «الجزء التالي» لإعادتها');
  },
  delSummary: async () => { const m = cur(); m.raw = m.raw.filter(p => p.extra !== 'summary'); closeSheet(); await relayout(m); await save(m); renderMemo(m, true); },
  copyPrompt: async () => { const m = cur(), bt = nextBatch(m, ST.via === 'key' ? 'key' : 'app'); if (!bt) { toast('اكتملت المذكّرة'); return; } const s = await sourceParts(m, bt, true); copyText(memoPrompt(m, bt, s.desc, true), 'نُسخت التعليمات ✓'); },
  delMemo: async () => {
    const m = cur(); if (!confirm('حذف المذكّرة «' + m.title + '» نهائيًا؟')) return;
    await DB.del(m.id); await DB.delPrefix(m.id + ':'); MEMOS = MEMOS.filter(x => x.id !== m.id); closeSheet(); go('home');
  },
  /* ---- التصميم ---- */
  design: () => designSheet(cur()),
  pickDesign: el => applyLook(cur(), { d: el.dataset.v }),
  pickPal: el => applyLook(cur(), { c: el.dataset.v }),
  /* ---- العرض ---- */
  present: () => openPresent(cur(), 0),
  presPrev: () => presMove(-1), presNext: () => presMove(1), presClose: closePresent,
  presAuto: el => { if (!PRES) return; PRES.auto = !PRES.auto; el.textContent = PRES.auto ? '⏸ إيقاف القراءة' : '🔊 اقرأ وانتقل'; if (PRES.auto) presSpeak(); else stopSpeak(); },
  /* ---- الاستماع ---- */
  listen: () => listenFrom(cur(), 0),
  lPause: el => { if (speechSynthesis.paused) { speechSynthesis.resume(); el.textContent = '⏸'; } else { speechSynthesis.pause(); el.textContent = '▶'; } },
  lNext: () => { if (LISTEN) { stopSpeak(); LISTEN.i++; LISTEN.step(); } },
  lStop: closeListen,
  /* ---- الاختبار ---- */
  quiz: () => quizSheet(cur()),
  quizMake: () => { const n = +(($('#qN .on') || { dataset: { v: 20 } }).dataset.v); closeSheet(); makeQuiz(cur(), n); },
  quizGo: el => openQuiz(cur(), el.dataset.v),
  quizAns: el => { const z = QZ; if (!z || z.ans != null) return; z.ans = +el.dataset.v; const q = z.qs[z.k]; if (z.ans === q.a) z.score++; else z.wrong.push(q.i); quizDraw(); },
  quizNext: () => { QZ.k++; QZ.ans = null; quizDraw(); },
  quizWrong: () => openQuiz(QZ.m, QZ.mode, QZ.wrong),
  quizAgain: () => openQuiz(QZ.m, QZ.mode),
  quizClose: closeQuiz,
  cardFlip: () => { if (QZ && QZ.ans == null) { QZ.ans = 1; quizDraw(); } },
  cardRate: el => { const z = QZ; if (+el.dataset.v) z.score++; else z.wrong.push(z.qs[z.k].i); z.k++; z.ans = null; quizDraw(); },
  /* ---- الخلاصة ---- */
  summary: () => makeSummary(cur()),
  /* ---- التفريغ ---- */
  openTranscript: () => go('transcript', cur().id),
  trNext: () => transcribe(cur(), false).catch(e => toast(e.message, 4000)),
  trAll: () => transcribe(cur(), true),
  trCopy: () => copyText(transcriptText(cur()), 'نُسخ التفريغ ✓'),
  trUndo: async () => { const m = cur(), s = m.transcript.pop(); if (s) m.tcur = s.a - 1; await save(m); renderTranscript(m); },
  trExport: () => {
    const m = cur(), body = (m.transcript || []).map(s => `<h3>الدقائق ${AR(s.a - 1)}–${AR(s.z)}</h3><p>${esc(s.text).replace(/\n+/g, '</p><p>')}</p>`).join('');
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{direction:rtl;font-family:"Traditional Arabic",serif;font-size:16pt;line-height:1.7}h1{text-align:center;color:#0f5e4a}h3{color:#7a1f1f;border-bottom:1px solid #b7892e}</style></head><body dir="rtl"><h1>تفريغ: ${esc(m.title)}</h1>${m.author ? `<p style="text-align:center">${esc(m.author)}</p>` : ''}${body}<p style="text-align:center">إعداد: ${esc(byName(m))}</p></body></html>`;
    fileReady(new Blob(['﻿' + html], { type: 'application/msword' }), 'تفريغ ' + fname(m, 'doc'));
  },
  trMemo: async () => {
    const src = cur(), m = newMemo('text', { title: 'مذكّرة: ' + src.title, author: src.author, short: src.short, density: src.density, url: src.url });
    try { await saveText(m, transcriptText(src), ''); await finishMemo(m); } catch (e) { toast(e.message, 4000); }
  },
  /* ---- الإعدادات ---- */
  testKey: async () => {
    const k = $('#sKey').value.trim(); if (!k) { toast('الصق المفتاح أولًا'); return; }
    ST.key = k; MODEL_CACHE = null; toast('يختبر…');
    const list = await listModels();
    if (!list.length) { toast('المفتاح لا يعمل ✗', 3500); return; }
    $('#sModel').innerHTML = `<option value="auto">تلقائي: الأقوى المتاح، ثم الأسرع</option>` + list.map(x => `<option value="${esc(x.id)}" ${ST.model === x.id ? 'selected' : ''}>${esc(x.id)}</option>`).join('');
    toast('المفتاح يعمل ✓', 3000);
  },
  saveSettings: () => { ST.author = $('#sAuthor').value.trim() || 'علي بشير باوه'; ST.key = $('#sKey').value.trim(); ST.model = $('#sModel').value || 'auto'; if ($('#sVoice')) ST.voice = $('#sVoice').value; MODEL_CACHE = null; saveST(); closeSheet(); render(); toast('حُفظت الإعدادات ✓'); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  if (el.tagName === 'A' && el.dataset.act === 'appCopy') { f(el); return; }
  e.preventDefault(); f(el);
});
document.addEventListener('input', e => { if (e.target.dataset.in === 'search') doSearch(e.target.value); });
$('#sheetBg').addEventListener('click', closeSheet);
document.addEventListener('keydown', e => {
  if (PRES) { if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'PageDown') presMove(1); else if (e.key === 'ArrowRight' || e.key === 'PageUp') presMove(-1); else if (e.key === 'Escape') closePresent(); }
});
(() => { // السحب في وضع العرض
  let x0 = null, y0 = 0;
  const st = $('#presStage');
  st.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  st.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) presMove(dx > 0 ? 1 : -1); else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { const w = innerWidth, cx = e.changedTouches[0].clientX; presMove(cx < w / 2 ? 1 : -1); } });
  st.addEventListener('click', e => { if (e.pointerType === 'touch' || 'ontouchstart' in window) return; presMove(e.clientX < innerWidth / 2 ? 1 : -1); });
})();
let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (PRES) presDraw(); else if (VIEW.name === 'memo') renderMemo(cur(), true); }, 250); });
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};

/* ================= البدء ================= */
(async () => {
  try { MEMOS = await DB.all(); } catch (e) { MEMOS = []; }
  MEMOS.forEach(m => { m.pages = m.pages || []; m.raw = m.raw || null; m.density = m.density || 'mid'; if (!m.raw) m.raw = []; if (!m.v2 && m.pages.length) m.raw = []; });
  // المذكّرات القديمة تُرحَّل عند فتحها
  MEMOS.forEach(m => { if (!m.v2 && !m.pages.length) { m.v2 = 1; } });
  render();
  loadFonts().then(() => { if (VIEW.name === 'memo') renderMemo(cur(), true); });
})();
