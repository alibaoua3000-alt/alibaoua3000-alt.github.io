'use strict';
/* ================= تجهيز المصدر لكل نوع ================= */
let PDFC = null;
async function pdfDoc(m) {
  await need('pdflib');
  if (!PDFC || PDFC.id !== m.id) {
    const buf = await DB.getBlob(m.id + ':file');
    if (!buf) throw new AiError('لم أجد ملف المصدر على هذا الجهاز. أعد إضافته من «تعديل البيانات».', 'nofile');
    PDFC = { id: m.id, doc: await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false }) };
  }
  return PDFC.doc;
}
async function pdfChunkBytes(m, a, z) {
  const src = await pdfDoc(m);
  const out = await PDFLib.PDFDocument.create();
  const idx = []; for (let i = a; i <= z; i++) idx.push(i - 1);
  (await out.copyPages(src, idx)).forEach(p => out.addPage(p));
  return out.save({ useObjectStreams: true });
}
// مقطع صوتي من الدقيقة a-1 إلى z (للـMP3 يُقصّ بالبايت، فكل إطار MP3 مستقل)
async function audioBytes(m, a, z) {
  const all = await DB.getBlob(m.id + ':file');
  if (!all) throw new AiError('لم أجد الملف الصوتي على هذا الجهاز. أعد إضافته.', 'nofile');
  const tot = totalUnits(m) || 1;
  if (all.length <= 14e6) return { bytes: all, whole: true };
  if (!m.isMp3) return { bytes: all, whole: true, big: true };
  const per = all.length / tot;
  const s = Math.max(0, Math.floor((a - 1) * per)), e = Math.min(all.length, Math.ceil(z * per));
  return { bytes: all.subarray(s, e), whole: false };
}
async function sourceParts(m, bt, forApp, say) {
  const K = m.kind;
  if (K === 'pdf') {
    const bytes = await pdfChunkBytes(m, bt.a, bt.z);
    if (!forApp && bytes.length > 15e6) throw new AiError('الجزء كبير جدًا.', 'toolarge');
    const desc = `المرفق ملف PDF فيه الصفحات من ${bt.a} إلى ${bt.z} من ملف الكتاب (الصفحة الأولى في المرفق هي الصفحة ${bt.a} من الملف). في العزو اعتمد رقم الصفحة المطبوع في الصفحة إن ظهر، وإلا فرقمها في الملف.`;
    if (forApp) return { files: [new File([bytes], `${S(m.title).slice(0, 30)} ص${bt.a}-${bt.z}.pdf`, { type: 'application/pdf' })], desc, attach: 'أرفق ملف الـPDF الذي أرسلتَه من زر «أرسل الملف»' };
    return { parts: [{ inlineData: { mimeType: 'application/pdf', data: await b64(bytes) } }], desc };
  }
  if (K === 'text') {
    const ch = await textChunks(m);
    const txt = ch.slice(bt.a - 1, bt.z).map((t, i) => `[${bt.a + i}]\n${t}`).join('\n\n');
    const desc = `فيما يلي نص المصدر (المقاطع من ${bt.a} إلى ${bt.z} من ${ch.length})${m.url ? '، وأصله منشور على الرابط: ' + m.url : ''}. في العزو "src" اكتب عنوان الفصل أو المبحث الذي ورد فيه الكلام إن ظهر، وإلا فاتركه فارغًا.\n\n<<<بداية النص\n${txt}\nنهاية النص>>>`;
    return forApp ? { desc, attach: 'لا تحتاج إلى إرفاق شيء؛ النص داخل التعليمات' } : { parts: [], desc };
  }
  if (K === 'images') {
    const imgs = [];
    for (let i = bt.a; i <= bt.z; i++) { const u8 = await DB.getBlob(m.id + ':img:' + i); if (u8) imgs.push({ i, u8 }); }
    const desc = `المرفق ${imgs.length} صور لصفحات (قد تكون مكتوبة بخط اليد)، وهي الصفحات من ${bt.a} إلى ${bt.z} بالترتيب. اقرأ الخط بعناية، وما لم تتبيّنه فلا تخمّنه. في العزو اكتب رقم الصورة (ص ${bt.a}…).`;
    if (forApp) return { files: imgs.map(x => new File([x.u8], `صفحة-${x.i}.jpg`, { type: 'image/jpeg' })), desc, attach: 'أرفق الصور التي أرسلتَها من زر «أرسل الملف»' };
    return { parts: await Promise.all(imgs.map(async x => ({ inlineData: { mimeType: 'image/jpeg', data: await b64(x.u8) } }))), desc };
  }
  if (K === 'yt') {
    const url = 'https://www.youtube.com/watch?v=' + m.vid;
    const desc = `المصدر درس مرئي على يوتيوب: ${url}\nاعمل على المقطع من الدقيقة ${fmtMin(bt.a - 1)} إلى الدقيقة ${fmtMin(bt.z)} فقط. استمع إلى كلام الشيخ بدقّة. في العزو اكتب التوقيت بالدقائق (مثل: الدقيقة ١٢–١٨). إن انتهى الفيديو قبل نهاية المقطع فاجعل "ended": true.`;
    if (forApp) return { desc, attach: 'لا تحتاج إلى إرفاق شيء؛ رابط الدرس داخل التعليمات' };
    return { parts: [{ fileData: { fileUri: url }, videoMetadata: { startOffset: (bt.a - 1) * 60 + 's', endOffset: bt.z * 60 + 's' } }], desc, lowRes: true };
  }
  if (K === 'audio') {
    const ab = await audioBytes(m, bt.a, bt.z);
    const range = `من الدقيقة ${fmtMin(bt.a - 1)} إلى الدقيقة ${fmtMin(bt.z)}`;
    const desc = ab.whole
      ? `المرفق التسجيل الصوتي للدرس كاملًا${m.url ? ' (مصدره: ' + m.url + ')' : ''}. اعمل على المقطع ${range} فقط. استمع إلى كلام الشيخ بدقّة. في العزو اكتب التوقيت بالدقائق.`
      : `المرفق مقطع صوتي من الدرس، يبدأ عند الدقيقة ${fmtMin(bt.a - 1)} من الدرس وينتهي عند الدقيقة ${fmtMin(bt.z)} تقريبًا. قد يبدأ المقطع أو ينتهي في وسط جملة فتجاوز ذلك. في العزو احسب التوقيت من بداية الدرس (أي أضف ${bt.a - 1} دقيقة إلى توقيت المقطع).`;
    if (forApp) return { files: [new File([ab.bytes], `${S(m.title).slice(0, 30)} ${bt.a - 1}-${bt.z}د.${m.ext || 'mp3'}`, { type: m.mime || 'audio/mpeg' })], desc, attach: 'أرفق الملف الصوتي الذي أرسلتَه من زر «أرسل الملف»' };
    if (ab.big) {
      if (!m.gfile || m.gfile.exp < Date.now()) { m.gfile = await uploadToGemini(ab.bytes, m.mime || 'audio/mpeg', m.title, say); await save(m); }
      return { parts: [{ fileData: { fileUri: m.gfile.uri, mimeType: m.gfile.mime } }], desc };
    }
    return { parts: [{ inlineData: { mimeType: m.mime || 'audio/mpeg', data: await b64(ab.bytes) } }], desc };
  }
  // web: يفتحها Gemini بنفسه
  const desc = `افتح هذا الرابط واقرأ محتواه كاملًا بعناية (مقال أو درس أو صفحة):\n${m.url}\nإن كان فيه تسجيل صوتي أو مرئي لا تستطيع سماعه فاعمل على النص المكتوب فقط. في العزو اكتب العنوان الفرعي الذي ورد فيه الكلام إن وُجد.`;
  return forApp ? { desc, attach: 'لا تحتاج إلى إرفاق شيء؛ الرابط داخل التعليمات' } : { parts: [], desc, tools: true };
}

/* ================= التعليمات ================= */

/* ================= تشغيل المهام ================= */
let RUN = null;
function runUI(on, t, msg, pct) {
  $('#runbar').classList.toggle('hidden', !on);
  if (t != null) $('#runT').textContent = t;
  if (msg != null) $('#runM').textContent = msg;
  if (pct != null) $('#runP').style.width = Math.max(3, Math.min(100, pct)) + '%';
}
async function task(title, fn) {
  if (RUN) { toast('هناك عملية جارية، انتظر حتى تنتهي'); return; }
  const ctrl = new AbortController(); RUN = { ctrl };
  runUI(true, title, '', 5);
  try { return await fn(ctrl.signal, (msg, pct) => runUI(true, null, msg, pct)); }
  catch (e) {
    if (e.code !== 'abort') openSheet(`<h3>تعذّر إتمام العملية</h3><div class="banner err">${esc(e.message)}</div>
      <div class="sheet-actions">${ST.via === 'key' ? '<button class="btn" data-act="viaApp">📋 استعمل النسخ واللصق</button>' : ''}<button class="btn" data-act="closeSheet">إغلاق</button></div>`);
  } finally { RUN = null; runUI(false); }
}
async function askGemini(parts, prompt, o, signal, say) {
  return aiTry(async model => {
    try {
      const r = await gemini(model, parts.concat([{ text: prompt }]), Object.assign({ signal }, o));
      if (o.json === false) return r.txt;
      const j = looseJSON(r.txt, o.key || 'pages'); if (!j) throw new AiError('وصلت نتيجة غير مفهومة.', 'parse');
      return j;
    } catch (e) { if (e.code === 'lowres') { o.lowRes = false; throw new AiError('', 'busy'); } throw e; }
  }, say || (() => {}), signal, o.fast);
}

/* ================= توليد الصفحات ================= */

/* ================= طريقة «النسخ واللصق» (جيميناي، ديب سيك، شات جي بي تي…) ================= */
let APP = null; // { prompt, files, apply(txt), kind }
function appKind(o) { if (o.kind) return o.kind; const m = M(VIEW.id); return m ? m.kind : 'text'; }
function appSheet(o) {
  APP = o;
  const a = AI(), n = a.n, kind = appKind(o), m = M(VIEW.id);
  const cant = !aiCan(kind);
  const fb = o.files && o.files.length ? `<button class="btn" data-act="appShare">📤 أرسل ${o.files.length > 1 ? 'الملفات' : 'الملف'} إلى ${n} <small>(${fmtSize(o.files.reduce((s, f) => s + f.size, 0))})</small></button>` : '';
  openSheet(`<h3>📋 ${esc(o.title)}</h3>${o.sub ? `<div class="hint" style="margin-top:-6px">${o.sub}</div>` : ''}
    <div class="aipick"><span>يُنسخ إلى:</span><button class="btn sm" data-act="aiMenu">🤖 ${n} ▾</button></div>
    ${cant ? `<div class="banner err">⚠️ ${n} ${AI_NEED[kind] || 'لا يناسب هذا المصدر'}، وقد يخترع كلامًا ليس في الدرس. <button class="btn sm" data-act="pickAI" data-v="gemini">استعمل جيميناي لهذا الجزء</button></div>` : ''}
    ${!cant && kind === 'pdf' && !aiCan('scan') ? `<div class="hint" style="margin:0 0 8px">إن كان الكتاب مصوَّرًا (صور صفحات لا نص) فقد لا يقرؤه ${n}؛ جيميناي وشات جي بي تي يقرآن المصوّر.</div>` : ''}
    <div class="step"><b>١</b><div>${fb ? 'أرسل ' + (o.files.length > 1 ? 'الملفات' : 'الملف') + ` إلى ${n}، ثم ` : ''}انسخ التعليمات وافتح ${n}.${fb}<a class="btn primary" href="${a.u}" target="_blank" rel="noopener" data-act="appCopy">📋 انسخ التعليمات وافتح ${n}</a></div></div>
    <div class="step"><b>٢</b><div>في ${n}: ${o.attach || 'الصق التعليمات'}، ثم الصق التعليمات وأرسل. انتظر حتى يكتمل الرد، ثم اضغط زر <b>النسخ</b>${o.code === false ? ' تحت الرد' : ' الذي في أعلى صندوق الكود'}.</div></div>
    <div class="step"><b>٣</b><div>ارجع إلى هنا واضغط:<button class="btn primary" data-act="appPasteGo">📥 الصق النتيجة</button></div></div>
    <label class="fld"><textarea id="apIn" rows="3" dir="auto" placeholder="أو الصق رد ${n} هنا بيدك ثم اضغط «إضافة»"></textarea></label>
    <div class="row"><button class="btn" data-act="appApply">إضافة</button><button class="btn" data-act="appMore">✂️ انسخ «أكمل»</button><button class="btn" data-act="closeSheet">إغلاق</button></div>
    <p class="hint">إن لم يفتح الزر ${n} فافتحه بنفسك والصق فيه؛ فالتعليمات منسوخة. وإن انقطع الرد فاضغط «انسخ أكمل» وأرسله في المحادثة نفسها، ثم انسخ الردّين معًا والصقهما هنا.</p>`);
}
let AIFROM = 'view';
function aiMenu() {
  AIFROM = APP && sheetOpen() ? 'app' : 'view';
  const kind = AIFROM === 'app' ? appKind(APP) : ((M(VIEW.id) || {}).kind || 'text');
  openSheet(`<h3>🤖 أين تنسخ التعليمات؟</h3><p class="hint" style="margin-top:-6px">كلها لها نسخ مجانية. يُحفظ اختيارك.</p>
    <div class="ailist">${AIS.map(a => { const ok = aiCan(kind, a); return `<button class="aiopt${a.k === ST.ai ? ' on' : ''}${ok ? '' : ' no'}" data-act="pickAI" data-v="${a.k}"><b>${a.k === ST.ai ? '✓ ' : ''}${a.n}</b><small>${esc(a.d)}${ok ? '' : ' — <span>لا يناسب هذا المصدر</span>'}</small></button>`; }).join('')}</div>
    <div class="sheet-actions"><button class="btn" data-act="${AIFROM === 'app' ? 'aiBack' : 'closeSheet'}">${AIFROM === 'app' ? 'رجوع' : 'إغلاق'}</button></div>`);
}
async function appApplyText(txt) {
  const o = APP; if (!o) { closeSheet(); return; }
  txt = String(txt || '').trim(); if (!txt) { toast(`لم أجد نصًا. انسخ رد ${AI().n} أولًا`, 3500); return; }
  closeSheet(); runUI(true, 'يعالج النتيجة…', '', 60);
  try { await o.apply(txt); APP = null; }
  catch (e) { toast(e.message || 'تعذّرت المعالجة', 4500); }
  finally { runUI(false); if (VIEW.name === 'memo' && M(VIEW.id)) renderMemo(M(VIEW.id), true); }
}
