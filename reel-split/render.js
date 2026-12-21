// מייצר פריימים מפוצלים (למעלה / למטה) 1080x1920 לריל, מתוך frames.json.
// הרצה:  node reel-split/render.js          → PNG-ים בתיקייה out/
//        node reel-split/render.js --video  → גם out/reel.mp4
//
// אופציונלי: <kind>_ty = גובה הפנים בתוך החצי (0–1), <kind>_zoom = הגדלה.
// לכל חצי: <kind>_image (קובץ בתיקייה photos/), <kind>_face: [x, y] — איפה הפנים
// בתמונה (0–1). הסקריפט מזיז את החיתוך כך שהפנים לא יוסתרו ע"י הטקסט.
// full_image: תמונה אחת שנפרסת על כל הפריים (למעלה ולמטה).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const DIR = __dirname;
const OUT = path.join(DIR, 'out');
const PHOTOS = path.join(DIR, 'photos');
const W = 1080, H = 1920, HALF = H / 2;
const SECONDS_PER_FRAME = 3;
// --clean: בלי טקסט בכלל (את הטקסט מוסיפים באינסטגרם), הפנים במרכז כל חצי
const CLEAN = process.argv.includes('--clean');
const OUT_DIR = CLEAN ? path.join(OUT, 'clean') : OUT;
// איפה הפנים צריכות לשבת בתוך כל חצי (0 = למעלה, 1 = למטה)
const FACE_TARGET = { top: 0.3, bottom: 0.2, full: 0.3 };

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

// טקסט בסגנון אינסטגרם: שכבה אחורית עם קו מתאר שחור עבה, ומעליה לבן מודגש
const ig = (t) => `<span class="ig"><span class="bk">${esc(t)}</span><span class="fg">${esc(t)}</span></span>`;

function photoUrl(name) {
  if (!name) return '';
  const p = path.join(PHOTOS, name);
  if (!fs.existsSync(p)) { console.warn(`  ! לא נמצאה תמונה: ${p}`); return ''; }
  return 'file://' + p;
}

function photo(kind, f) {
  const full = f.full_image;
  const src = photoUrl(full || f[`${kind}_image`]);
  if (!src) return `<div class="photo empty"><span>תמונה ${kind === 'top' ? 'למעלה' : 'למטה'}</span></div>`;
  const [fx, fy] = (full ? f.full_face : f[`${kind}_face`]) || [0.5, 0.35];
  const boxH = full ? H : HALF;
  const ty = CLEAN ? 0.42 : (full ? f.full_ty : f[`${kind}_ty`]) ?? (full ? FACE_TARGET.full : FACE_TARGET[kind]);
  const zoom = (full ? f.full_zoom : f[`${kind}_zoom`]) || 1;
  const shift = full && kind === 'bottom' ? -HALF : 0;
  return `<img class="photo" src="${src}" data-fx="${fx}" data-fy="${fy}" data-ty="${ty}" data-h="${boxH}" data-z="${zoom}"
    style="height:${boxH}px;top:${shift}px">`;
}

function half(kind, f) {
  const label = f[`${kind}_label`] ?? (kind === 'top' ? 'מה לימדו אותנו:' : 'מה באמת נכון:');
  const sub = f[`${kind}_sub`];
  return `
  <section class="half ${kind} ${f.hook ? 'hook' : ''}">
    ${photo(kind, f)}
    ${CLEAN ? '' : `<div class="copy">
      ${label ? `<p class="small">${ig(label)}</p>` : ''}
      <h2>${ig(f[`${kind}_text`])}</h2>
      ${sub ? `<p class="small">${ig(sub)}</p>` : ''}
    </div>`}
  </section>`;
}

function page(f) {
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>
  @font-face{font-family:IGText;font-weight:700;src:url('file://${DIR}/fonts/Arimo-Hebrew-Bold.woff2') format('woff2');
    unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}
  @font-face{font-family:IGText;font-weight:700;src:url('file://${DIR}/fonts/Arimo-Latin-Bold.woff2') format('woff2')}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${W}px;height:${H}px;background:#000;overflow:hidden}
  body{font-family:IGText,sans-serif;font-weight:700;color:#fff}
  .half{position:absolute;left:0;width:100%;height:50%;overflow:hidden}
  .top{top:0}.bottom{top:50%}
  .photo{position:absolute;left:0;width:100%;object-fit:cover}
  .photo.empty{inset:0;height:100%;display:flex;align-items:center;justify-content:center;background:#222}
  .photo.empty span{font-size:40px;color:#666}
  .copy{position:absolute;left:70px;right:70px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px}
  /* הטקסט התחתון נשאר מעל ~330px מהתחתית, כדי שהכיתוב של רילס לא יסתיר אותו */
  .top .copy{bottom:70px}
  .bottom .copy{bottom:330px}
  .copy p,.copy h2{line-height:1.18;letter-spacing:.5px}
  .ig{display:inline-grid}.ig>span{grid-area:1/1}
  .bk{color:#000;-webkit-text-stroke:.24em #000;-webkit-text-stroke-linejoin:round}
  .fg{color:#fff;-webkit-text-stroke:.045em #fff}
  .small{font-size:54px}
  h2{font-size:78px;font-weight:700}
  .bottom h2{font-size:66px}
  .hook h2{font-size:108px}
  .line{position:absolute;top:50%;left:0;right:0;height:6px;margin-top:-3px;background:#000}
  </style></head><body>
  ${half('top', f)}${half('bottom', f)}
  <div class="line"></div>
  <script>
  // ממקם את החיתוך כך שהפנים יישבו בגובה data-ty בתוך המסגרת
  window.placed = Promise.all([...document.querySelectorAll('img.photo')].map(img => img.decode().then(() => {
    const bw = ${W}, bh = +img.dataset.h, s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight) * img.dataset.z;
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    const ox = Math.min(Math.max(img.dataset.fx * dw - bw / 2, 0), dw - bw);
    const oy = Math.min(Math.max(img.dataset.fy * dh - img.dataset.ty * bh, 0), dh - bh);
    img.style.objectFit = 'fill'; img.style.width = dw + 'px'; img.style.height = dh + 'px';
    img.style.left = (-ox) + 'px'; img.style.top = (parseFloat(img.style.top) - oy) + 'px';
  })));
  </script>
  </body></html>`;
}

(async () => {
  const { frames } = JSON.parse(fs.readFileSync(path.join(DIR, 'frames.json'), 'utf8'));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const old of fs.readdirSync(OUT_DIR)) if (/^frame-\d+\.png$/.test(old)) fs.rmSync(path.join(OUT_DIR, old));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const files = [];
  for (let i = 0; i < frames.length; i++) {
    const tmp = path.join(OUT, `_frame.html`);
    fs.writeFileSync(tmp, page(frames[i]));
    await pg.goto('file://' + tmp);
    await pg.evaluate(() => Promise.all([document.fonts.ready, window.placed]));
    const file = path.join(OUT_DIR, `frame-${String(i + 1).padStart(2, '0')}.png`);
    await pg.screenshot({ path: file });
    files.push(file);
    console.log('✓', path.relative(process.cwd(), file));
  }
  fs.rmSync(path.join(OUT, '_frame.html'), { force: true });
  await browser.close();

  if (process.argv.includes('--video')) {
    const list = path.join(OUT_DIR, '_list.txt');
    fs.writeFileSync(list, files.map(f => `file '${f}'\nduration ${SECONDS_PER_FRAME}`).join('\n') + `\nfile '${files.at(-1)}'\n`);
    const mp4 = path.join(OUT_DIR, 'reel.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
      '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '18', mp4]);
    fs.rmSync(list);
    console.log('✓', path.relative(process.cwd(), mp4));
  }
})();
