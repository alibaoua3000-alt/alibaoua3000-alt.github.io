'use strict';
/* ================= تعليمات توليد الشرائح ================= */
const canvasBlob = (c, type, q) => new Promise(res => c.toBlob(b => res(b), type, q));
const SLIDE_SCHEMA = `أنواع الشرائح (t):
- {"t":"section","title":"عنوان الباب أو الفصل","x":"سطر تعريفي قصير اختياري"}  (فاصل يبدأ به كل باب)
- {"t":"bullets","title":"…","items":["…","…"]}  (٣–٦ نقاط)
- {"t":"cards","title":"…","items":[{"k":"عنوان","d":"شرح قصير"}]}  (٢–٦ بطاقات: تعريف لغة/اصطلاحًا، شروط، أركان، فوائد…)
- {"t":"tree","title":"…","root":"المقسوم","kids":[{"k":"القسم","d":"شرحه"}]}  (٢–٥ أقسام)
- {"t":"compare","title":"…","a":{"k":"القول الأول","items":["…"]},"b":{"k":"القول الثاني","items":["…"]}}  (قولان، أو فرق بين أمرين)
- {"t":"steps","title":"…","items":[{"k":"المرحلة","d":"شرح"}]}  (٣–٦ خطوات أو مراحل أو ترتيب زمني)
- {"t":"table","title":"…","head":["…","…"],"rows":[["…","…"]],"w":[1,2]}  (٢–٤ أعمدة، ٢–٦ صفوف)
- {"t":"verse","title":"…","x":"نص الآية أو الحديث كاملًا","s":"السورة والآية، أو الراوي والمخرّج"}
- {"t":"quote","title":"…","x":"قول عالم أو قاعدة","s":"قائله ومصدره"}
- {"t":"question","title":"سؤال للنقاش","x":"السؤال"}  (وجوابه في note)
- {"t":"summary","title":"خلاصة الباب","items":["…"]}  (في آخر كل باب)`;
const SLIDE_RULES = `قواعد المحتوى (مهمّة جدًا):
١. الأمانة: لا تكتب إلا ما في المصدر. لا تخترع حديثًا ولا أثرًا ولا قولًا ولا تخريجًا. إن لم يذكر المصدر تخريج الحديث فاكتب اسم الصحابي فقط أو لا تكتب شيئًا.
٢. الآيات بنصّها الصحيح بين ﴿ ﴾ مع السورة ورقم الآية، والأحاديث بلفظها كما في المصدر.
٣. الشريحة لا تحمل فقرات: عبارات مركّزة واضحة. والشرح والأمثلة والأدلة الزائدة تكتبها في "note" (ملاحظاتي: ما أقوله أنا وأنا أعرض الشريحة، بصيغة المتكلّم، من ٢ إلى ٥ جمل).
٤. الصوت: أنا الذي سأعرض الشرائح وأشرحها، فاكتب كل شيء بلساني مباشرةً بصيغة المتكلّم. لا تُشِر أبدًا إلى صاحب الدرس أو المؤلّف أو المحاضر: لا «قال الشيخ» ولا «ذكر المحاضر» ولا «استشهد الشيخ» ولا «بيّن المؤلّف»؛ بل اعرض كلامه وأدلّته وترجيحه على أنها شرحي. أمّا أقوال العلماء الذين ينقل عنهم المصدر (كالنووي وابن تيمية) فتبقى منسوبة إليهم.
٥. لا تنتقد أحدًا باسمه؛ إن ردّ المصدر على قول فانسبه إلى «بعض المعاصرين» أو «بعض أهل العلم».
٦. العربية الفصحى فقط، ولا رموز تعبيرية.
٧. التشكيل: اشكُل كل النصوص شكلًا تامًّا صحيحًا (العناوين والنقاط والبطاقات والجداول والملاحظات)، ولا سيّما أواخر الكلمات بحسب إعرابها، حتى أقرأها بلا لحن. والآيات بضبط المصحف.

قواعد الشكل:
- نوّع أنواع الشرائح بحسب المحتوى: تقسيم ← tree، خلاف ← compare، تعريفات وشروط ← cards، مراحل ← steps، دليل ← verse. ولا تكرّر النوع نفسه أكثر من مرّتين متتاليتين.
- العنوان لا يزيد على ٤٠ حرفًا، والنقطة لا تزيد على ١١٠ أحرف، والبطاقة: عنوانها كلمات قليلة وشرحها لا يزيد على ١٤٠ حرفًا (كل ذلك دون احتساب الحركات).
- "src": موضع الشريحة في المصدر (صفحة أو دقيقة) بأرقام عربية.
- تنسيق داخل النصوص: **كلمة** للتغميق، ==عبارة== للتمييز بلون العرض. باعتدال.`;
function slidesDone(dk) { return (dk.slides || []).filter(s => !s.extra); }
function deckPrompt(dk, bt, desc, app) {
  const done = slidesDone(dk), prev = done.slice(-12).map(s => `- ${s.t === 'section' ? '【باب】 ' : ''}${s.title}`).join('\n');
  const whole = dk.kind === 'web';
  return `أنت مصمّم عروض تقديمية (PowerPoint) لدروس ومحاضرات شرعية، تكتب بالعربية الفصحى المشكولة. أنا الذي سأعرض الشرائح على طلابي وأشرح منها، فاكتبها بلساني.
المصدر: «${dk.title}»${dk.author ? ' — ' + dk.author : ''}.
${desc}
${dk.note ? 'ملاحظات المُعِدّ: ' + dk.note + '\n' : ''}
المطلوب: حوّل ${whole ? 'المحتوى كله' : 'هذا الجزء'} إلى نحو ${bt.outN} شريحة${whole ? ' (أقلّ إن كان قصيرًا، وأكثر قليلًا إن كان طويلًا)' : ''}، مرتّبة بترتيب المصدر، تغطّي مسائله كلها.
${prev ? `هذه آخر الشرائح التي أنجزتُها من قبل (لا تكرّرها، وأكمل بعدها):\n${prev}` : 'هذه أول دفعة: ابدأ بشريحة "section" للباب الأول، ويمكن أن تكون بعدها شريحة تعريفية بالموضوع.'}

${SLIDE_RULES}

${SLIDE_SCHEMA}

أعِد JSON فقط${app ? ' داخل صندوق كود واحد' : ''}:
{"slides":[{"t":"…","title":"…",…,"note":"…","src":"…"}],"ended":false}`;
}
function deckDigest(dk, limit) {
  let out = '';
  for (const s of slidesDone(dk)) { const t = `■ ${s.title}\n${slideText(s)}${s.note ? '\n(شرح: ' + s.note + ')' : ''}\n`; if (out.length + t.length > (limit || 300000)) break; out += t; }
  return out;
}
function reviewPrompt(dk, app) {
  return `هذا عرض تقديمي بعنوان «${dk.title}». هذا محتواه:
<<<
${deckDigest(dk)}
>>>
اصنع له شرائح ختامية للمراجعة:
١. شريحة "section" بعنوان «المراجعة».
٢. شريحة أو شريحتان "summary" تجمعان أهمّ مسائل العرض كله.
٣. شريحة "tree" أو "cards" تجمع أبواب العرض وأقسامه الكبرى (خريطة الدرس).
٤. من ٣ إلى ٥ شرائح "question" لأسئلة المراجعة والنقاش، وجواب كل سؤال في note.
لا تكتب إلا ما في المحتوى. اكتب بلساني بصيغة المتكلّم، مشكولًا شكلًا تامًّا ولا سيّما أواخر الكلمات.
${SLIDE_SCHEMA}
أعِد JSON فقط${app ? ' داخل صندوق كود واحد' : ''}: {"slides":[…]}`;
}
function rewriteSlidePrompt(dk, s, ins, app) {
  const o = Object.assign({}, s); delete o.id; delete o.batch; delete o.sec; delete o.extra;
  return `هذه شريحة من عرض تقديمي بعنوان «${dk.title}»، بصيغة JSON:
${JSON.stringify(o)}
أعد كتابتها بحسب هذا الطلب: «${ins}».
حافظ على الأمانة: لا تضف معلومة أو حديثًا أو عزوًا ليس فيها إلا إن كان الطلب شرحًا أو تبسيطًا. يجوز أن تغيّر نوع الشريحة إن كان أنسب، وإن طال المحتوى فاجعله شريحتين. اكتب بلساني بصيغة المتكلّم دون «قال الشيخ» أو «ذكر المحاضر»، مشكولًا شكلًا تامًّا ولا سيّما أواخر الكلمات.
${SLIDE_SCHEMA}
أعِد JSON فقط${app ? ' داخل صندوق كود واحد' : ''}: {"slides":[…]}`;
}

/* ================= تطبيع الشرائح ================= */
const STYPES = ['section', 'bullets', 'cards', 'tree', 'compare', 'steps', 'table', 'verse', 'quote', 'question', 'summary', 'text'];
// قصّ بعدد الحروف دون احتساب الحركات (النص مشكول)
const cut = (v, n) => { const s = S(v); let c = 0; for (let i = 0; i < s.length; i++) { if (!/[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(s[i]) && ++c > n) return s.slice(0, i); } return s; };
function normSlide(s) {
  if (!s || typeof s !== 'object') return null;
  let t = S(s.t || s.type).toLowerCase(); if (!STYPES.includes(t)) t = Array.isArray(s.items) ? 'bullets' : s.x ? 'text' : null;
  if (!t) return null;
  const o = { t, title: cut(s.title, 90), note: S(s.note).slice(0, 2500), src: cut(s.src, 60) };
  const kd = a => (Array.isArray(a) ? a : []).map(k => typeof k === 'string' ? { k: '', d: S(k) } : { k: cut(k && (k.k || k.title), 80), d: cut(k && (k.d || k.x || k.desc), 300) }).filter(k => k.k || k.d);
  if (t === 'bullets' || t === 'summary') { o.items = (Array.isArray(s.items) ? s.items : []).map(x => typeof x === 'string' ? cut(x, 220) : cut(x && (x.k ? x.k + ': ' + (x.d || '') : x.d), 220)).filter(Boolean).slice(0, 7); if (!o.items.length) return null; }
  else if (t === 'cards' || t === 'steps') { o.items = kd(s.items).slice(0, 6); if (!o.items.length) return null; }
  else if (t === 'tree') { o.root = cut(s.root, 90); o.kids = kd(s.kids || s.items).slice(0, 5); if (!o.kids.length) return null; }
  else if (t === 'compare') { const side = v => ({ k: cut(v && v.k, 60), items: (v && Array.isArray(v.items) ? v.items : []).map(x => cut(x, 200)).filter(Boolean).slice(0, 6) }); o.a = side(s.a); o.b = side(s.b); if (!o.a.items.length && !o.b.items.length) return null; }
  else if (t === 'table') {
    o.head = (Array.isArray(s.head) ? s.head : []).map(x => cut(x, 60));
    o.rows = (Array.isArray(s.rows) ? s.rows : []).filter(Array.isArray).map(r => r.map(x => cut(x, 160))).slice(0, 7);
    const n = Math.min(5, Math.max(o.head.length, ...o.rows.map(r => r.length), 1));
    o.head = o.head.length ? Array.from({ length: n }, (_, i) => o.head[i] || '') : [];
    o.rows = o.rows.map(r => Array.from({ length: n }, (_, i) => r[i] || ''));
    o.w = Array.isArray(s.w) && s.w.length === n ? s.w.map(v => Math.max(0.5, Math.min(4, +v || 1))) : Array(n).fill(1);
    if (!o.rows.length) return null;
  } else { o.x = cut(s.x || s.text, 700); if (s.s) o.s = cut(s.s, 120); if (!o.x && t !== 'section') return null; if (t === 'verse' && /﴿/.test(o.x)) o.q = 1; }
  if (!o.title && t !== 'section') o.title = t === 'question' ? 'سؤال للنقاش' : t === 'summary' ? 'الخلاصة' : '';
  return o;
}
function secOf(dk) { const s = dk.slides || []; return s.length ? s[s.length - 1].sec || 0 : 0; }
function normSlides(o, dk, opt) {
  const arr = (o && Array.isArray(o.slides)) ? o.slides : (o && Array.isArray(o.pages)) ? o.pages : Array.isArray(o) ? o : [];
  let sec = opt && opt.sec != null ? opt.sec : secOf(dk);
  const out = [];
  for (const s of arr) { const n = normSlide(s); if (!n) continue; if (n.t === 'section') sec++; n.sec = Math.max(sec, 0); n.id = uid(); out.push(n); }
  return out;
}
function slideText(s) {
  const L = [];
  if (s.x) L.push(plainT(s.x)); if (s.s) L.push('(' + s.s + ')'); if (s.root) L.push(s.root);
  (s.items || []).forEach(x => L.push(typeof x === 'string' ? plainT(x) : plainT((x.k ? x.k + ': ' : '') + x.d)));
  (s.kids || []).forEach(x => L.push(plainT(x.k + ': ' + x.d)));
  if (s.a) L.push(s.a.k + ': ' + s.a.items.join('، ')); if (s.b) L.push(s.b.k + ': ' + s.b.items.join('، '));
  if (s.rows) { if (s.head && s.head.some(Boolean)) L.push(s.head.join(' | ')); s.rows.forEach(r => L.push(r.join(' | '))); }
  return L.join('\n');
}
function renumberSecs(dk) { let sec = 0; (dk.slides || []).forEach(s => { if (s.t === 'section') sec++; s.sec = sec; }); }

/* ================= التوليد ================= */
async function addBatch(dk, bt, o, via) {
  const sl = normSlides(o, dk);
  if (!sl.length) throw new AiError('لم تصل شرائح صالحة. أعد المحاولة.', 'parse');
  const bid = uid(); sl.forEach(s => { s.batch = bid; });
  // تُحفظ الشرائح قبل شرائح المراجعة إن وُجدت
  const ri = dk.slides.findIndex(s => s.extra === 'review');
  if (ri >= 0) dk.slides.splice(ri, 0, ...sl); else dk.slides.push(...sl);
  renumberSecs(dk);
  dk.batches = dk.batches || []; dk.batches.push({ id: bid, a: bt.a, z: bt.z, n: sl.length, via, at: Date.now() });
  dk.cursor = bt.z;
  if (o && o.ended && (dk.kind === 'yt' || dk.kind === 'audio')) dk.duration = Math.min(dk.duration || 1e9, bt.z * 60);
  await save(dk);
  return sl.length;
}
async function genKey(dk, all) {
  await task('يكتب Gemini الشرائح…', async (signal, say) => {
    const tot = totalUnits(dk), U = KINDS[dk.kind].unit;
    do {
      const bt = nextBatch(dk, 'key'); if (!bt) break;
      say(`${dk.kind === 'web' ? 'يقرأ الصفحة ويصمّم الشرائح' : `${U} ${AR(bt.a)}–${AR(bt.z)}${tot ? ' من ' + AR(tot) : ''}`} · قد يستغرق دقيقة`, tot ? (dk.cursor || 0) / tot * 100 : 15);
      let src;
      try { src = await sourceParts(dk, bt, false, s => say(s)); }
      catch (e) { if (e.code === 'toolarge') { dk.spanCut = (dk.spanCut || 1) * 2; await save(dk); continue; } throw e; }
      let o;
      try { o = await askGemini(src.parts, deckPrompt(dk, bt, src.desc, false), { lowRes: src.lowRes, tools: src.tools, key: 'slides' }, signal, s => say(s)); }
      catch (e) { if (e.code === 'toolarge' && dk.kind !== 'web') { dk.spanCut = (dk.spanCut || 1) * 2; await save(dk); continue; } throw e; }
      const n = await addBatch(dk, bt, o, 'key');
      toast(`أُضيفت ${AR(n)} شريحة ✓`);
      if (VIEW.id === dk.id) renderMemo(dk, true);
      if (all && nextBatch(dk, 'key')) await sleep(2500, signal);
    } while (all && !signal.aborted);
    if (!nextBatch(dk, 'key')) { toast('اكتمل العرض ✓ صدّره PowerPoint', 4000); celebrate(); }
  });
  if (VIEW.id === dk.id) renderMemo(dk, true);
}
async function genApp(dk) {
  const bt = nextBatch(dk, 'app'); if (!bt) { toast('اكتمل العرض ✓'); return; }
  toast('يجهّز التعليمات…');
  const src = await sourceParts(dk, bt, true), tot = totalUnits(dk);
  appSheet({
    title: 'الجزء التالي',
    sub: `${dk.kind === 'web' ? 'الصفحة كاملة' : `${KINDS[dk.kind].units} ${AR(bt.a)}–${AR(bt.z)}${tot ? ' من ' + AR(tot) : ''}`} · نحو ${AR(bt.outN)} شريحة`,
    prompt: deckPrompt(dk, bt, src.desc, true), files: src.files, attach: src.attach,
    apply: async txt => { const o = looseJSON(txt, 'slides'); if (!o) throw new AiError('الرد غير مكتمل أو غير مفهوم. انسخ صندوق الكود كاملًا.'); const n = await addBatch(dk, bt, o, 'app'); toast(`أُضيفت ${AR(n)} شريحة ✓`, 3000); if (!nextBatch(dk, 'app')) celebrate(); }
  });
}
async function makeReview(dk) {
  const apply = async o => {
    dk.slides = dk.slides.filter(s => s.extra !== 'review');
    const sl = normSlides(o, dk); if (!sl.length) throw new AiError('لم تصل شرائح صالحة.');
    sl.forEach(s => { s.extra = 'review'; }); dk.slides.push(...sl); renumberSecs(dk); await save(dk);
    toast('أُضيفت شرائح المراجعة ✓'); renderMemo(dk); setTimeout(() => { const el = $$('.sv'); if (el.length) el[el.length - 1].scrollIntoView({ behavior: 'smooth' }); }, 300);
  };
  if (ST.via === 'key') return task('يصنع Gemini شرائح المراجعة…', async (signal, say) => { say('يقرأ العرض كله…', 40); await apply(await askGemini([], reviewPrompt(dk, false), { key: 'slides' }, signal, say)); });
  appSheet({ kind: 'text', title: 'شرائح المراجعة', prompt: reviewPrompt(dk, true), apply: async t => { const o = looseJSON(t, 'slides'); if (!o) throw new AiError('الرد غير مفهوم.'); await apply(o); } });
}
async function rewriteSlide(dk, i, ins) {
  const s = dk.slides[i]; if (!s) return;
  const apply = async o => {
    const sl = normSlides(o, dk, { sec: s.t === 'section' ? s.sec - 1 : s.sec }); if (!sl.length) throw new AiError('لم تصل شريحة صالحة.');
    sl.forEach(x => { x.batch = s.batch; x.extra = s.extra; if (!x.src) x.src = s.src; });
    dk.slides.splice(i, 1, ...sl); renumberSecs(dk);
    const b = (dk.batches || []).find(x => x.id === s.batch); if (b) b.n += sl.length - 1;
    await save(dk); toast('أُعيدت كتابة الشريحة ✓'); renderMemo(dk, true);
  };
  if (ST.via === 'key') return task('يعيد Gemini كتابة الشريحة…', async (signal, say) => { say('«' + ins + '»', 40); await apply(await askGemini([], rewriteSlidePrompt(dk, s, ins, false), { fast: true, key: 'slides' }, signal, say)); });
  appSheet({ kind: 'text', title: 'إعادة كتابة الشريحة', sub: esc(ins), prompt: rewriteSlidePrompt(dk, s, ins, true), apply: async t => { const o = looseJSON(t, 'slides'); if (!o) throw new AiError('الرد غير مفهوم.'); await apply(o); } });
}
