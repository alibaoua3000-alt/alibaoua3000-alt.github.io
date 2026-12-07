'use strict';
/* ================= الأحداث ================= */
const cur = () => M(VIEW.id);
const SI = el => +el.dataset.i - 1; // رقم الشريحة في القائمة (الغلاف ليس منها)
const ACT = {
  home: () => go('home'),
  open: el => go('memo', el.dataset.id),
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
  pickAI: el => { ST.ai = el.dataset.v; saveST(); toast('🤖 ' + AI().n); if (AIFROM === 'app' && APP && sheetOpen()) appSheet(APP); else { closeSheet(); render(); } },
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
  /* ---- التصدير ---- */
  export: () => exportSheet(cur()),
  doPPTX: () => doPPTX(cur()),
  doSlidesPDF: () => doSlidesPDF(cur()),
  doNotes: () => { const m = cur(); closeSheet(); fileReady(new Blob(['﻿' + notesDoc(m)], { type: 'application/msword' }), 'ورقة المحاضر - ' + fname(m, 'doc')); },
  shareFile,
  zoom: el => { ZOOM = Math.max(0.5, Math.min(1, ZOOM + (+el.dataset.v) * 0.25)); renderMemo(cur(), true); },
  /* ---- التصميم ---- */
  design: () => designSheet(cur()),
  pickDesign: el => applyLook(cur(), { d: el.dataset.v }),
  pickPal: el => applyLook(cur(), { c: el.dataset.v }),
  pickFont: el => { ST.font = el.dataset.v; saveST(); FIT_CACHE.clear(); const m = cur(); renderMemo(m, true); designSheet(m); },
  /* ---- العرض ---- */
  present: () => openPresent(cur(), 0),
  presPrev: () => presMove(-1), presNext: () => presMove(1), presClose: closePresent,
  presNotes: () => { if (!PRES) return; PRES.notes = !PRES.notes; ST.presNotes = PRES.notes; saveST(); presDraw(); },
  presRead: () => { if (!PRES) return; const s = PRES.all[PRES.i]; speak(plainT(s.note || '') || slideText(s) || s.title || ''); },
  /* ---- الإضافات ---- */
  review: () => makeReview(cur()),
  addSlide: () => editSheet(cur(), -1, true),
  toggleNotes: () => { ST.showNotes = ST.showNotes === false; saveST(); renderMemo(cur(), true); },
  slideImg: el => { closeSheet(); slideImage(cur(), +el.dataset.i); },
  /* ---- قائمة الشريحة ---- */
  slMenu: el => {
    const m = cur(), i = +el.dataset.i, all = deckSlides(m), s = all[i], k = i - 1, real = s && s.t !== 'cover' && s.t !== 'end';
    openSheet(`<h3>الشريحة ${AR(i + 1)}${s.title ? ': ' + esc(s.title) : ' (' + TYPE_N[s.t] + ')'}</h3>
      <div class="xtools" style="margin:6px 0 10px">
        <button data-act="slideImg" data-i="${i}"><span>🖼️</span>صورة للنشر</button>
        <button data-act="slPresent" data-i="${i}"><span>📽️</span>اعرض من هنا</button>
        ${real ? `<button data-act="slEdit" data-i="${i}"><span>✏️</span>تعديل</button>` : `<button data-act="editMemo"><span>✏️</span>بيانات العرض</button>`}
      </div>
      ${real ? `<div class="lab hint" style="margin:4px 0 6px">✨ أعد صياغة الشريحة بالذكاء الاصطناعي:</div>
      <div class="chips">${['اجعلها أبسط للعامّة', 'حوّلها إلى تقسيم (شجرة)', 'حوّلها إلى جدول', 'اختصرها', 'قسّمها شريحتين', 'أضف مثالًا في الملاحظات'].map(t => `<button data-act="slRw" data-i="${i}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="row" style="margin:8px 0 6px"><input id="rwIn" class="inp" placeholder="أو اكتب طلبك…"><button class="btn sm" data-act="slRwC" data-i="${i}">أرسل</button></div>
      <div class="row" style="margin:6px 0"><button class="btn sm" data-act="slMove" data-i="${i}" data-v="-1" ${k > 0 ? '' : 'disabled'}>⬆ قدّمها</button><button class="btn sm" data-act="slMove" data-i="${i}" data-v="1" ${k < m.slides.length - 1 ? '' : 'disabled'}>⬇ أخّرها</button><button class="btn sm" data-act="slDup" data-i="${i}">⧉ نسخة</button></div>
      <button class="menu-item danger" data-act="slDel" data-i="${i}">🗑 حذف الشريحة</button>` : ''}`);
  },
  slPresent: el => { closeSheet(); openPresent(cur(), +el.dataset.i); },
  slEdit: el => editSheet(cur(), SI(el)),
  slRw: el => { closeSheet(); rewriteSlide(cur(), SI(el), el.dataset.v); },
  slRwC: el => { const t = $('#rwIn').value.trim(); if (!t) { toast('اكتب طلبك'); return; } closeSheet(); rewriteSlide(cur(), SI(el), t); },
  slMove: async el => { const m = cur(), k = SI(el), d = +el.dataset.v, j = k + d; if (j < 0 || j >= m.slides.length) return; [m.slides[k], m.slides[j]] = [m.slides[j], m.slides[k]]; renumberSecs(m); await save(m); closeSheet(); renderMemo(m, true); },
  slDup: async el => { const m = cur(), k = SI(el), c = Object.assign(clone(m.slides[k]), { id: uid() }); m.slides.splice(k + 1, 0, c); renumberSecs(m); await save(m); closeSheet(); renderMemo(m, true); toast('أُضيفت نسخة ✓'); },
  slDel: async el => { const m = cur(), k = SI(el); if (!confirm('حذف هذه الشريحة؟')) return; const s = m.slides.splice(k, 1)[0]; const b = s && (m.batches || []).find(x => x.id === s.batch); if (b) b.n--; renumberSecs(m); await save(m); closeSheet(); renderMemo(m, true); toast('حُذفت الشريحة'); },
  saveEdit: el => saveEdit(cur(), +el.dataset.i),
  /* ---- قائمة العرض ---- */
  memoMenu: () => {
    const m = cur(), lb = (m.batches || []).slice(-1)[0];
    openSheet(`<h3>${esc(m.title)}</h3>
      <button class="menu-item" data-act="editMemo">✏️ تعديل البيانات والحجم</button>
      ${lb ? `<button class="menu-item" data-act="undoBatch">↩️ احذف آخر دفعة (${m.kind === 'web' ? 'الصفحة كلها' : KINDS[m.kind].unit + ' ' + AR(lb.a) + '–' + AR(lb.z)}) لإعادة توليدها</button>` : ''}
      ${m.slides.some(s => s.extra === 'review') ? '<button class="menu-item" data-act="delReview">🧭 احذف شرائح المراجعة</button>' : ''}
      <button class="menu-item" data-act="copyPrompt">📋 نسخ تعليمات الجزء التالي</button>
      ${m.url ? `<a class="menu-item" href="${esc(m.url)}" target="_blank" rel="noopener">🔗 فتح المصدر</a>` : ''}
      <button class="menu-item danger" data-act="delMemo">🗑 حذف العرض</button>`);
  },
  editMemo: () => { const m = cur(); memoForm(m.kind, m); },
  undoBatch: async () => { const m = cur(), lb = m.batches.pop(); if (!lb) return; m.slides = m.slides.filter(s => s.batch !== lb.id); m.cursor = lb.a - 1; renumberSecs(m); await save(m); closeSheet(); renderMemo(m, true); toast('حُذفت آخر دفعة ✓ اضغط «الجزء التالي» لإعادتها'); },
  delReview: async () => { const m = cur(); m.slides = m.slides.filter(s => s.extra !== 'review'); renumberSecs(m); await save(m); closeSheet(); renderMemo(m, true); },
  copyPrompt: async () => { const m = cur(), bt = nextBatch(m, ST.via === 'key' ? 'key' : 'app'); if (!bt) { toast('اكتمل العرض'); return; } const s = await sourceParts(m, bt, true); copyText(deckPrompt(m, bt, s.desc, true) + aiGuard(m.kind), 'نُسخت التعليمات ✓'); },
  delMemo: async () => { const m = cur(); if (!confirm('حذف العرض «' + m.title + '» نهائيًا؟')) return; await DB.del(m.id); await DB.delPrefix(m.id + ':'); MEMOS = MEMOS.filter(x => x.id !== m.id); closeSheet(); go('home'); },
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
document.addEventListener('change', e => {
  if (e.target.id !== 'eT') return;
  const t = e.target.value, has = ['bullets', 'summary', 'cards', 'steps', 'tree', 'table', 'compare'].includes(t);
  $('#eXw').classList.toggle('hidden', !['tree', 'verse', 'quote', 'question', 'text', 'section'].includes(t));
  $('#eSw').classList.toggle('hidden', !['verse', 'quote'].includes(t));
  $('#eIw').classList.toggle('hidden', !has); $('#eIh').textContent = EDIT_HELP[t] || '';
  $('#eXw span').textContent = t === 'tree' ? 'المقسوم (أعلى الشجرة)' : t === 'section' ? 'سطر تعريفي' : 'النص';
});
$('#sheetBg').addEventListener('click', closeSheet);
document.addEventListener('keydown', e => {
  if (PRES) { if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'PageDown') presMove(1); else if (e.key === 'ArrowRight' || e.key === 'PageUp') presMove(-1); else if (e.key === 'Escape') closePresent(); else if (e.key === 'n' || e.key === 'N') ACT.presNotes(); }
});
(() => { // السحب في وضع العرض
  let x0 = null, y0 = 0;
  const st = $('#presStage');
  st.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  st.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) presMove(dx > 0 ? 1 : -1); else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) presMove(e.changedTouches[0].clientX < innerWidth / 2 ? 1 : -1); });
  st.addEventListener('click', e => { if ('ontouchstart' in window) return; presMove(e.clientX < innerWidth / 2 ? 1 : -1); });
})();
let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (PRES) presDraw(); else if (VIEW.name === 'memo') renderMemo(cur(), true); }, 250); });
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};

/* ================= البدء ================= */
(async () => {
  try { MEMOS = await DB.all(); } catch (e) { MEMOS = []; }
  MEMOS.forEach(m => { m.slides = m.slides || []; m.density = m.density || 'mid'; });
  const fontsP = Promise.all(['16px "Noto Sans Arabic"', 'bold 16px "Noto Sans Arabic"', 'bold 20px Amiri', '16px "Noto Naskh Arabic"', 'bold 16px "Noto Naskh Arabic"'].map(f => document.fonts.load(f, 'العربية').catch(() => {})));
  render();
  fontsP.then(() => { FIT_CACHE.clear(); if (VIEW.name === 'memo') renderMemo(cur(), true); else render(); });
})();
