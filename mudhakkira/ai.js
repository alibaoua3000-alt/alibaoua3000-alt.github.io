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
const SCHEMA = `أنواع الكتل (t):
- {"t":"p","tag":"وسم قصير اختياري مثل: التعريف/الحكم/الأصل","x":"فقرة"}
- {"t":"verse","x":"آية أو حديث أو بيت مهمّ","s":"المصدر: السورة والآية أو الراوي والمخرّج"}
- {"t":"dal","h":"الدليل","x":"نص الدليل أو القول المنقول","s":"قائله أو مخرّجه"}
- {"t":"table","head":["عمود١","عمود٢"],"rows":[["…","…"]],"w":[1,2]}  (٢–٤ أعمدة، ٢–٦ صفوف، w نسب عرض الأعمدة)
- {"t":"tree","root":"عنوان التقسيم","kids":[{"k":"القسم","d":"شرح قصير"}]}  (٢–٤ أقسام)
- {"t":"pair","a":{"k":"عنوان","x":"نص"},"b":{"k":"عنوان","x":"نص"}}  (مقارنة أو قولان)
- {"t":"bullets","items":["…","…"]}  (٢–٥ نقاط)
- {"t":"poem","lines":[["الشطر الأول","الشطر الثاني"]]}  (لأبيات المنظومات)
- {"t":"tip","x":"فائدة أو قاعدة أو خلاصة"}
- {"t":"warn","x":"تنبيه أو خطأ شائع"}`;
const RULES = `قواعد المحتوى (مهمّة جدًا):
١. الأمانة: لا تكتب إلا ما في المصدر. لا تخترع حديثًا ولا أثرًا ولا قولًا ولا تخريجًا ولا رقم صفحة. إن لم يذكر المصدر تخريج الحديث فاكتب اسم الصحابي فقط أو لا تكتب شيئًا.
٢. الآيات بنصّها الصحيح بين ﴿ ﴾ مع اسم السورة ورقم الآية. الأحاديث بلفظها كما في المصدر.
٣. التفصيل لا رؤوس الأقلام: التعريفات، والأقسام، والأقوال (القول الأول/الثاني) مع أدلتها، والترجيح، والفوائد، والتنبيهات.
٤. الصوت: اكتب بلساني أنا المُعِدّ مباشرةً، بصيغة المتكلّم، كأني أنا الذي أشرح للقارئ (أبيّن، أنبّه، أقول، والمسألة الأولى…). لا تُشِر أبدًا إلى صاحب الدرس أو المؤلّف أو الشارح: لا تكتب «قال الشيخ» ولا «ذكر المحاضر» ولا «استشهد الشيخ» ولا «بيّن المؤلّف» ولا «يرى الشارح» ولا «في هذا الدرس يتحدّث…»، ولا أفعالًا فاعلها الشيخ مستترًا (ذكرَ، نبّهَ، أشارَ، رجّحَ) بل: أذكرُ، أُنبّهُ، أُشيرُ، أُرجّحُ؛ بل اعرض كلامه وأدلّته وترجيحه على أنها شرحي أنا. أمّا أقوال العلماء الذين ينقل عنهم المصدر (كالنووي وابن تيمية وابن عبد البرّ) فتبقى منسوبة إليهم: «قال النووي رحمه الله: …».
٥. لا تنتقد أحدًا باسمه؛ إن ردّ المصدر على قول فاذكره منسوبًا إلى «بعض المعاصرين» أو «بعض أهل العلم» دون تسمية.
٦. العربية الفصحى فقط، ولا رموز تعبيرية.
٧. التشكيل: اشكُل النصّ كلّه شكلًا تامًّا صحيحًا (العناوين والنقاط والجداول وكل شيء)، ولا سيّما أواخر الكلمات بحسب موقعها الإعرابي (الضمّة والفتحة والكسرة والسكون والتنوين والشدّة)، حتى يقرأه القارئ بلا لحن. والآيات بضبط المصحف كاملًا. لا تترك كلمة بلا حركة آخرها.

قواعد الشكل:
- كل صفحة من ٥ إلى ٧ كتل، ومجموع نصّها نحو ١٤٠٠–١٨٠٠ حرف دون احتساب الحركات (صفحة A4 ممتلئة غير مزدحمة).
- لا بد في كل صفحة من كتلة مرئية واحدة على الأقل: جدول، أو شجرة تقسيم، أو مقارنة، أو صندوق دليل، أو آية.
- العنوان قصير جدًا: لا يزيد على ٢٨ حرفًا دون الحركات.
- "section": اسم الباب أو الفصل في كلمتين أو ثلاث.
- تنسيق داخل النصوص: **كلمة** للتغميق، ==عبارة== للتظليل الأصفر، {r:نص} أحمر، {g:نص} أخضر، {b:نص} أزرق، {o:نص} برتقالي. استعملها باعتدال على الكلمات المفتاحية.`;
function memoPrompt(m, bt, desc, app) {
  const prev = (m.raw || []).filter(p => !p.extra).slice(-10).map(p => `- الدرس ${p.lesson}: ${p.title}`).join('\n');
  const lastLesson = lastLessonOf(m);
  const whole = m.kind === 'web';
  return `أنت مؤلّف «مذكّرات دراسية ملوّنة» لطلاب العلم الشرعي، تكتب بالعربية الفصحى فقط.
المصدر: «${m.title}»${m.author ? ' — ' + m.author : ''}.
${desc}
${m.note ? 'ملاحظات المُعِدّ: ' + m.note + '\n' : ''}${STYLES[m.style] && STYLES[m.style].p ? 'نوع المذكّرة المطلوب: ' + STYLES[m.style].p + '\n' : ''}
المطلوب: حوّل ${whole ? 'المحتوى كله' : 'هذا الجزء'} إلى نحو ${bt.outN} صفحات من صفحات مذكّرة ملوّنة${whole ? ' (أقلّ إن كان قصيرًا، وأكثر قليلًا إن كان طويلًا)' : ''}. كل صفحة موضوع واحد متكامل، مرتّبة بترتيب المصدر، ولا تترك مسألة مهمّة فيه.
${prev ? `هذه آخر الصفحات التي أنجزتُها من قبل (لا تكرّرها، وأكمل بعدها):\n${prev}\nآخر رقم درس: ${lastLesson}. استمرّ في الترقيم، وابدأ درسًا جديدًا كل ٤–٦ صفحات أو عند بداية باب/فصل جديد.` : 'هذه أول دفعة: ابدأ بالدرس ١، ويمكن أن تكون أول صفحة مدخلًا تعريفيًّا بالموضوع.'}

${RULES}
- "src": موضع الصفحة في المصدر، بأرقام عربية.

${SCHEMA}

أعِد JSON فقط بهذا الشكل${app ? ' داخل صندوق كود واحد' : ''}:
{"pages":[{"lesson":${lastLesson || 1},"section":"…","title":"…","src":"…","blocks":[…]}],"ended":false}`;
}
const lastLessonOf = m => { const r = (m.raw || []).filter(p => !p.extra); return r.length ? r[r.length - 1].lesson : 0; };
function memoDigest(m, limit) {
  let out = '', n = 0;
  for (const p of m.raw.filter(x => !x.extra)) {
    const t = `■ الدرس ${p.lesson} — ${p.title}${p.src ? ' [' + p.src + ']' : ''}\n${pageText(p)}\n`;
    if (out.length + t.length > (limit || 400000)) break; out += t; n++;
  }
  return out;
}
function quizPrompt(m, n, app) {
  return `أنت معلّم يصنع اختبارًا لطلاب العلم من هذه المذكّرة «${m.title}». هذا محتواها:
<<<
${memoDigest(m)}
>>>
اصنع ${n} سؤالًا من نوع الاختيار من متعدّد، تغطّي المذكّرة كلها بالتوازن، متدرّجة من السهل إلى الصعب.
القواعد: كل سؤال له ٤ خيارات، واحد صحيح فقط، والخيارات الخاطئة معقولة غير سخيفة. لا تسأل إلا عمّا في المحتوى. اكتب شرحًا قصيرًا للجواب الصحيح، واذكر عنوان الصفحة التي فيها الجواب.
أعِد JSON فقط${app ? ' داخل صندوق كود واحد' : ''}:
{"questions":[{"q":"السؤال","options":["…","…","…","…"],"a":0,"why":"الشرح","page":"عنوان الصفحة"}]}`;
}
function summaryPrompt(m, app) {
  return `هذه مذكّرة دراسية «${m.title}». هذا محتواها:
<<<
${memoDigest(m)}
>>>
اكتب لها صفحتين ختاميّتين بنفس نظام الصفحات:
١. صفحة «الخلاصة الجامعة»: أهمّ مسائل المذكّرة كلها في جدول أو نقاط مركّزة.
٢. صفحة «الخريطة الذهنية»: شجرة تقسيم أو شجرتان تجمعان أبواب المذكّرة وأقسامها الكبرى، مع جدول صغير إن احتاج.
ثم إن كانت المذكّرة طويلة (أكثر من ٣٠ صفحة) فأضف صفحة ثالثة «أسئلة للمراجعة» فيها جدول سؤال/جواب مختصر.
${RULES}

${SCHEMA}

أعِد JSON فقط${app ? ' داخل صندوق كود واحد' : ''}:
{"pages":[{"lesson":${lastLessonOf(m) + 1},"section":"الخلاصة","title":"الخلاصة الجامعة","src":"","blocks":[…]}]}`;
}
function rewritePrompt(m, pg, ins, app) {
  return `هذه صفحة من مذكّرة دراسية ملوّنة بعنوان «${m.title}»، بصيغة JSON:
${JSON.stringify({ lesson: pg.lesson, section: pg.section, title: pg.title, src: pg.src, blocks: pg.blocks })}
أعد كتابتها بحسب هذا الطلب: «${ins}».
حافظ على الأمانة: لا تضف معلومة أو حديثًا أو عزوًا ليس في الصفحة إلا إن كان الطلب شرحًا لغويًّا أو تبسيطًا. أبقِ lesson وsection وsrc كما هي. إن طال المحتوى فاجعله صفحتين.
اكتبها بلساني أنا بصيغة المتكلّم دون «قال الشيخ» أو «ذكر المحاضر»، ومشكولة شكلًا تامًّا ولا سيّما أواخر الكلمات.
${SCHEMA}
أعِد JSON فقط${app ? ' داخل صندوق كود واحد' : ''}: {"pages":[…]}`;
}
function transcriptPrompt(m, a, z, desc) {
  return `${desc}
المطلوب: فرّغ كلام المتكلّم تفريغًا نصّيًا كاملًا حرفيًّا ${m.kind === 'yt' || m.kind === 'audio' ? `من الدقيقة ${fmtMin(a - 1)} إلى الدقيقة ${fmtMin(z)}` : ''}، بالعربية كما قيل، مع علامات الترقيم، وقسّمه فقرات.
- ضع في أول كل فقرة توقيتها بين معقوفين محسوبًا من بداية الدرس، مثل [12:30].
- اكتب الآيات بين ﴿ ﴾ والأحاديث بين « ».
- احذف التكرار الذي لا معنى له (مثل: إيه، يعني يعني) دون تغيير المعنى.
- إن لم تتبيّن كلمة فاكتب (…) ولا تخمّن.
أعِد النص فقط، بلا مقدّمة ولا تعليق.`;
}

/* ================= تطبيع الصفحات ================= */
// قصّ النص بعدد الحروف دون احتساب الحركات (النص مشكول)
function cutH(v, n) { const s = S(v); let c = 0; for (let i = 0; i < s.length; i++) { if (!/[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(s[i]) && ++c > n) return s.slice(0, i); } return s; }
const BT = ['p', 'verse', 'dal', 'table', 'tree', 'pair', 'bullets', 'poem', 'tip', 'warn'];
const toNum = v => parseInt(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);
function normBlock(b) {
  if (!b || !BT.includes(b.t)) return null;
  const x = { t: b.t };
  if (b.t === 'table') {
    x.head = (Array.isArray(b.head) ? b.head : []).map(S);
    x.rows = (Array.isArray(b.rows) ? b.rows : []).filter(Array.isArray).map(r => r.map(S));
    const n = Math.max(x.head.length, ...x.rows.map(r => r.length), 1);
    x.head = x.head.length ? Array.from({ length: n }, (_, i) => x.head[i] || '') : [];
    x.rows = x.rows.map(r => Array.from({ length: n }, (_, i) => r[i] || ''));
    x.w = Array.isArray(b.w) && b.w.length === n ? b.w.map(v => Math.max(0.5, Math.min(4, +v || 1))) : Array(n).fill(1);
    if (!x.rows.length) return null;
  } else if (b.t === 'tree') {
    x.root = S(b.root); x.kids = (Array.isArray(b.kids) ? b.kids : []).slice(0, 4).map(k => ({ k: S(k && k.k), d: S(k && k.d) })).filter(k => k.k || k.d);
    if (!x.kids.length) return null;
  } else if (b.t === 'pair') {
    x.a = { k: S(b.a && b.a.k), x: S(b.a && b.a.x) }; x.b = { k: S(b.b && b.b.k), x: S(b.b && b.b.x) };
  } else if (b.t === 'bullets') {
    x.items = (Array.isArray(b.items) ? b.items : []).map(S).filter(Boolean); if (!x.items.length) return null;
  } else if (b.t === 'poem') {
    x.lines = (Array.isArray(b.lines) ? b.lines : []).map(l => Array.isArray(l) ? [S(l[0]), S(l[1])] : [S(l), '']).filter(l => l[0] || l[1]); if (!x.lines.length) return null;
  } else {
    x.x = S(b.x); if (!x.x) return null;
    if (b.s) x.s = S(b.s); if (b.tag) x.tag = S(b.tag); if (b.h) x.h = S(b.h);
  }
  return x;
}
function normPages(o, m, opt) {
  opt = opt || {};
  const arr = (o && Array.isArray(o.pages)) ? o.pages : (Array.isArray(o) ? o : []);
  let last = opt.lesson || lastLessonOf(m) || 1;
  const out = [];
  for (const p of arr) {
    if (!p || typeof p !== 'object') continue;
    let lesson = toNum(p.lesson);
    if (!opt.keepLesson) { if (!(lesson >= last)) lesson = last; if (lesson > last + 1) lesson = last + 1; last = lesson; }
    else if (!(lesson > 0)) lesson = last;
    const blocks = (Array.isArray(p.blocks) ? p.blocks : []).map(normBlock).filter(Boolean);
    if (!blocks.length) continue;
    out.push({ id: uid(), lesson, section: cutH(p.section, 40), title: cutH(p.title, 60) || '—', src: S(p.src).slice(0, 80), blocks, voc: 1 });
  }
  return out;
}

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
async function addBatch(m, bt, o, via) {
  const pages = normPages(o, m);
  if (!pages.length) throw new AiError('لم تصل صفحات صالحة من Gemini. أعد المحاولة.', 'parse');
  const bid = uid();
  pages.forEach(p => { p.batch = bid; });
  const fitted = await fitAll(m, clone(pages));
  m.raw.push(...pages); m.pages.push(...fitted); m._li = null;
  m.batches = m.batches || [];
  m.batches.push({ id: bid, a: bt.a, z: bt.z, n: pages.length, via, at: Date.now() });
  m.cursor = bt.z;
  if (o && o.ended && (m.kind === 'yt' || m.kind === 'audio')) m.duration = Math.min(m.duration || 1e9, bt.z * 60);
  await save(m);
  return fitted.length;
}
async function genKey(m, all) {
  await task('يكتب Gemini الصفحات…', async (signal, say) => {
    const tot = totalUnits(m), U = KINDS[m.kind].unit;
    do {
      const bt = nextBatch(m, 'key'); if (!bt) break;
      say(`${m.kind === 'web' ? 'يقرأ الصفحة ويؤلّف' : `${U} ${AR(bt.a)}–${AR(bt.z)}${tot ? ' من ' + AR(tot) : ''}`} · قد يستغرق دقيقة أو أكثر`, tot ? (m.cursor || 0) / tot * 100 : 15);
      let src;
      try { src = await sourceParts(m, bt, false, s => say(s)); }
      catch (e) { if (e.code === 'toolarge') { m.spanCut = (m.spanCut || 1) * 2; await save(m); continue; } throw e; }
      let o;
      try { o = await askGemini(src.parts, memoPrompt(m, bt, src.desc, false), { lowRes: src.lowRes, tools: src.tools }, signal, s => say(s)); }
      catch (e) { if (e.code === 'toolarge' && m.kind !== 'web') { m.spanCut = (m.spanCut || 1) * 2; await save(m); continue; } throw e; }
      say('يضبط الصفحات على مقاس A4…');
      const n = await addBatch(m, bt, o, 'key');
      toast(`أُضيفت ${AR(n)} صفحات ✓`);
      if (VIEW.id === m.id) renderMemo(m, true);
      if (all && nextBatch(m, 'key')) await sleep(2500, signal);
    } while (all && !signal.aborted);
    if (!nextBatch(m, 'key')) { toast('اكتملت المذكّرة ✓ يمكنك تصديرها PDF', 4000); celebrate(); }
  });
  if (VIEW.id === m.id) renderMemo(m, true);
}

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
  finally { runUI(false); if (VIEW.name === 'memo') renderMemo(M(VIEW.id), true); }
}
async function genApp(m) {
  const bt = nextBatch(m, 'app'); if (!bt) { toast('اكتملت المذكّرة ✓'); return; }
  toast('يجهّز التعليمات…');
  const src = await sourceParts(m, bt, true);
  const tot = totalUnits(m);
  appSheet({
    title: 'الجزء التالي',
    sub: `${m.kind === 'web' ? 'الصفحة كاملة' : `${KINDS[m.kind].units} ${AR(bt.a)}–${AR(bt.z)}${tot ? ' من ' + AR(tot) : ''}`} · نحو ${AR(bt.outN)} صفحات`,
    prompt: memoPrompt(m, bt, src.desc, true), files: src.files, attach: src.attach,
    apply: async txt => { const o = looseJSON(txt); if (!o) throw new AiError('الرد غير مكتمل أو غير مفهوم. انسخ صندوق الكود كاملًا.'); const n = await addBatch(m, bt, o, 'app'); toast(`أُضيفت ${AR(n)} صفحات ✓`, 3000); if (!nextBatch(m, 'app')) celebrate(); }
  });
}

/* ================= الإضافات: اختبار، خلاصة، إعادة صياغة، تفريغ ================= */
function normQuiz(o) {
  return ((o && o.questions) || []).map(q => ({ q: S(q.q), options: (q.options || []).map(S).slice(0, 5), a: Math.max(0, toNum(q.a) || 0), why: S(q.why), page: S(q.page) }))
    .filter(q => q.q && q.options.length >= 2 && q.a < q.options.length);
}
async function makeQuiz(m, n) {
  const apply = async o => { const qs = normQuiz(o); if (!qs.length) throw new AiError('لم تصل أسئلة صالحة.'); m.quiz = { qs, at: Date.now(), best: m.quiz && m.quiz.best || 0 }; await save(m); toast(`جاهز: ${AR(qs.length)} سؤالًا ✓`); openQuiz(m); };
  if (ST.via === 'key') return task('يصنع Gemini الاختبار…', async (signal, say) => { say('يقرأ المذكّرة ويصوغ الأسئلة…', 40); await apply(await askGemini([], quizPrompt(m, n, false), { key: 'questions', temp: 0.5 }, signal, say)); });
  appSheet({ kind: 'text', title: 'اختبار المذكّرة', sub: `${AR(n)} سؤالًا من ${AR(m.raw.length)} صفحة`, prompt: quizPrompt(m, n, true), apply: async t => { const o = looseJSON(t, 'questions'); if (!o) throw new AiError('الرد غير مفهوم.'); await apply(o); } });
}
async function makeSummary(m) {
  const apply = async o => {
    m.raw = m.raw.filter(p => p.extra !== 'summary');
    const pages = normPages(o, m, { lesson: lastLessonOf(m) + 1, keepLesson: true }); if (!pages.length) throw new AiError('لم تصل صفحات صالحة.');
    pages.forEach(p => { p.extra = 'summary'; p.section = p.section || 'الخلاصة'; });
    m.raw.push(...pages); await relayout(m); await save(m); toast('أُضيفت الخلاصة والخريطة الذهنية ✓'); renderMemo(m); setTimeout(() => { const el = $$('.pv'); if (el.length) el[el.length - 1].scrollIntoView({ behavior: 'smooth' }); }, 300);
  };
  if (ST.via === 'key') return task('يكتب Gemini الخلاصة الجامعة…', async (signal, say) => { say('يقرأ المذكّرة كلها…', 40); await apply(await askGemini([], summaryPrompt(m, false), {}, signal, say)); });
  appSheet({ kind: 'text', title: 'الخلاصة الجامعة', prompt: summaryPrompt(m, true), apply: async t => { const o = looseJSON(t); if (!o) throw new AiError('الرد غير مفهوم.'); await apply(o); } });
}
async function rewritePage(m, di, ins) {
  const rawId = m.pages[di].rawId, ri = m.raw.findIndex(p => p.id === rawId); if (ri < 0) return;
  const pg = m.raw[ri];
  const apply = async o => {
    const pages = normPages(o, m, { lesson: pg.lesson, keepLesson: true }); if (!pages.length) throw new AiError('لم تصل صفحة صالحة.');
    pages.forEach(p => { p.batch = pg.batch; p.extra = pg.extra; p.lesson = pg.lesson; if (!p.section) p.section = pg.section; });
    m.raw.splice(ri, 1, ...pages);
    const b = (m.batches || []).find(x => x.id === pg.batch); if (b) b.n += pages.length - 1;
    await relayout(m); await save(m); toast('أُعيدت كتابة الصفحة ✓'); renderMemo(m, true);
  };
  if (ST.via === 'key') return task('يعيد Gemini كتابة الصفحة…', async (signal, say) => { say('«' + ins + '»', 40); await apply(await askGemini([], rewritePrompt(m, pg, ins, false), { fast: true }, signal, say)); });
  appSheet({ kind: 'text', title: 'إعادة كتابة الصفحة', sub: esc(ins), prompt: rewritePrompt(m, pg, ins, true), apply: async t => { const o = looseJSON(t); if (!o) throw new AiError('الرد غير مفهوم.'); await apply(o); } });
}
/* ================= تشكيل مذكّرة قائمة بالشكل نفسه ================= */
const noHarakat = t => String(t || '').replace(/[ً-ٰٟۖ-ۭـ]/g, '');
function tashPrompt(m, pages, app) {
  const data = pages.map(p => ({ id: p.id, lesson: p.lesson, section: p.section, title: p.title, src: p.src, blocks: p.blocks }));
  return `هذه ${AR(pages.length)} ${pages.length > 2 ? 'صفحات' : 'صفحة'} من مذكّرة دراسية ملوّنة بعنوان «${m.title}»، بصيغة JSON:
${JSON.stringify({ pages: data })}

المطلوب أمران فقط، مع إبقاء كل شيء آخر كما هو تمامًا:
١. التشكيل: اشكُل كل النصوص شكلًا تامًّا صحيحًا (العنوان، والقسم، والفقرات، والنقاط، والجداول، والبطاقات، والأشجار)، ولا سيّما أواخر الكلمات بحسب موقعها الإعرابي (الضمّة والفتحة والكسرة والسكون والتنوين والشدّة)، حتى يقرأها القارئ بلا لحن. والآيات بضبط المصحف كاملًا. لا تترك كلمة بلا حركة آخرها.
٢. الصوت: اجعل الكلام كله بصيغة المتكلّم بلساني أنا المُعِدّ، كأني أنا الذي أشرح للقارئ. كل عبارة تُشير إلى صاحب الدرس أو المؤلّف حوّلها إلى لساني: «قال الشيخ» و«ذكر المحاضر» و«استشهد الشيخ» و«بيّن المؤلّف» و«تكلّم الشيخ» و«يرى الشارح»، وكذلك الأفعال التي فاعلها الشيخ مستترًا (ذكرَ، نبّهَ، أشارَ، استدلَّ، رجّحَ، مثّلَ) والعبارات الوصفية مثل «يتناول الدرس» و«في هذا الدرس يُبيَّن» — كلها تصير: أذكرُ، أُنبّهُ، أُشيرُ، أستدلُّ، أُرجّحُ، أُمثّلُ، أتناولُ. أمّا أقوال العلماء الذين ينقل عنهم (كالنووي ومالك وابن تيمية) فتبقى منسوبة إليهم.

ممنوع منعًا باتًّا: تغيير عدد الصفحات، أو عدد الكتل أو ترتيبها أو أنواعها، أو حذف جملة أو اختصارها، أو إضافة معلومة، أو تغيير الأرقام، أو تغيير "id" و"lesson" و"src". وعلامات التنسيق (**…** و==…== و{r:…} و{g:…} و{b:…} و{o:…}) تبقى في مواضعها حول الكلمات نفسها.

أعِد JSON فقط بالشكل نفسه${app ? ' داخل صندوق كود واحد' : ''}: {"pages":[{"id":"…","lesson":…,"section":"…","title":"…","src":"…","blocks":[…]}]}`;
}
const tashTodo = (m, skip) => m.raw.filter(p => !p.voc && !(skip && skip.has(p.id)));
async function tashApply(m, group, o) {
  const arr = (o && Array.isArray(o.pages)) ? o.pages : [];
  let n = 0;
  group.forEach((pg, k) => {
    const got = arr.find(x => x && x.id === pg.id) || (arr.length === group.length ? arr[k] : null); if (!got) return;
    const np = normPages({ pages: [got] }, m, { lesson: pg.lesson, keepLesson: true })[0]; if (!np) return;
    // حماية من الاختصار: لا نقبل صفحة نقص نصّها كثيرًا عن الأصل
    if (noHarakat(pageText(np)).length < noHarakat(pageText(pg)).length * 0.85) return;
    const ri = m.raw.findIndex(p => p.id === pg.id); if (ri < 0) return;
    m.raw[ri] = Object.assign({}, pg, { section: np.section || pg.section, title: np.title || pg.title, blocks: np.blocks, voc: 1 });
    n++;
  });
  await relayout(m); await save(m);
  return n;
}
async function tashMemo(m, only) {
  const total = m.raw.length;
  if (ST.via === 'key') {
    return task('يشكّل Gemini المذكّرة بالشكل نفسه…', async (signal, say) => {
      const skip = new Set(); let ok = 0;
      while (!signal.aborted) {
        const g = only ? only.filter(p => !skip.has(p.id) && !p.voc) : tashTodo(m, skip).slice(0, 3);
        if (!g.length) break;
        const left = tashTodo(m).length;
        say(only ? 'يشكّل الصفحة…' : `بقي ${AR(left)} من ${AR(total)} صفحة`, (total - left) / total * 100);
        const o = await askGemini([], tashPrompt(m, g, false), {}, signal, say);
        const n = await tashApply(m, g, o); ok += n;
        g.forEach(p => skip.add(p.id));
        if (VIEW.name === 'memo') renderMemo(m, true);
        if (only) break;
      }
      const rest = tashTodo(m).length;
      toast(rest && !only ? `شُكّلت ${AR(ok)} صفحة، وبقيت ${AR(rest)} لم تكتمل — أعد المحاولة لها` : 'اكتمل التشكيل ✓', 4000);
    });
  }
  const g = only || tashTodo(m).slice(0, 5);
  if (!g.length) { toast('المذكّرة مشكولة كلها ✓'); return; }
  const left = tashTodo(m).length;
  appSheet({
    kind: 'text', title: '✨ تشكيل المذكّرة بالشكل نفسه',
    sub: only ? 'هذه الصفحة' : `${AR(g.length)} صفحات · بقي ${AR(left)} من ${AR(total)}`,
    prompt: tashPrompt(m, g, true),
    apply: async t => {
      const o = looseJSON(t); if (!o) throw new AiError('الرد غير مكتمل أو غير مفهوم. انسخ صندوق الكود كاملًا.');
      const n = await tashApply(m, g, o);
      if (!n) throw new AiError('لم تصل صفحات صالحة، أو اختُصر النص. أعد المحاولة.');
      const rest = tashTodo(m).length;
      toast(`شُكّلت ${AR(n)} صفحة ✓${rest && !only ? ' — بقي ' + AR(rest) : ''}`, 3000);
      if (rest && !only) setTimeout(() => tashMemo(m), 900);
    }
  });
}
const TSPAN = 15;
function nextTBatch(m) {
  const tot = totalUnits(m), cur = m.tcur || 0;
  if (m.kind === 'yt' || m.kind === 'audio') { if (tot && cur >= tot) return null; return { a: cur + 1, z: Math.min(tot || cur + TSPAN, cur + TSPAN) }; }
  return cur ? null : { a: 1, z: 1 };
}
async function transcribe(m, all) {
  const add = async (bt, txt) => { m.transcript = m.transcript || []; m.transcript.push({ a: bt.a, z: bt.z, text: String(txt).replace(/^```\w*\s*|```\s*$/g, '').trim() }); m.tcur = bt.z; await save(m); };
  if (ST.via === 'key') {
    return task('يفرّغ Gemini الدرس…', async (signal, say) => {
      const tot = totalUnits(m);
      do {
        const bt = nextTBatch(m); if (!bt) break;
        say(`الدقائق ${AR(bt.a - 1)}–${AR(bt.z)}${tot ? ' من ' + AR(tot) : ''}`, tot ? (m.tcur || 0) / tot * 100 : 30);
        const src = await sourceParts(m, bt, false, s => say(s));
        await add(bt, await askGemini(src.parts, transcriptPrompt(m, bt.a, bt.z, src.desc), { json: false, lowRes: src.lowRes, tools: src.tools, fast: true, temp: 0.1 }, signal, s => say(s)));
        if (VIEW.name === 'transcript') renderTranscript(m);
        if (all && nextTBatch(m)) await sleep(2000, signal);
      } while (all && !signal.aborted);
      renderTranscript(m);
    });
  }
  const bt = nextTBatch(m); if (!bt) { toast('اكتمل التفريغ ✓'); return; }
  const src = await sourceParts(m, bt, true);
  appSheet({ title: 'تفريغ الدرس', sub: `الدقائق ${AR(bt.a - 1)}–${AR(bt.z)}`, prompt: transcriptPrompt(m, bt.a, bt.z, src.desc), files: src.files, attach: src.attach, code: false,
    apply: async t => { await add(bt, t); toast('أُضيف التفريغ ✓'); renderTranscript(m); } });
}
