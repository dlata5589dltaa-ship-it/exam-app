'use strict';
const KEY = 'iq-exams-v1';
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let store = [];
try { store = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}
let X = null, screen = 'home', paper = null, undo = [], redo = [], snapTimer, busy = false;

/* ---------- البيانات ---------- */
const field = v => ({v, show: true});
function blank() {
  return {
    id: uid(), updated: Date.now(),
    info: {school: field(''), title: field('امتحان الشهر الأول'), stage: field('الخامس الإعدادي'), subject: field('التربية الإسلامية'),
      course: field('الكورس الأول'), year: field('٢٠٢٦-٢٠٢٧'), time: field('ساعتان'), total: field('١٠٠')},
    teacherLabel: 'مدرس المادة', teacherName: '', teacherShow: true, nameLine: true, logo: '',
    count: 0, note: '', lang: 'ar', numerals: 'ar', inline: 'keep', font: 'amiri', weight: 400, size: 14,
    qStyle: 'slash', bStyle: 'plain', pStyle: 'paren',
    closing: 'مع تمنياتنا لكم بالنجاح والموفقية', closingGap: 6,
    toggles: {one: false, bism: true, frame: true, sep: true, cont: true, pnum: true, bw: true},
    items: [question()]
  };
}
function question(text = '', grade = null, parts = []) { return {type: 'q', id: uid(), grade, hidden: false, text, parts}; }
const part = (type, text = '') => ({type, id: uid(), text, ...(type === 'lines' ? {n: 3} : {})});

function sample() {
  const x = blank();
  x.items = [
    question('قال تعالى:', 20, [part('verse', '﴿إِنَّمَا الْمُؤْمِنُونَ إِخْوَةٌ فَأَصْلِحُوا بَيْنَ أَخَوَيْكُمْ﴾'),
      part('branch', 'ما المقصود بالأخوة في الآية الكريمة؟'), part('branch', 'استنتج فائدتين من الآية الكريمة.')]),
    question('اكتب الحديث النبوي الشريف الذي أوله: «إنما الأعمال بالنيات» ثم بيّن ما يرشد إليه.', 20),
    question('أجب عما يأتي:', 20, [part('branch', 'عرّف: الإخلاص، الصدق.'), part('branch', 'عدّد ثلاثاً من ثمرات الصدق.')]),
    question('علّل ما يأتي:', 20, [part('point', 'الإصلاح بين الناس من الأعمال العظيمة.'), part('point', 'النية أساس قبول العمل.')]),
    question('تحدّث عن أثر الأخلاق الحسنة في المجتمع.', 20, [part('lines')])
  ];
  return x;
}

function save() {
  if (!X) return;
  X.updated = Date.now();
  const i = store.findIndex(e => e.id === X.id);
  if (i < 0) store.unshift(X); else store[i] = X;
  persist();
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); }
  catch (e) { toast('تعذر الحفظ: مساحة التخزين ممتلئة. احذف بعض الصور أو الامتحانات.'); }
}
/* تراجع / إعادة */
let last = '';
function commit() {
  clearTimeout(snapTimer);
  const now = JSON.stringify(X);
  if (now !== last) { undo.push(last); if (undo.length > 60) undo.shift(); redo = []; last = now; }
  save();
}
function changed() { save(); clearTimeout(snapTimer); snapTimer = setTimeout(commit, 600); }
function travel(from, to) {
  commit();
  if (!from.length) return;
  to.push(last); last = from.pop(); X = JSON.parse(last); save(); render();
}
function open(x, to) { X = x; undo = []; redo = []; last = JSON.stringify(x); save(); go(to); }

/* ---------- تنظيف اللصق ---------- */
const TAGS = new Set(['B','STRONG','I','EM','U','P','DIV','BR','UL','OL','LI','SPAN','FONT','SUB','SUP','TABLE','TBODY','THEAD','TR','TD','TH']);
const DROP = new Set(['SCRIPT','STYLE','META','LINK','TITLE','OBJECT','IFRAME','SVG','XML','TEMPLATE']);
const CSS_KEEP = ['font-weight','font-style','text-decoration','text-align','color','background-color'];
function clean(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = node => [...node.childNodes].map(c => {
    if (c.nodeType === 3) return esc(c.nodeValue);
    if (c.nodeType !== 1 || DROP.has(c.tagName.toUpperCase())) return '';
    const inner = walk(c);
    let tag = /^H[1-6]$/.test(c.tagName) ? 'DIV' : c.tagName;
    if (!TAGS.has(tag)) return inner;
    tag = tag.toLowerCase();
    let style = CSS_KEEP.map(p => {
      const v = c.style.getPropertyValue(p);
      if (!v || /url|expression/i.test(v) || v === 'transparent' || v === 'normal') return '';
      return `${p}:${v};`;
    }).join('');
    let attr = style ? ` style="${esc(style)}"` : '';
    for (const a of ['color', 'size', 'colspan', 'rowspan']) if (c.hasAttribute(a)) attr += ` ${a}="${esc(c.getAttribute(a))}"`;
    return tag === 'br' ? '<br>' : `<${tag}${attr}>${inner}</${tag}>`;
  }).join('');
  return walk(doc.body).trim();
}

/* ---------- واجهة ---------- */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(t.t); t.t = setTimeout(() => t.hidden = true, 3500); }
function confirmBox(msg, yes) {
  const m = $('#modal');
  m.innerHTML = `<div class="card"><p>${esc(msg)}</p><div class="row"><button class="p grow" id="y">نعم</button><button class="grow" id="n">إلغاء</button></div></div>`;
  m.hidden = false;
  $('#y').onclick = () => { m.hidden = true; yes(); };
  $('#n').onclick = () => m.hidden = true;
}
function go(s) { screen = s; render(); window.scrollTo(0, 0); }
window.appBack = () => {
  if (!$('#modal').hidden) { $('#modal').hidden = true; return true; }
  const prev = {step1: 'home', step2: 'step1', info: 'home', edit: 'info', preview: 'edit'}[screen];
  if (!prev) return false;
  go(prev); return true;
};

function header(title, extra = '') {
  $('#top').innerHTML = (screen === 'home' ? '' : '<button data-a="back">→</button>') + `<h1>${title}</h1>` + extra;
}

function render() {
  $('#bottom').innerHTML = '';
  ({home, step1, step2, info, edit, preview})[screen]();
}

function home() {
  header('أوراق الامتحانات');
  const list = [...store].sort((a, b) => b.updated - a.updated).map(e => `
    <div class="card"><h2>${esc(e.info.title.v || 'بدون عنوان')}</h2>
    <div>${esc(e.info.subject.v)} — ${esc(e.info.stage.v)}</div>
    <small>${new Date(e.updated).toLocaleDateString('ar-IQ')}</small>
    <div class="row"><button class="p grow" data-a="open" data-id="${e.id}">فتح</button><button data-a="copy" data-id="${e.id}">نسخ</button><button class="d" data-a="del" data-id="${e.id}">حذف</button></div></div>`).join('');
  $('#view').innerHTML = `<button class="p big" data-a="new">＋ إنشاء جديد</button><h3>الامتحانات المحفوظة</h3>${list || '<div class="card">لا توجد امتحانات بعد.</div>'}`;
}
function step1() {
  header('الخطوة ١ من ٣');
  $('#view').innerHTML = '<button class="big" data-a="s1">📝 ورقة أسئلة</button>';
}
function step2() {
  header('الخطوة ٢ من ٣');
  $('#view').innerHTML = '<button class="big" data-a="blank">📄 ورقة فارغة</button><button class="big" data-a="sample">🕌 من قالب تجريبي (التربية الإسلامية)</button>';
}

const eye = (on, path) => `<button data-a="eye" data-path="${path}" class="${on ? '' : 'off'}" title="إظهار/إخفاء">${on ? '👁' : '🚫'}</button>`;
const sel = (label, key, opts) => `<div class="field"><label>${label}</label><select data-k="${key}">${opts.map(([v, t]) => `<option value="${v}" ${String(X[key]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
const sw = (label, path, on) => `<label class="switch"><span>${label}</span><input type="checkbox" data-k="${path}" ${on ? 'checked' : ''}></label>`;

function info() {
  header('الخطوة ٣: معلومات الورقة');
  const names = {school: 'اسم المدرسة', title: 'عنوان الامتحان', stage: 'المرحلة والصف', subject: 'المادة', course: 'الكورس / الدور', year: 'السنة', time: 'المدة', total: 'الدرجة الكلية'};
  const fields = Object.entries(names).map(([k, n]) => `<div class="field"><label>${n}</label><div class="row">
    <input type="text" data-k="info.${k}.v" value="${esc(X.info[k].v)}">${eye(X.info[k].show, `info.${k}.show`)}</div></div>`).join('');
  $('#view').innerHTML = `
  <div class="card"><h2>الترويسة</h2>${fields}</div>
  <div class="card"><h2>المدرس والطالب</h2>
    <div class="row">${['مدرس المادة', 'مدرسة المادة', 'معلم', 'معلمة'].map(t => `<button data-a="teacher" data-v="${t}" class="${X.teacherLabel === t ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="field"><label>صفة مخصصة</label><input type="text" data-k="teacherLabel" value="${esc(X.teacherLabel)}"></div>
    <div class="field"><label>الاسم</label><div class="row"><input type="text" data-k="teacherName" value="${esc(X.teacherName)}">${eye(X.teacherShow, 'teacherShow')}</div></div>
    ${sw('سطر اسم الطالب والشعبة', 'nameLine', X.nameLine)}
    <div class="field"><label>شعار المدرسة (اختياري)</label><input type="file" accept="image/*" id="logo">
    ${X.logo ? `<div class="row"><img src="${X.logo}" height="60" alt=""><button class="d" data-a="nologo">حذف الشعار</button></div>` : ''}</div></div>
  <div class="card"><h2>الأسئلة الاختيارية</h2>
    <label>أجب عن عدد محدد</label><div class="row"><button data-a="count" data-v="-1">−</button><span class="badge">${X.count ? num(X, X.count) : 'الكل'}</span><button data-a="count" data-v="1">＋</button></div>
    <div class="field"><label>ملاحظة أعلى الأسئلة</label>${ed('note', X.note, 'اكتب الملاحظة…')}</div></div>
  <div class="card"><h2>اللغة والأرقام</h2>
    ${sel('لغة الورقة', 'lang', Object.entries(LANGS).map(([k, v]) => [k, v.name]))}
    ${sel('نوع أرقام الترقيم', 'numerals', [['ar', 'عربية (١٢٣)'], ['en', 'إنجليزية (123)']])}
    ${sel('الأرقام داخل النص', 'inline', [['keep', 'كما كتبتها'], ['ar', 'عرض ١٢٣'], ['en', 'عرض 123']])}</div>
  <div class="card"><h2>الخط والترقيم</h2>
    ${sel('خط الطباعة', 'font', Object.entries(FONTS).filter(([k]) => k !== 'quran').map(([k, v]) => [k, v[0]]))}
    ${sel('وزن الخط', 'weight', [[400, 'عادي'], [700, 'عريض']])}
    <label>حجم الخط</label><div class="row"><button data-a="size" data-v="-1">−</button><span class="badge">${num(X, X.size)}</span><button data-a="size" data-v="1">＋</button></div>
    ${sel('ترقيم الأسئلة', 'qStyle', [['slash', 'س/١'], ['colon', 'س١:'], ['word', 'السؤال الأول:']])}
    ${sel('الفروع', 'bStyle', [['plain', 'أ)'], ['dash', 'أ-'], ['paren', '(أ)']])}
    ${sel('النقاط', 'pStyle', [['dash', '-'], ['paren', '(١)'], ['dot', '١.']])}</div>
  <div class="card"><h2>الختام والإخراج</h2>
    <div class="field"><label>عبارة الختام</label><input type="text" data-k="closing" value="${esc(X.closing)}"></div>
    <label>نزول العبارة إلى الأسفل</label><input type="range" min="0" max="60" data-k="closingGap" value="${X.closingGap}" style="width:100%">
    ${[['one', 'ورقة واحدة A4'], ['bism', 'بسم الله الرحمن الرحيم'], ['frame', 'إطار حول الصفحة'], ['sep', 'خط فاصل بين الأسئلة'], ['cont', '«يتبع» أسفل الصفحات'], ['pnum', 'أرقام الصفحات'], ['bw', 'الصور بالأبيض والأسود']].map(([k, n]) => sw(n, 'toggles.' + k, X.toggles[k])).join('')}</div>`;
  $('#bottom').innerHTML = '<button class="p" data-a="toEdit">التالي: كتابة الأسئلة</button>';
}

/* حقل نصي منسق. المفتاح: note أو معرف العنصر */
function ed(id, html, ph) { return `<div class="ed" contenteditable="true" data-ed="${id}" data-ph="${ph}">${html}</div>`; }
function find(id) {
  for (let i = 0; i < X.items.length; i++) {
    const it = X.items[i];
    if (it.id === id) return {obj: it, list: X.items, i};
    const j = (it.parts || []).findIndex(p => p.id === id);
    if (j >= 0) return {obj: it.parts[j], list: it.parts, i: j};
  }
}

const TB = [['bold', '<b>غ</b>'], ['italic', '<i>م</i>'], ['underline', '<u>ت</u>'], ['bigger', 'A+'], ['smaller', 'A−'],
  ['justifyRight', 'يمين'], ['justifyCenter', 'وسط'], ['justifyLeft', 'يسار'], ['justifyFull', 'ضبط'], ['insertUnorderedList', '• قائمة'], ['insertOrderedList', '1. قائمة'], ['removeFormat', 'مسح التنسيق']];
function toolbar() {
  return '<div id="tb">' + TB.map(([c, t]) => `<button data-c="${c}">${t}</button>`).join('') +
    ['#000000', '#c62828', '#1565c0', '#2e7d32'].map(c => `<button class="sw" data-c="foreColor" data-v="${c}" style="background:${c}" title="لون"></button>`).join('') +
    ['#fff59d', '#c8e6c9'].map(c => `<button data-c="hiliteColor" data-v="${c}" style="background:${c}">تظليل</button>`).join('') + '</div>';
}

function totalText() {
  const q = X.items.filter(i => i.type === 'q' && !i.hidden);
  const g = q.map(i => +i.grade || 0);
  const sum = g.reduce((a, b) => a + b, 0);
  if (!sum) return 'لم تُحدد الدرجات بعد';
  let t = `مجموع الدرجات: ${num(X, sum)}`;
  if (X.count && X.count < q.length) t += ` — المطلوب ${num(X, X.count)} (أعلى مجموع ${num(X, g.sort((a, b) => b - a).slice(0, X.count).reduce((a, b) => a + b, 0))})`;
  return t;
}

const tools = (id, hidden) => `<button data-a="up" data-id="${id}">↑</button><button data-a="down" data-id="${id}">↓</button>` +
  (hidden === undefined ? '' : `<button data-a="hide" data-id="${id}">${hidden ? '🚫' : '👁'}</button>`) + `<button class="d" data-a="remove" data-id="${id}">✕</button>`;
const voice = id => `<button data-a="voice" data-id="${id}">🎤 اكتب بالصوت</button>`;

function edit() {
  header('كتابة الأسئلة', `<button data-a="undo">↶</button><button data-a="redo">↷</button>`);
  let qi = 0;
  const html = X.items.map(it => {
    if (it.type === 'section') return `<div class="card sec"><div class="row"><b class="grow">قسم</b>${tools(it.id)}</div>${ed(it.id, it.text, 'عنوان القسم')}</div>`;
    let b = 0, p = 0;
    const parts = it.parts.map(x => {
      let name, body;
      if (x.type === 'branch') { name = bLabel(X, b++); p = 0; }
      else if (x.type === 'point') name = pLabel(X, p++);
      else name = {verse: 'آية / حديث', lines: 'أسطر إجابة', image: 'صورة'}[x.type];
      if (x.quran) body = `<div class="ed" style="font-family:'${FONTS[x.quran.font][1]}';line-height:2.2">${x.text}</div>`;
      else if (x.type === 'lines') body = `<div class="row"><button data-a="lines" data-id="${x.id}" data-v="-1">−</button><span class="badge">${num(X, x.n)}</span><button data-a="lines" data-id="${x.id}" data-v="1">＋</button></div>`;
      else if (x.type === 'image') body = `<img src="${x.src}" style="max-width:100%;max-height:180px" alt="">`;
      else body = ed(x.id, x.text, x.type === 'verse' ? '﴿ … ﴾ أو نص الحديث' : 'اكتب هنا…') + voice(x.id);
      return `<div class="part ${x.type}"><div class="row"><b class="grow">${name}</b>${tools(x.id)}</div>${body}</div>`;
    }).join('');
    return `<div class="card ${it.hidden ? 'off' : ''}">
      <div class="row"><span class="badge">${qLabel(X, it.hidden ? qi : qi++)}</span>
      <button data-a="grade" data-id="${it.id}">${it.grade ? num(X, it.grade) + ' درجة' : '＋ درجة'}</button><span class="grow"></span>${tools(it.id, it.hidden)}</div>
      ${ed(it.id, it.text, 'نص السؤال…')}${voice(it.id)}${parts}
      <div class="row" style="margin-top:10px">${[['branch', '＋ فرع'], ['point', '＋ نقطة'], ['verse', 'حديث / نص'], ['lines', 'أسطر إجابة']].map(([t, n]) => `<button data-a="part" data-t="${t}" data-id="${it.id}">${n}</button>`).join('')}
      <button data-a="quran" data-id="${it.id}">📖 آية قرآنية</button>
      <label><button data-a="pic" data-id="${it.id}">صورة</button></label></div></div><hr class="qsep">`;
  }).join('');
  $('#view').innerHTML = `<div class="card total" id="total">${totalText()}</div>${toolbar()}${html}<button data-a="section">＋ قسم جديد</button>`;
  const tb = $('#tb'); tb.style.cssText = 'position:sticky;top:58px;background:var(--bg);z-index:4';
  $('#bottom').innerHTML = '<button data-a="addQ">＋ أضف سؤالاً</button><button class="p" data-a="preview">معاينة A4</button>';
}

async function preview() {
  header('معاينة الورقة');
  paper = null;
  $('#view').innerHTML = '<div class="card">جارٍ تجهيز المعاينة…</div>';
  $('#bottom').innerHTML = '<button data-a="back">رجوع للتعديل</button><button data-a="print">طباعة</button><button class="p" data-a="pdf">حفظ PDF</button><button data-a="share">مشاركة</button>';
  const snapshot = X, result = await buildPages(snapshot);
  if (screen !== 'preview' || snapshot !== X) return;
  paper = result;
  const w = Math.min($('#view').clientWidth - 24, PAGE_W), s = w / PAGE_W;
  $('#view').innerHTML = result.warning ? `<div class="card">⚠️ ${result.warning}</div>` : '';
  for (const p of result.pages) {
    const box = document.createElement('div');
    box.className = 'pagebox'; box.dir = 'rtl';
    box.style.cssText = `width:${w}px;height:${PAGE_H * s}px`;
    p.style.transform = `scale(${s})`;
    box.appendChild(p); $('#view').appendChild(box);
  }
}

async function output(kind) {
  if (busy || !paper) return toast('انتظر اكتمال المعاينة');
  busy = true; toast('جارٍ إنشاء الملف…');
  try {
    const images = [];
    for (const p of paper.pages) images.push(await pageToJpeg(p, X));
    const pdf = makePdf(images);
    const name = (X.info.title.v || 'امتحان').replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
    if (window.Android) {
      Android[{pdf: 'savePdf', share: 'sharePdf', print: 'printPdf'}[kind]](btoa(pdf), name);
    } else { // المتصفح (للتجربة فقط)
      const blob = new Blob([Uint8Array.from(pdf, c => c.charCodeAt(0))], {type: 'application/pdf'});
      const file = new File([blob], name, {type: blob.type});
      if (kind === 'share' && navigator.canShare && navigator.canShare({files: [file]})) await navigator.share({files: [file]});
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); if (kind !== 'pdf') toast('نُزّل الملف: افتحه للطباعة أو المشاركة'); }
    }
  } catch (e) { toast('تعذر إنشاء الملف: ' + e.message); }
  busy = false;
}

/* صورة مصغرة حتى لا تمتلئ الذاكرة */
function pickImage(done, max) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => readImage(i.files[0], done, max);
  i.click();
}
function readImage(file, done, max = 1000) {
  if (!file) return;
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); done(c.toDataURL('image/jpeg', 0.85)); changed(); render();
  };
  img.onerror = () => toast('تعذر فتح الصورة');
  img.src = url;
}

function setPath(path, value) {
  const k = path.split('.'), end = k.pop();
  k.reduce((o, p) => o[p], X)[end] = value;
}
const getPath = path => path.split('.').reduce((o, p) => o[p], X);
function setEd(el) {
  const id = el.dataset.ed, html = el.textContent.trim() || el.querySelector('table') ? el.innerHTML : '';
  if (id === 'note') X.note = html; else find(id).obj.text = html;
  changed();
}

let voiceTarget = null;
window.onSpeech = text => {
  const f = voiceTarget && find(voiceTarget);
  if (!f || !text) return;
  f.obj.text += (f.obj.text ? ' ' : '') + esc(text);
  commit(); render();
};

const actions = {
  back: () => window.appBack(),
  new: () => go('step1'), s1: () => go('step2'),
  blank: () => open(blank(), 'info'), sample: () => open(sample(), 'info'),
  open: d => open(store.find(e => e.id === d.id), 'edit'),
  copy: d => { const c = structuredCopy(store.find(e => e.id === d.id)); c.id = uid(); c.updated = Date.now(); c.info.title.v += ' (نسخة)'; store.unshift(c); persist(); render(); },
  del: d => confirmBox('حذف هذا الامتحان نهائياً؟', () => { store = store.filter(e => e.id !== d.id); persist(); render(); }),
  eye: d => { setPath(d.path, !getPath(d.path)); commit(); render(); },
  teacher: d => { X.teacherLabel = d.v; commit(); render(); },
  nologo: () => { X.logo = ''; commit(); render(); },
  count: d => { X.count = Math.max(0, Math.min(20, X.count + +d.v)); commit(); render(); },
  size: d => { X.size = Math.max(9, Math.min(28, X.size + +d.v)); commit(); render(); },
  toEdit: () => go('edit'),
  preview: () => { commit(); go('preview'); },
  addQ: () => { X.items.push(question()); commit(); render(); window.scrollTo(0, document.body.scrollHeight); },
  section: () => { X.items.push({type: 'section', id: uid(), text: 'القسم الثاني'}); commit(); render(); },
  part: d => { find(d.id).obj.parts.push(part(d.t)); commit(); render(); },
  quran: d => quranBox(d.id),
  pic: d => pickImage(src => find(d.id).obj.parts.push({type: 'image', id: uid(), src})),
  lines: d => { const p = find(d.id).obj; p.n = Math.max(1, Math.min(30, p.n + +d.v)); commit(); render(); },
  hide: d => { const q = find(d.id).obj; q.hidden = !q.hidden; commit(); render(); },
  remove: d => confirmBox('حذف هذا العنصر؟', () => { const f = find(d.id); f.list.splice(f.i, 1); commit(); render(); }),
  up: d => move(d.id, -1), down: d => move(d.id, 1),
  grade: d => {
    const q = find(d.id).obj, m = $('#modal');
    m.innerHTML = `<div class="card"><h2>درجة السؤال</h2><input type="text" inputmode="numeric" id="g" value="${q.grade || ''}"><div class="row"><button class="p grow" id="y">حفظ</button><button id="n">إلغاء</button></div></div>`;
    m.hidden = false; $('#g').focus();
    $('#y').onclick = () => { q.grade = Math.max(0, parseFloat(toEn($('#g').value).replace('٫', '.')) || 0) || null; m.hidden = true; commit(); render(); };
    $('#n').onclick = () => m.hidden = true;
  },
  voice: d => {
    voiceTarget = d.id;
    if (window.Android) return Android.speak();
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return toast('التعرف على الصوت غير متوفر في هذا المتصفح');
    const r = new R(); r.lang = 'ar-IQ'; r.onresult = e => window.onSpeech(e.results[0][0].transcript); r.onerror = () => toast('تعذر التعرف على الصوت'); r.start(); toast('تحدّث الآن…');
  },
  undo: () => travel(undo, redo), redo: () => travel(redo, undo),
  print: () => output('print'), pdf: () => output('pdf'), share: () => output('share')
};
const structuredCopy = o => JSON.parse(JSON.stringify(o));
function move(id, dir) {
  const f = find(id), j = f.i + dir;
  if (j < 0 || j >= f.list.length) return;
  [f.list[f.i], f.list[j]] = [f.list[j], f.list[f.i]];
  commit(); render();
}

/* ---------- القرآن الكريم ---------- */
/* يسمح بالحذف فقط: كل كلمة باقية يجب أن تكون من النص الأصلي وبالترتيب نفسه */
function onlyDeleted(original, edited) {
  const a = original.split(/\s+/), b = edited.split(/\s+/).filter(Boolean);
  let i = 0;
  return b.length > 0 && b.every(w => { while (i < a.length && a[i] !== w) i++; return i++ < a.length; });
}

function quranBox(questionId) {
  if (!window.QURAN) return toast('نص القرآن غير موجود في هذه النسخة');
  const m = $('#modal');
  m.innerHTML = `<div class="card"><h2>إضافة آية قرآنية</h2>
    <div class="field"><label>السورة</label><select id="qs">${QURAN.map((s, i) => `<option value="${i}">${i + 1}. ${s[0]}</option>`).join('')}</select></div>
    <div class="row"><input type="text" inputmode="numeric" id="qf" placeholder="من آية" value="1"><input type="text" inputmode="numeric" id="qt" placeholder="إلى (اختياري)"></div>
    <small id="qc"></small>
    <div class="row"><button class="p" id="qg">جلب الآية</button></div>
    <div class="field"><textarea id="qx" rows="4" placeholder="يمكنك حذف أي جزء لا تريده" dir="rtl"></textarea></div>
    <label class="switch"><span>إظهار المصدر (السورة والآية)</span><input type="checkbox" id="qsh"></label>
    <div class="field"><input type="text" id="qr" placeholder="المصدر"></div>
    <div class="field"><label>حجم الآية <span id="qv">1.2</span></label><input type="range" id="qz" min="0.8" max="2" step="0.1" value="1.2" style="width:100%"></div>
    <div class="field"><select id="qn"><option value="quran">الأميري القرآني</option><option value="amiri">أميري</option><option value="scheherazade">شهرزاد</option></select></div>
    <div class="row"><button class="p grow" id="qa">✓ إضافة للسؤال</button><button id="qno">إلغاء</button></div>
    <small>النص العثماني: موسوعة القرآن الكريم (quranenc.com) عبر quran-json، رخصة CC BY 4.0</small></div>`;
  m.hidden = false;
  let original = '';
  const clear = () => { original = ''; $('#qx').value = ''; $('#qr').value = ''; $('#qc').textContent = `عدد الآيات: ${toAr(QURAN[+$('#qs').value][1].length)}`; };
  clear();
  $('#qs').onchange = $('#qf').oninput = $('#qt').oninput = clear;
  $('#qn').onchange = () => $('#qx').style.fontFamily = `'${FONTS[$('#qn').value][1]}'`;
  $('#qn').onchange();
  $('#qz').oninput = () => $('#qv').textContent = $('#qz').value;
  $('#qg').onclick = () => {
    const [name, verses] = QURAN[+$('#qs').value];
    const from = parseInt(toEn($('#qf').value), 10), to = $('#qt').value.trim() ? parseInt(toEn($('#qt').value), 10) : from;
    if (!(from >= 1 && to >= from && to <= verses.length)) return toast(`أدخل أرقاماً بين ١ و${toAr(verses.length)}`);
    const list = verses.slice(from - 1, to);
    original = list.length === 1 ? list[0] : list.map((v, i) => `${v} \u06DD${toAr(from + i)}`).join(' ');
    $('#qx').value = original;
    $('#qr').value = `${name}: ${toAr(from)}${to > from ? '-' + toAr(to) : ''}`;
  };
  $('#qa').onclick = () => {
    const text = $('#qx').value.trim();
    if (!original) return toast('اضغط «جلب الآية» أولاً');
    if (!onlyDeleted(original, text)) return toast('يسمح بحذف كلمات فقط. اضغط «جلب الآية» لاستعادة النص.');
    const ref = $('#qsh').checked ? $('#qr').value.trim() : '';
    find(questionId).obj.parts.push({type: 'verse', id: uid(), text: `﴿${esc(text)}﴾${ref ? ` [${esc(ref)}]` : ''}`,
      quran: {font: $('#qn').value, scale: +$('#qz').value}});
    m.hidden = true; commit(); render();
  };
  $('#qno').onclick = () => m.hidden = true;
}

/* ---------- الأحداث ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) actions[b.dataset.a](b.dataset);
});
/* أزرار التنسيق: منع فقدان التحديد */
document.addEventListener('pointerdown', e => { if (e.target.closest('#tb')) e.preventDefault(); });
document.addEventListener('mousedown', e => { if (e.target.closest('#tb')) e.preventDefault(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  const el = document.activeElement;
  if (!el || !el.dataset.ed) return toast('اضغط داخل حقل نصي وحدد النص أولاً');
  let c = b.dataset.c, v = b.dataset.v;
  if (c === 'bigger' || c === 'smaller') {
    const cur = +document.queryCommandValue('fontSize') || 3;
    v = Math.max(1, Math.min(7, cur + (c === 'bigger' ? 1 : -1))); c = 'fontSize';
  }
  document.execCommand(c, false, v);
  if (c === 'removeFormat') {
    for (const list of ['insertUnorderedList', 'insertOrderedList']) if (document.queryCommandState(list)) document.execCommand(list);
    document.execCommand('justifyRight');
  }
  setEd(el);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.ed) return setEd(t);
  if (!t.dataset.k) return;
  let v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.k === 'weight' || t.dataset.k === 'closingGap') v = +v;
  setPath(t.dataset.k, v); changed();
});
document.addEventListener('change', e => { if (e.target.id === 'logo') readImage(e.target.files[0], src => X.logo = src, 300); });
document.addEventListener('paste', e => {
  if (!e.target.closest || !e.target.closest('.ed')) return;
  e.preventDefault();
  const html = e.clipboardData.getData('text/html');
  const out = html ? clean(html) : esc(e.clipboardData.getData('text/plain')).replace(/\r?\n/g, '<br>');
  document.execCommand('insertHTML', false, out);
});
/* منع إسقاط HTML غير منظف داخل الحقول */
document.addEventListener('drop', e => e.preventDefault());

render();
