'use strict';
/* بناء صفحات A4 وتحويلها إلى صورة ثم PDF. المعاينة هي المصدر الوحيد. */
const PAGE_W = 794, PAGE_H = 1123;

const FONTS = {
  amiri: ['أميري', 'Amiri'],
  tajawal: ['تجوال', 'Tajawal'],
  naskh: ['نسخ', 'Noto Naskh Arabic'],
  cairo: ['القاهرة', 'Cairo'],
  scheherazade: ['شهرزاد', 'Scheherazade New'],
  quran: ['الأميري القرآني', 'Amiri Quran']
};

const LANGS = {
  ar: {name:'العربية', dir:'rtl', school:'المدرسة', stage:'الصف', subject:'المادة', year:'العام الدراسي', time:'الوقت', total:'الدرجة الكلية', mark:'درجة', student:'اسم الطالب', section:'الشعبة', q:'س', qword:'السؤال', ans:'أجب عن {n} أسئلة فقط', cont:'يتبع', page:'صفحة', abc:'أ ب ج د هـ و ز ح ط ي ك ل'},
  en: {name:'English', dir:'ltr', school:'School', stage:'Grade', subject:'Subject', year:'Year', time:'Time', total:'Total', mark:'marks', student:'Student name', section:'Section', q:'Q', qword:'Question', ans:'Answer only {n} questions', cont:'Continued', page:'Page', abc:'A B C D E F G H I J K L'},
  ku: {name:'کوردی', dir:'rtl', school:'قوتابخانە', stage:'پۆل', subject:'بابەت', year:'ساڵی خوێندن', time:'کات', total:'کۆی نمرە', mark:'نمرە', student:'ناوی قوتابی', section:'هۆبە', q:'پ', qword:'پرسیاری', ans:'تەنها وەڵامی {n} پرسیار بدەوە', cont:'درێژەی هەیە', page:'لاپەڕە', abc:'أ ب ج د ه و ز ح ط ی ک ل'},
  fr: {name:'Français', dir:'ltr', school:'École', stage:'Classe', subject:'Matière', year:'Année', time:'Durée', total:'Total', mark:'pts', student:'Nom', section:'Section', q:'Q', qword:'Question', ans:'Répondez à {n} questions seulement', cont:'Suite', page:'Page', abc:'a b c d e f g h i j k l'}
};
const ORD = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر'];

const toAr = s => String(s).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const toEn = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660);
const num = (x, n) => x.numerals === 'ar' ? toAr(n) : String(n);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function qLabel(x, i) {
  const L = LANGS[x.lang];
  if (x.qStyle === 'word') return `${L.qword} ${x.lang === 'ar' && ORD[i] ? ORD[i] : num(x, i + 1)}:`;
  return x.qStyle === 'colon' ? `${L.q}${num(x, i + 1)}:` : `${L.q}/${num(x, i + 1)}`;
}
function bLabel(x, i) {
  const c = LANGS[x.lang].abc.split(' ')[i % 12];
  return x.bStyle === 'dash' ? `${c}-` : x.bStyle === 'paren' ? `(${c})` : `${c})`;
}
function pLabel(x, i) {
  return x.pStyle === 'dash' ? '-' : x.pStyle === 'paren' ? `(${num(x, i + 1)})` : `${num(x, i + 1)}.`;
}

function paperFonts(x) {
  const keys = new Set([x.font]);
  x.items.forEach(i => (i.parts || []).forEach(q => { if (q.quran) keys.add(q.quran.font); }));
  return [...keys].map(fontFaces).join('');
}

function fontFaces(key) {
  const f = (window.FONT_DATA || {})[key];
  if (!f) return '';
  const face = (data, w) => data ? `@font-face{font-family:'${FONTS[key][1]}';font-weight:${w};src:url(data:font/ttf;base64,${data})}` : '';
  return face(f.regular, f.bold ? 400 : '100 900') + face(f.bold, 700);
}

const PAPER_CSS = `
.page{width:${PAGE_W}px;height:${PAGE_H}px;position:relative;background:#fff;color:#000;overflow:hidden;box-sizing:border-box;line-height:1.7;text-align:start}
.page *{box-sizing:border-box}
.page .body{position:absolute;top:44px;left:48px;right:48px;height:${PAGE_H - 108}px;overflow:hidden}
.page .flow{display:flow-root;transform-origin:top center}
.page.frame:before{content:'';position:absolute;inset:22px;border:3px double #000}
.page .foot{position:absolute;bottom:30px;left:48px;right:48px;display:flex;justify-content:space-between;font-size:.85em}
.page .bism{text-align:center;margin-bottom:4px}
.page .head{display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:8px;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:8px}
.page .head .mid{text-align:center}
.page .head .end{text-align:end}
.page .head img{max-height:74px;max-width:110px}
.page .title{font-weight:bold;font-size:1.2em}
.page .student{display:flex;gap:24px;margin:6px 0}
.page .student span{display:flex;flex:1;gap:6px}
.page .student i{flex:1;border-bottom:1px dotted #000;height:1.4em}
.page .student span+span{flex:.4}
.page .note{text-align:center;font-weight:bold;margin:4px 0}
.page .section{text-align:center;font-weight:bold;font-size:1.15em;border-top:3px double #000;border-bottom:3px double #000;margin:12px 0}
.page .item{display:flex;gap:8px;align-items:baseline;padding:2px 0}
.page .item>b{white-space:nowrap}
.page .item>.txt{flex:1;min-width:0;overflow-wrap:anywhere}
.page .item.branch{padding-inline-start:28px}
.page .item.point{padding-inline-start:56px}
.page .item>.mk{white-space:nowrap}
.page .sep{border-top:1px solid #000;margin:9px 0}
.page .gap{height:10px}
.page .verse{text-align:center;padding:4px 30px}
.page .verse.quran{line-height:2.2}
.page .ansline{height:2.1em;border-bottom:1px dotted #555;margin:0 20px}
.page .pic{text-align:center;padding:6px 0}
.page .pic img{max-width:80%;max-height:320px}
.page.bw img{filter:grayscale(1)}
.page .end-block{display:flow-root}
.page .closing{text-align:center;font-weight:bold}
.page .teacher{text-align:end;margin-top:8px}
.page p,.page div.txt div{margin:0}
.page ul,.page ol{margin:0;padding-inline-start:26px}
.page table{border-collapse:collapse;width:100%}
.page td,.page th{border:1px solid #000;padding:2px 6px}
`;

function blocks(x) {
  const L = LANGS[x.lang], out = [];
  const add = (html, keep) => out.push({html, keep});
  const f = k => x.info[k].show && x.info[k].v.trim() ? esc(x.info[k].v) : '';
  const lf = k => f(k) ? `<div>${L[k]}: ${f(k)}</div>` : '';
  let head = x.toggles.bism ? '<div class="bism">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' : '';
  head += `<div class="head"><div>${lf('school')}${lf('stage')}${lf('subject')}</div>
    <div class="mid">${x.logo ? `<img src="${x.logo}" alt=""/>` : ''}<div class="title">${f('title')}</div><div>${f('course')}</div></div>
    <div class="end">${lf('year')}${lf('time')}${lf('total')}</div></div>`;
  if (x.nameLine) head += `<div class="student"><span>${L.student}:<i></i></span><span>${L.section}:<i></i></span></div>`;
  if (x.count > 0) head += `<div class="note">${L.ans.replace('{n}', num(x, x.count))}</div>`;
  if (x.note.trim()) head += `<div class="note txt">${x.note}</div>`;
  add(head);
  let qi = 0, first = true;
  for (const it of x.items) {
    if (it.hidden) continue;
    if (it.type === 'section') { add(`<div class="section txt">${it.text}</div>`, true); first = true; continue; }
    if (!first) add(x.toggles.sep ? '<div class="sep"></div>' : '<div class="gap"></div>');
    first = false;
    const mark = it.grade ? `<span class="mk">(${num(x, it.grade)} ${L.mark})</span>` : '';
    add(`<div class="item q"><b>${qLabel(x, qi++)}</b><div class="txt">${it.text}</div>${mark}</div>`, it.parts.length > 0);
    let b = 0, p = 0;
    for (const part of it.parts) {
      if (part.type === 'branch') { add(`<div class="item branch"><b>${bLabel(x, b++)}</b><div class="txt">${part.text}</div></div>`); p = 0; }
      else if (part.type === 'point') add(`<div class="item point"><b>${pLabel(x, p++)}</b><div class="txt">${part.text}</div></div>`);
      else if (part.type === 'verse' && part.quran) add(`<div class="verse quran" style="font-family:'${FONTS[part.quran.font][1]}';font-size:${part.quran.scale}em;font-weight:400">${part.text}</div>`);
      else if (part.type === 'verse') add(`<div class="verse txt">${part.text}</div>`);
      else if (part.type === 'image') add(`<div class="pic"><img src="${part.src}" alt=""/></div>`);
      else for (let i = 0; i < part.n; i++) add('<div class="ansline"></div>');
    }
  }
  const teacher = x.teacherShow && x.teacherName.trim() ? `<div class="teacher">${esc(x.teacherLabel)}: ${esc(x.teacherName)}</div>`
    : x.teacherShow ? `<div class="teacher">${esc(x.teacherLabel)}</div>` : '';
  add(`<div class="end-block" style="padding-top:${x.closingGap * 4}px"><div class="closing">${esc(x.closing)}</div>${teacher}</div>`);
  return out;
}

function convertDigits(root, mode) {
  if (mode === 'keep') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) if (!w.currentNode.parentElement.closest('.quran')) w.currentNode.nodeValue = (mode === 'ar' ? toAr : toEn)(w.currentNode.nodeValue);
}

/* يعيد {pages, warning}. يقيس داخل الصفحة نفسها حتى يطابق التقسيم ما سيُطبع. */
async function buildPages(x) {
  let style = document.getElementById('paperCss');
  if (!style) { style = document.createElement('style'); style.id = 'paperCss'; document.head.appendChild(style); }
  style.textContent = paperFonts(x) + PAPER_CSS;
  if (document.fonts) {
    const fam = `${x.weight} ${x.size * 4 / 3}px "${FONTS[x.font][1]}"`;
    try {
      await document.fonts.load(fam, 'أبجد');
      await document.fonts.load('20px "Amiri Quran"', 'أبجد');
      await document.fonts.ready;
    } catch (e) {}
  }
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-10000px;top:0';
  document.body.appendChild(host);
  const L = LANGS[x.lang], pages = [];
  const newPage = () => {
    const p = document.createElement('div');
    p.className = 'page' + (x.toggles.frame ? ' frame' : '') + (x.toggles.bw ? ' bw' : '');
    p.dir = L.dir;
    p.style.cssText = `font-family:'${FONTS[x.font][1]}','Noto Naskh Arabic',serif;font-size:${x.size}pt;font-weight:${x.weight}`;
    p.innerHTML = '<div class="body"><div class="flow"></div></div><div class="foot"><span></span><span></span></div>';
    host.appendChild(p); pages.push(p);
    return p.querySelector('.flow');
  };
  const node = b => {
    const d = document.createElement('div'); d.innerHTML = b.html; d.style.display = 'flow-root'; d.dataset.keep = b.keep ? 1 : '';
    convertDigits(d, x.inline);
    return d;
  };
  const decode = el => Promise.all([...el.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
  let flow = newPage(), warning = '';
  const max = PAGE_H - 108;
  for (const b of blocks(x)) {
    const n = node(b); flow.appendChild(n); await decode(n);
    if (!x.toggles.one && flow.offsetHeight > max && flow.children.length > 1) {
      const move = [n];
      // لا نترك رأس سؤال أو عنوان قسم وحيداً أسفل الصفحة
      while (move[0].previousElementSibling && move[0].previousElementSibling.dataset.keep && flow.children.length > move.length + 1)
        move.unshift(move[0].previousElementSibling);
      flow = newPage();
      move.forEach(m => flow.appendChild(m));
    }
  }
  for (const p of pages) {
    const fl = p.querySelector('.flow'), h = fl.offsetHeight;
    if (h > max) {
      let s = max / h;
      // توسيع العرض بنفس نسبة التصغير حتى تبقى الورقة كاملة العرض
      for (let k = 0; k < 4; k++) {
        fl.style.width = (100 / s) + '%';
        fl.style.marginInlineStart = `${(1 - 1 / s) * 50}%`;
        s = Math.min(1, max / fl.offsetHeight);
      }
      fl.style.transform = `scale(${s})`;
      if (s < 0.75) warning = 'المحتوى كثير وصُغّر الخط بشكل واضح. راجع القراءة أو أوقف «ورقة واحدة».';
    }
  }
  pages.forEach((p, i) => {
    const [a, b] = p.querySelectorAll('.foot span');
    if (x.toggles.pnum) a.textContent = `${L.page} ${num(x, i + 1)} / ${num(x, pages.length)}`;
    if (x.toggles.cont && i < pages.length - 1) b.textContent = `«${L.cont}»`;
    p.remove();
  });
  host.remove();
  return {pages, warning};
}

async function pageToJpeg(page, x, scale = 2.4) {
  const clone = page.cloneNode(true);
  clone.style.transform = 'none';
  const xhtml = new XMLSerializer().serializeToString(clone).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const css = (paperFonts(x) + PAPER_CSS).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W * scale}" height="${PAGE_H * scale}" viewBox="0 0 ${PAGE_W} ${PAGE_H}"><foreignObject width="${PAGE_W}" height="${PAGE_H}"><div xmlns="http://www.w3.org/1999/xhtml" dir="${page.dir}"><style>${css}</style>${xhtml}</div></foreignObject></svg>`;
  const img = new Image();
  await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('تعذر رسم الصفحة')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  await new Promise(r => setTimeout(r, 250)); // مهلة لتحميل الخط المضمن داخل الصورة
  const c = document.createElement('canvas');
  c.width = Math.round(PAGE_W * scale); c.height = Math.round(PAGE_H * scale);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return {data: atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), w: c.width, h: c.height};
}

/* كاتب PDF صغير: صورة JPEG لكل صفحة A4 */
function makePdf(images) {
  let out = '%PDF-1.4\n';
  const off = [];
  const obj = (id, body) => { off[id] = out.length; out += `${id} 0 obj\n${body}\nendobj\n`; };
  const stream = (dict, data) => `<<${dict}/Length ${data.length}>>\nstream\n${data}\nendstream`;
  const kids = images.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Kids[${kids}]/Count ${images.length}>>`);
  images.forEach((im, i) => {
    const p = 3 + i * 3;
    obj(p, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${p + 2} 0 R>>>>/Contents ${p + 1} 0 R>>`);
    obj(p + 1, stream('', 'q 595.28 0 0 841.89 0 0 cm /I Do Q'));
    obj(p + 2, stream(`/Type/XObject/Subtype/Image/Width ${im.w}/Height ${im.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, im.data));
  });
  const n = 3 + images.length * 3, start = out.length;
  out += `xref\n0 ${n}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;
  return out; // سلسلة ثنائية (بايت لكل حرف)
}
