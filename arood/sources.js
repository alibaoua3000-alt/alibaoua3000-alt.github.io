'use strict';
/* ================= إضافة مصدر ================= */
const FORM_HEAD = { link: '🔗 عرض من رابط', pdf: '📕 عرض من كتاب PDF', doc: '📝 عرض من ملف وورد أو نص', audio: '🎧 عرض من ملف صوتي أو مرئي', images: '📸 عرض من صور صفحات', paste: '✍️ عرض من نص ملصق' };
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
  openSheet(`<h3>${m.id ? 'تعديل بيانات العرض' : FORM_HEAD[k]}</h3>
    ${m.id ? '' : sourceInput(k)}
    <label class="fld"><span>عنوان العرض</span><input id="fTitle" value="${esc(m.title || '')}" placeholder="يُؤخذ من المصدر إن تركته"></label>
    <div class="two"><label class="fld"><span>المؤلف أو الشيخ</span><input id="fAuthor" value="${esc(m.author || '')}"></label>
    <label class="fld"><span>اسم قصير يظهر في التذييل</span><input id="fShort" value="${esc(m.short || '')}" placeholder="مثل: أشراط الساعة"></label></div>
    <label class="fld"><span>سطر تحت العنوان في شريحة الغلاف (اختياري)</span><input id="fSub" value="${esc(m.subtitle || '')}"></label>
    <div class="set-row"><div class="lab">حجم العرض</div><div class="seg" id="fDens">${Object.entries(DENS).map(([key, v]) => `<button class="${d === key ? 'on' : ''}" data-act="pickOne" data-v="${key}">${v.label}</button>`).join('')}</div>
    <p class="hint">${m.id ? `المختصر شريحة لكل ${AR(DENS.short[cls])} ${cls === 'timed' ? 'دقائق' : 'صفحات'}، والمفصّل شريحة لكل ${AR(DENS.long[cls])}.` : 'مختصر: رؤوس المسائل · متوسط: متوازن · مفصّل: شرائح أكثر تغطّي كل مسألة.'}</p></div>
    <label class="fld"><span>ملاحظات للذكاء الاصطناعي (اختياري)</span><textarea id="fNote" rows="2" placeholder="مثل: ركّز على الأدلة والترجيح، واذكر قول المالكية">${esc(m.note || '')}</textarea></label>
    <div class="sheet-actions"><button class="btn primary" data-act="saveMemo" data-k="${k}" data-id="${m.id || ''}">${m.id ? 'حفظ' : 'إنشاء العرض'}</button><button class="btn" data-act="closeSheet">إلغاء</button></div>`);
}
const formVals = () => ({ title: $('#fTitle').value.trim(), author: $('#fAuthor').value.trim(), short: $('#fShort').value.trim(), subtitle: $('#fSub').value.trim(), note: $('#fNote').value.trim(), density: ($('#fDens .on') || { dataset: { v: 'mid' } }).dataset.v });
function newMemo(kind, v) {
  return Object.assign({ id: uid(), kind, slides: [], batches: [], cursor: 0, created: Date.now(), look: clone(ST.look), by: ST.author }, v);
}
async function finishMemo(m) {
  if (!m.title) m.title = 'عرض جديد';
  if (!m.short) m.short = m.title.replace(/[«»"()]/g, '').split(/\s+/).slice(0, 2).join(' ');
  await save(m); if (!M(m.id)) MEMOS.push(m);
  closeSheet(); runUI(false); go('memo', m.id);
  toast('أُنشئ العرض ✓ اضغط «ابدأ التوليد»', 3500);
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


let EXP = null;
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

