'use strict';
/* ================= Gemini بالمفتاح ================= */
let MODEL_CACHE = null;
async function listModels() {
  if (MODEL_CACHE) return MODEL_CACHE;
  const key = (ST.key || '').trim(); if (!key) return [];
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=' + encodeURIComponent(key));
    if (!r.ok) return [];
    const j = await r.json();
    const ok = (j.models || []).filter(x => (x.supportedGenerationMethods || []).includes('generateContent'))
      .map(x => ({ id: x.name.replace(/^models\//, '') }))
      .filter(x => /^gemini/.test(x.id) && !/(tts|image|live|embed|audio|robotics|computer|learnlm|nano|veo|imagen|thinking-exp|aqa|native)/i.test(x.id));
    const ver = id => { const m = id.match(/gemini-(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
    const tier = id => /flash-lite/.test(id) ? 1 : /flash/.test(id) ? 2 : /pro/.test(id) ? 3 : 0;
    ok.sort((a, b) => tier(b.id) - tier(a.id) || ver(b.id) - ver(a.id) || (/preview|exp/.test(a.id) ? 1 : 0) - (/preview|exp/.test(b.id) ? 1 : 0));
    MODEL_CACHE = ok; return ok;
  } catch (e) { return []; }
}
async function modelChain() {
  const list = await listModels();
  const pick = re => (list.find(x => re.test(x.id)) || {}).id;
  // الأسرع أولًا لأن الحدّ المجاني لـ Pro صغير، ثم Pro، ثم الأخفّ
  const chain = [ST.model !== 'auto' ? ST.model : null, pick(/flash(?!-lite)/), 'gemini-flash-latest', 'gemini-2.5-flash', pick(/pro/), 'gemini-2.5-pro', pick(/flash-lite/), 'gemini-flash-lite-latest'];
  return chain.filter((v, i, a) => v && a.indexOf(v) === i);
}
async function gemini(model, prompt, o) {
  const key = (ST.key || '').trim();
  if (!key) throw new AiError('أضف مفتاح Gemini من الإعدادات ⚙️، أو اختر طريقة «نسخ ولصق».', 'nokey');
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: o.temp ?? 0.5, maxOutputTokens: 32768 } };
  if (o.search) body.tools = [{ google_search: {} }]; else body.generationConfig.responseMimeType = 'application/json';
  let r, j = null;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: o.signal });
  } catch (e) {
    if (o.signal && o.signal.aborted) throw new AiError('أُلغي.', 'abort');
    throw new AiError('تعذّر الاتصال بخدمة Gemini. تحقّق من الإنترنت.', 'net');
  }
  try { j = await r.json(); } catch (e) {}
  const msg = (j && j.error && j.error.message) || '';
  if (r.status === 404) throw new AiError('النموذج غير متاح: ' + model, 'model');
  if (!r.ok) {
    if (/api key/i.test(msg) || r.status === 401) throw new AiError('مفتاح Gemini غير صالح. راجعه في الإعدادات ⚙️.', 'key');
    if (r.status === 403) throw new AiError('المفتاح مرفوض أو غير مفعّل. راجعه في الإعدادات ⚙️.', 'key');
    if (r.status === 429) { const e = new AiError('بلغتَ الحدّ المجاني المؤقت.', 'quota'); e.zero = /limit:\s*0\b/.test(msg); throw e; }
    if (r.status >= 500) throw new AiError('خدمة Gemini مشغولة الآن.', 'busy');
    if (o.search && /tool|search|grounding/i.test(msg)) throw new AiError('', 'notool');
    throw new AiError('تعذّرت المعالجة' + (msg ? ': ' + msg.slice(0, 200) : '.'), 'bad');
  }
  const cand = j && j.candidates && j.candidates[0];
  if (!cand) {
    if (j && j.promptFeedback && j.promptFeedback.blockReason) throw new AiError('رفض Gemini معالجة هذا الطلب.', 'blocked');
    throw new AiError('لم يُرجِع Gemini نتيجة.', 'empty');
  }
  const txt = ((cand.content && cand.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (!txt.trim()) throw new AiError('لم يُرجِع Gemini نتيجة.', 'empty');
  const gm = cand.groundingMetadata || cand.grounding_metadata || {};
  const src = (gm.groundingChunks || gm.grounding_chunks || []).map(c => c.web).filter(Boolean).map(w => ({ t: S(w.title), u: S(w.uri) })).slice(0, 8);
  return { txt, src };
}
async function aiTry(build, say, signal) {
  const models = await modelChain(); let last = null, sawBusy = false, sawQuota = false;
  for (let mi = 0; mi < models.length; mi++) {
    for (let at = 0; at < 3; at++) {
      if (at) {
        const q = last && last.code === 'quota';
        say(q ? 'بلغ الحدّ المؤقت، أنتظر قليلًا ثم أكمل…' : 'Gemini مشغول، أعيد المحاولة…');
        await sleep(q ? 35000 : (at === 1 ? 4000 : 10000), signal);
      }
      try { return await build(models[mi]); }
      catch (e) {
        last = e;
        if (['abort', 'key', 'nokey', 'blocked', 'notfound'].includes(e.code)) throw e;
        if (e.code === 'notool') { at--; continue; } // نعيد بلا بحث
        if (e.code === 'busy') { sawBusy = true; continue; }
        if (['empty', 'parse', 'net'].includes(e.code)) continue;
        if (e.code === 'quota') { sawQuota = true; if (e.zero) break; if (at < 1) continue; break; }
        if (e.code === 'model' || e.code === 'bad') break;
        throw e;
      }
    }
    if (mi + 1 < models.length) say('أجرّب نموذجًا آخر من Gemini…');
  }
  if (sawQuota) throw new AiError('بلغتَ الحدّ المجاني المؤقت. انتظر دقيقة ثم أكمل، أو استعمل «نسخ ولصق».', 'quota');
  if (sawBusy) throw new AiError('خدمة Gemini مشغولة الآن رغم إعادة المحاولة. أعد بعد قليل، أو استعمل «نسخ ولصق».', 'busy');
  throw last || new AiError('تعذّر التوليد.', 'x');
}
function looseJSON(t) {
  t = String(t || '').trim().replace(/^[\s\S]*?```(?:json)?\s*/i, m => /```/.test(m) ? '' : m).replace(/\s*```[\s\S]*$/, '');
  try { return JSON.parse(t); } catch (e) {}
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  if (s >= 0 && e > s) { try { return JSON.parse(t.slice(s, e + 1)); } catch (er) {} }
  const a = t.indexOf('['), z = t.lastIndexOf(']');
  if (a >= 0 && z > a) { try { return { items: JSON.parse(t.slice(a, z + 1)) }; } catch (er) {} }
  return null;
}
// استدعاء واحد: بحث في جوجل أولًا، وإن رفض النموذج الأداة فبدونها
async function askAI(prompt, signal, say) {
  let search = true;
  return aiTry(async model => {
    let r;
    try { r = await gemini(model, prompt, { search, signal }); }
    catch (e) { if (e.code === 'notool') search = false; throw e; }
    const j = looseJSON(r.txt);
    if (!j) throw new AiError('وصلت نتيجة غير مفهومة.', 'parse');
    j._src = r.src;
    return j;
  }, say || (() => {}), signal);
}

/* ================= التعليمات ================= */
const TASH = {
  none: 'لا تشكّل النص إلا حرفًا يرفع لبسًا.',
  light: 'شكّل تشكيلًا خفيفًا: ما قد يُلبس من الكلمات وبعض أواخرها، ولا تُثقل النص.',
  full: 'شكّل النص كله (ما عدا العنوان واسم المؤلف) تشكيلًا تامًّا صحيحًا، وخاصة أواخر الكلمات بحسب الإعراب.'
};
function itemSpec(q, o) {
  const nS = o.nSec, nI = o.nIdeas;
  if (o.kind === 'topic') return `ملخّصًا تعليميًا شاملًا لموضوع «${q}» في صورة نصائح وإرشادات عملية، مدعومة بالأدلة من الكتاب والسنة وأقوال العلماء والحكماء، ومن تجارب الناس: تعريفه، وأسبابه أو أهميته، وآثاره، وعلاجه أو طريق تحصيله خطوة بخطوة.`;
  if (o.kind === 'person') return `ملخّصًا لسيرة «${q}»: نسبه ونشأته، وطلبه للعلم أو جهاده، وأبرز مواقفه وأعماله ومؤلفاته، وثناء العلماء عليه، ووفاته، والدروس العملية المستفادة من سيرته. اعتمد على المصادر الموثوقة فقط.`;
  return `ملخّصًا أمينًا شاملًا لكتاب «${q}»: ابحث عنه وتأكّد من مؤلفه الصحيح ومحتواه الحقيقي وأبوابه، ثم لخّصه تلخيصًا يغني القارئ عن قراءته ويعرض أفكاره كما هي في الكتاب.`;
}
function schemaText(o) {
  const ch = Array.from({ length: Math.min(o.nSec, 2) }, () => '{"t":"عنوان المحور (حتى ٢٤ حرفًا)","b":["نقطة قصيرة","نقطة قصيرة","نقطة قصيرة"],"k":"خلاصة المحور في جملة قصيرة","i":"🌱"}').join(',');
  const au = o.kind === 'topic' ? 'عنوان فرعي قصير، مثل: في ضوء الكتاب والسنة' : o.kind === 'person' ? 'لقبه وتاريخ وفاته، مثل: إمام دار الهجرة (ت ١٧٩هـ)' : 'اسم المؤلف كما يُعرف';
  return `{
"t1": "الجزء الأول من العنوان (قد يكون فارغًا)",
"t2": "الجزء الأبرز من العنوان",
"author": "${au}",
"tag": "${o.kind === 'topic' ? 'كلمة الشريط فوق العنوان، مثل: نصائح وإرشادات' : ''}",
"idea": "الفكرة الرئيسية في ٢٥–٤٠ كلمة",
"khulasa": "الخلاصة في ١٨–٢٨ كلمة",
"remember": "جملة واحدة للحفظ، حتى ١٤ كلمة",
"sec": "${o.kind === 'book' ? 'ملخّص الفصول أو: أبرز محاور الكتاب' : o.kind === 'topic' ? 'محاور الموضوع' : 'محطات من حياته'}",
"chapters": [${ch}, …],
"ideas": [["فكرة قصيرة (٢–٥ كلمات)","⭐"], …],
"note": "ملاحظة مهمة في ٢٥–٤٠ كلمة",
"slogan": "شعار ختامي قصير (٣–٦ كلمات)"${o.look === 'ai' ? `,
"design": {"theme":"…","titleFont":"…","bodyFont":"…"}` : ''},
"sources": [{"t":"عنوان المصدر","u":"الرابط إن وُجد"}]
}`;
}
function buildPrompt(list, o, app) {
  const many = list.length > 1;
  const nS = o.nSec, nI = o.nIdeas;
  const what = many
    ? `المطلوب ${AR(list.length)} ملخّصات، لكل عنوان ملخّص مستقل:\n${list.map((x, i) => `${AR(i + 1)}. ${itemSpec(x, o)}`).join('\n')}`
    : `المطلوب: ${itemSpec(list[0], o)}`;
  const evid = o.evid
    ? 'ادعم المحاور بالأدلة حيث يناسب: آية بنصها الصحيح بين ﴿ ﴾، أو حديث صحيح مشهور مختصر مع عزوه (رواه البخاري، رواه مسلم…).'
    : 'لا يلزم إيراد الأدلة إلا ما كان من صلب الكتاب.';
  return `أنت مؤلف وباحث متخصص في العلوم الشرعية وتطوير الذات، تكتب بعربية فصحى سهلة جميلة، وتصنع «ورقة خلاصة» تُطبع في صورة إنفوجرافيك عمودية.
${what}

القواعد:
١. الأمانة العلمية أولًا: ابحث في الإنترنت إن استطعت. لا تنسب إلى مؤلف أو عالم قولًا بين علامتي تنصيص إلا إذا كنت متيقنًا من لفظه، وإلا فاذكر المعنى بلا تنصيص.
٢. ${o.kind === 'book' ? 'لا تخترع فصولًا: إن لم تكن متيقنًا من فصول الكتاب، أو كان الكتاب غير مقسّم على فصول، فاجعل "sec" = "أبرز محاور الكتاب" واجعل المحاور موضوعاته الحقيقية.' : o.kind === 'person' ? 'رتّب المحاور على مراحل حياته ومواقفه الثابتة تاريخيًا، ولا تذكر قصة لا تثبت.' : 'رتّب المحاور ترتيبًا منطقيًا: التعريف، ثم الأسباب أو الأهمية، ثم الآثار، ثم خطوات العلاج أو التحصيل العملية.'}
٣. إن لم تعرف ${o.kind === 'person' ? 'صاحب السيرة' : o.kind === 'topic' ? 'الموضوع' : 'الكتاب'} أو لم تجد عنه معلومات موثوقة فلا تؤلّف شيئًا، واكتب بدل الملخّص: {"error":"السبب في جملة"}.
٤. ${evid} لا تذكر حديثًا ضعيفًا أو موضوعًا.
٥. "note": ${o.kind === 'book' ? 'إن كان الكتاب غير إسلامي (ككتب التنمية الغربية) فاجعلها «نظرة إسلامية» تصحّح وتكمّل، وإلا فاجعلها نصيحة عملية للانتفاع بالكتاب أو تنبيهًا مهمًا عليه.' : o.kind === 'person' ? 'فائدة أو تنبيه مهم من سيرته (مثل كتاب يُنصح به في سيرته).' : 'تنبيه مهم أو خطأ شائع في هذا الباب، مع التصحيح.'}
٦. العدد بالضبط: ${AR(nS)} محاور في "chapters"، في كل محور ٣ نقاط قصيرة (كل نقطة حتى ٩ كلمات)، و${AR(nI)} عنصرًا في "ideas".
٧. لكل محور ولكل فكرة رمز تعبيري (emoji) واحد معبّر في "i" وفي الخانة الثانية من كل فكرة، ونوّع الرموز.
٨. قسّم العنوان الطويل على "t1" و"t2" تقسيمًا متوازنًا (الأبرز في "t2")، ولا تضف كلمة «كتاب» إن لم تكن من العنوان.
٩. ${TASH[o.tash] || TASH.light}
١٠. لا تستعمل علامات التنصيص الإنجليزية داخل النصوص؛ استعمل « » عند الحاجة.${o.look === 'ai' ? `
١١. لك حرية اختيار التصميم الأنسب لروح ${o.kind === 'book' ? 'الكتاب' : 'الموضوع'} في "design": theme من [${THEME_KEYS.join('، ')}] (${THEME_KEYS.map(k => k + ' = ' + THEMES[k].n).join('، ')})، وtitleFont من [${TFONTS.join('، ')}]، وbodyFont من [${BFONTS.join('، ')}].` : ''}${S(o.extra) ? `\nتعليمات إضافية: ${S(o.extra)}` : ''}

${many ? 'أعد JSON واحدًا بهذا الشكل: {"items":[ملخّص١، ملخّص٢، …]} بالترتيب نفسه، وكل ملخّص بهذا الشكل:' : 'أعد JSON فقط بهذا الشكل:'}
${schemaText(o)}${app ? '\n\nاكتب الرد كله في صندوق كود واحد (```json) دون أي كلام قبله أو بعده.' : ''}`;
}
function suggestPrompt(cat, n, kind, have, app) {
  const w = kind === 'topic' ? 'موضوعًا من مواضيع النصائح والإرشادات وتطوير الذات (مثل: التسويف، العجلة، إدارة الوقت، ضبط الغضب)' : kind === 'person' ? 'علَمًا (صحابيًا أو تابعيًا أو عالمًا أو قائدًا) مشهورًا' : 'كتابًا حقيقيًا موجودًا فعلًا ومعروفًا';
  return `اقترح ${AR(n)} ${w} في: «${cat}».
- نافعة لعموم المسلمين ولطلاب العلم، متنوعة، ومرتّبة من الأنفع.
${kind === 'book' ? '- مع اسم المؤلف الصحيح لكل كتاب. لا تقترح كتابًا لا تتيقّن من وجوده ومؤلفه.\n' : ''}${have.length ? `- لا تكرّر هذه لأنها عندي: ${have.slice(0, 80).join('، ')}.\n` : ''}أعد JSON فقط: {"items":[{"q":"${kind === 'book' ? 'عنوان الكتاب' : kind === 'person' ? 'اسم العلَم' : 'عنوان الموضوع'}","author":"${kind === 'book' ? 'المؤلف' : ''}"}]}${app ? '\nاكتب الرد في صندوق كود واحد (```json) فقط.' : ''}`;
}

/* ================= تنظيف النتيجة ================= */
function normData(o, opt) {
  if (!o || typeof o !== 'object') throw new AiError('النتيجة فارغة.', 'parse');
  if (o.error && !o.chapters) throw new AiError('لم يُلخَّص: ' + S(o.error), 'notfound');
  const str = v => S(typeof v === 'string' ? v : v == null ? '' : String(v)).replace(/[“”"]/g, m => m === '“' ? '«' : m === '”' ? '»' : '"');
  const d = {
    t1: str(o.t1), t2: str(o.t2 || o.title), author: str(o.author || o.sub), tag: str(o.tag), idea: str(o.idea), khulasa: str(o.khulasa),
    remember: str(o.remember), sec: str(o.sec), note: str(o.note), slogan: str(o.slogan).replace(/^«\s*|\s*»$/g, ''),
    chapters: (Array.isArray(o.chapters) ? o.chapters : []).map(c => ({ t: str(c.t || c.title), b: (Array.isArray(c.b || c.points) ? (c.b || c.points) : []).map(str).filter(Boolean).slice(0, 4), k: str(c.k || c.takeaway), i: str(c.i || c.icon) })).filter(c => c.t),
    ideas: (Array.isArray(o.ideas) ? o.ideas : []).map(x => Array.isArray(x) ? [str(x[0]), str(x[1])] : [str(x.t || x.text), str(x.i || x.icon)]).filter(x => x[0])
  };
  if (o.design && typeof o.design === 'object') d.design = { theme: S(o.design.theme), titleFont: S(o.design.titleFont), bodyFont: S(o.design.bodyFont) };
  if (!d.t2 && d.t1) { d.t2 = d.t1; d.t1 = ''; }
  if (!d.chapters.length || !d.t2) throw new AiError('النتيجة ناقصة (لا محاور فيها).', 'parse');
  if (opt) { d.chapters = d.chapters.slice(0, opt.nSec); d.ideas = d.ideas.slice(0, opt.nIdeas); }
  const src = (Array.isArray(o.sources) ? o.sources : []).map(s => typeof s === 'string' ? { t: S(s), u: '' } : { t: S(s.t || s.title), u: S(s.u || s.url) }).filter(s => s.t || s.u);
  return { d, src: (o._src && o._src.length ? o._src : src).slice(0, 8) };
}
